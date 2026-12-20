import mongoose from 'mongoose';
import { getPagination } from '../../utils/pagination.js';
import { AuditEvent } from '../../models/AuditEvent.js';
import { Handover } from '../../models/Handover.js';
import { HandoverAcknowledgment } from '../../models/HandoverAcknowledgment.js';
import { HandoverItem } from '../../models/HandoverItem.js';
import { KnowledgeItem } from '../../models/KnowledgeItem.js';
import { Service } from '../../models/Service.js';
import { lockActiveTeamMember } from './validation.js';

const STATUSES = ['draft', 'published', 'closed'];

function invalid(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function conflict(message) {
  return Object.assign(new Error(message), { statusCode: 409 });
}

function safeDate(value, label) {
  const date = new Date(value);
  if (typeof value !== 'string' || !Number.isFinite(date.getTime())) {
    throw invalid(`${label} must be a valid date`);
  }
  return date;
}

async function validateMembers(teamId, fromUserId, toUserId, session, { statusCode = 400 } = {}) {
  if (![fromUserId, toUserId].every((id) => mongoose.isValidObjectId(id))) {
    throw invalid('Outgoing and incoming engineers must be active members of this team');
  }
  if (fromUserId.toString() === toUserId.toString()) {
    throw invalid('Outgoing and incoming engineers must be different team members');
  }
  await lockActiveTeamMember(teamId, fromUserId, session, { statusCode });
  await lockActiveTeamMember(teamId, toUserId, session, { statusCode });
}

async function validateService(teamId, serviceId, session) {
  if (!mongoose.isValidObjectId(serviceId)) {
    throw invalid('A valid service from this team is required');
  }
  const service = await Service.findOne({ _id: serviceId, teamId }).session(session);
  if (!service) throw invalid('The selected service does not belong to this team');
  const result = await Service.updateOne(
    { _id: service._id, teamId },
    { $inc: { associationVersion: 1 } },
    { session },
  );
  if (result.matchedCount !== 1) {
    throw conflict('Service ownership changed. Refresh and retry.');
  }
}

async function lockHandover(handoverId, teamId, session) {
  const handover = await Handover.findOneAndUpdate(
    { _id: handoverId, teamId },
    { $inc: { activityVersion: 1 } },
    { returnDocument: 'after', session },
  );
  if (!handover) throw Object.assign(new Error('Handover not found'), { statusCode: 404 });
  return handover;
}

function validateHandoverFields(body) {
  const { title, summary = '', operationalNotes = '' } = body;
  if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 200) {
    throw invalid('Handover title must be between 2 and 200 characters');
  }
  if (typeof summary !== 'string' || summary.length > 3000) {
    throw invalid('Handover summary must be no more than 3000 characters');
  }
  if (typeof operationalNotes !== 'string' || operationalNotes.length > 50000) {
    throw invalid('Operational notes must be no more than 50000 characters');
  }
  const periodStart = safeDate(body.periodStart, 'Period start');
  const periodEnd = safeDate(body.periodEnd, 'Period end');
  if (periodStart >= periodEnd) throw invalid('Period end must be after period start');
  return {
    title: title.trim(),
    summary: summary.trim(),
    operationalNotes,
    periodStart,
    periodEnd,
  };
}

async function recordAudit({ teamId, actorUserId, action, resourceType, resourceId, metadata }, session) {
  await AuditEvent.create(
    [{ teamId, actorUserId, action, resourceType, resourceId, metadata }],
    { session },
  );
}

function populateHandover(query) {
  return query
    .populate('serviceId', 'name slug')
    .populate('fromUserId', 'displayName email')
    .populate('toUserId', 'displayName email')
    .populate('createdBy', 'displayName');
}

export async function listHandovers(request, response, next) {
  try {
    const query = { teamId: request.params.teamId };
    const { status, q } = request.query;
    if (request.teamMembership.role === 'VIEWER') query.status = { $in: ['published', 'closed'] };
    else if (status) {
      if (!STATUSES.includes(status)) throw invalid('Invalid handover status');
      query.status = status;
    }
    if (q) {
      if (typeof q !== 'string' || q.length > 100) throw invalid('Search query is too long');
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { title: new RegExp(escaped, 'i') },
        { summary: new RegExp(escaped, 'i') },
      ];
    }
    const { page, limit, skip } = getPagination(request.query);
    const [handovers, total] = await Promise.all([
      populateHandover(Handover.find(query).sort({ periodStart: -1, _id: -1 }))
        .skip(skip)
        .limit(limit),
      Handover.countDocuments(query),
    ]);
    response.json({
      handovers,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
}

export async function createHandover(request, response, next) {
  const session = await mongoose.startSession();
  try {
    const body = request.body ?? {};
    const fields = validateHandoverFields(body);
    let handoverId;
    await session.withTransaction(async () => {
      await validateMembers(request.params.teamId, body.fromUserId, body.toUserId, session);
      await validateService(request.params.teamId, body.serviceId, session);
      const [handover] = await Handover.create(
        [
          {
            ...fields,
            teamId: request.params.teamId,
            serviceId: body.serviceId,
            fromUserId: body.fromUserId,
            toUserId: body.toUserId,
            status: 'draft',
            createdBy: request.user._id,
          },
        ],
        { session },
      );
      handoverId = handover._id;
      await recordAudit(
        {
          teamId: request.params.teamId,
          actorUserId: request.user._id,
          action: 'HANDOVER_CREATED',
          resourceType: 'handover',
          resourceId: handover._id,
          metadata: { serviceId: handover.serviceId },
        },
        session,
      );
    });

    const handover = await populateHandover(Handover.findById(handoverId));
    response.status(201).json({ handover });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
}

export function getHandover(request, response) {
  response.json({ handover: request.handover });
}

export async function updateHandover(request, response, next) {
  const session = await mongoose.startSession();
  try {
    const body = request.body ?? {};
    const fields = validateHandoverFields(body);
    let handoverId;
    await session.withTransaction(async () => {
      const handover = await Handover.findOne({
        _id: request.handover._id,
        teamId: request.handover.teamId,
      }).session(session);
      if (!handover) throw Object.assign(new Error('Handover not found'), { statusCode: 404 });
      if (handover.status !== 'draft') throw conflict('Only draft handovers can be edited');

      await validateMembers(handover.teamId, body.fromUserId, body.toUserId, session);
      await validateService(handover.teamId, body.serviceId, session);
      Object.assign(handover, fields, {
        serviceId: body.serviceId,
        fromUserId: body.fromUserId,
        toUserId: body.toUserId,
      });
      await handover.save({ session });
      handoverId = handover._id;
      await recordAudit(
        {
          teamId: handover.teamId,
          actorUserId: request.user._id,
          action: 'HANDOVER_UPDATED',
          resourceType: 'handover',
          resourceId: handover._id,
          metadata: {},
        },
        session,
      );
    });
    const handover = await populateHandover(Handover.findById(handoverId));
    response.json({ handover });
  } catch (error) {
    if (error.code === 112 || error.hasErrorLabel?.('TransientTransactionError')) {
      return next(conflict('Handover changed while it was being saved. Refresh and retry.'));
    }
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function publishHandover(request, response, next) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const handover = await lockHandover(
        request.handover._id,
        request.handover.teamId,
        session,
      );
      if (handover.status !== 'draft') throw conflict('Only draft handovers can be published');
      await validateMembers(
        handover.teamId,
        handover.fromUserId,
        handover.toUserId,
        session,
        { statusCode: 409 },
      );
      await validateService(handover.teamId, handover.serviceId, session);
      const items = await HandoverItem.find({
        handoverId: handover._id,
        teamId: handover.teamId,
      }).session(session);
      for (const item of items) {
        await lockActiveTeamMember(handover.teamId, item.ownerUserId, session, { statusCode: 409 });
        if (item.knowledgeItemId) {
          const runbook = await KnowledgeItem.findOneAndUpdate(
            {
              _id: item.knowledgeItemId,
              teamId: handover.teamId,
              kind: 'runbook',
              status: 'published',
            },
            { $inc: { handoverRefsVersion: 1 } },
            { returnDocument: 'after', session },
          );
          if (!runbook) throw conflict('A linked runbook is no longer published or available');
        }
      }
      handover.status = 'published';
      await handover.save({ session });
      await recordAudit(
        {
          teamId: handover.teamId,
          actorUserId: request.user._id,
          action: 'HANDOVER_PUBLISHED',
          resourceType: 'handover',
          resourceId: handover._id,
          metadata: {},
        },
        session,
      );
    });
    const handover = await populateHandover(Handover.findById(request.handover._id));
    response.json({ handover });
  } catch (error) {
    if (error.code === 112 || error.hasErrorLabel?.('TransientTransactionError')) {
      return next(conflict('Handover changed while it was being published. Refresh and retry.'));
    }
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function closeHandover(request, response, next) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const handover = await lockHandover(
        request.handover._id,
        request.handover.teamId,
        session,
      );
      if (handover.status !== 'published') throw conflict('Only published handovers can be closed');
      handover.status = 'closed';
      await handover.save({ session });
      await recordAudit(
        {
          teamId: handover.teamId,
          actorUserId: request.user._id,
          action: 'HANDOVER_CLOSED',
          resourceType: 'handover',
          resourceId: handover._id,
          metadata: {},
        },
        session,
      );
    });
    const handover = await populateHandover(Handover.findById(request.handover._id));
    response.json({ handover });
  } catch (error) {
    if (error.code === 112 || error.hasErrorLabel?.('TransientTransactionError')) {
      return next(conflict('Handover changed while it was being closed. Refresh and retry.'));
    }
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function acknowledgeHandover(request, response, next) {
  const session = await mongoose.startSession();
  try {
    const note = request.body?.note ?? '';
    if (typeof note !== 'string' || note.length > 1000) throw invalid('Acknowledgment note is too long');
    let acknowledgmentId;
    await session.withTransaction(async () => {
      const handover = await lockHandover(
        request.handover._id,
        request.handover.teamId,
        session,
      );
      if (handover.status !== 'published') throw conflict('Only published handovers can be acknowledged');
      if (handover.toUserId.toString() !== request.user._id.toString()) {
        throw Object.assign(new Error('Only the designated incoming engineer can acknowledge'), {
          statusCode: 403,
        });
      }
      await lockActiveTeamMember(handover.teamId, request.user._id, session, { statusCode: 403 });

      const [acknowledgment] = await HandoverAcknowledgment.create(
        [
          {
            handoverId: handover._id,
            teamId: handover.teamId,
            userId: request.user._id,
            note: note.trim(),
          },
        ],
        { session },
      );
      acknowledgmentId = acknowledgment._id;
      await recordAudit(
        {
          teamId: handover.teamId,
          actorUserId: request.user._id,
          action: 'HANDOVER_ACKNOWLEDGED',
          resourceType: 'handover',
          resourceId: handover._id,
          metadata: { acknowledgmentId: acknowledgment._id },
        },
        session,
      );
    });
    const acknowledgment = await HandoverAcknowledgment.findById(acknowledgmentId).populate(
      'userId',
      'displayName',
    );
    response.status(201).json({ acknowledgment });
  } catch (error) {
    if (error.code === 11000) return next(conflict('This handover has already been acknowledged'));
    if (error.code === 112 || error.hasErrorLabel?.('TransientTransactionError')) {
      return next(conflict('Handover changed while it was being acknowledged. Refresh and retry.'));
    }
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function listAcknowledgments(request, response, next) {
  try {
    const acknowledgments = await HandoverAcknowledgment.find({
      handoverId: request.handover._id,
      teamId: request.handover.teamId,
    }).populate('userId', 'displayName email');
    response.json({ acknowledgments });
  } catch (error) {
    next(error);
  }
}

export async function listTeamAuditEvents(request, response, next) {
  try {
    const { page, limit, skip } = getPagination(request.query);
    const query = { teamId: request.params.teamId };
    if (request.query.handoverId) {
      if (!mongoose.isValidObjectId(request.query.handoverId)) throw invalid('Invalid handover ID');
      const handoverId = new mongoose.Types.ObjectId(request.query.handoverId);
      query.$or = [
        { resourceType: 'handover', resourceId: handoverId },
        { resourceType: 'handoverItem', 'metadata.handoverId': handoverId },
      ];
    }
    const [events, total] = await Promise.all([
      AuditEvent.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate('actorUserId', 'displayName email'),
      AuditEvent.countDocuments(query),
    ]);
    response.json({ events, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
}
