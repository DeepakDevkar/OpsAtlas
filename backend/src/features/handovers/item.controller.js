import mongoose from 'mongoose';
import { AuditEvent } from '../../models/AuditEvent.js';
import { Handover } from '../../models/Handover.js';
import { HandoverItem } from '../../models/HandoverItem.js';
import { KnowledgeItem } from '../../models/KnowledgeItem.js';
import { lockActiveTeamMember } from './validation.js';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const STATUSES = ['OPEN', 'IN_PROGRESS', 'BLOCKED', 'DONE'];

function invalid(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function conflict(message) {
  return Object.assign(new Error(message), { statusCode: 409 });
}

function validateTitle(value) {
  if (typeof value !== 'string' || value.trim().length < 2 || value.trim().length > 200) {
    throw invalid('Checklist item title must be between 2 and 200 characters');
  }
  return value.trim();
}

function validateDetails(value = '') {
  if (typeof value !== 'string' || value.length > 3000) {
    throw invalid('Checklist item details must be no more than 3000 characters');
  }
  return value;
}

function validateDueAt(value) {
  const date = new Date(value);
  if (typeof value !== 'string' || !Number.isFinite(date.getTime())) {
    throw invalid('A valid due date is required');
  }
  return date;
}

async function validateAssignee(teamId, ownerUserId, session) {
  await lockActiveTeamMember(teamId, ownerUserId, session);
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

async function validateRunbook(teamId, knowledgeItemId, session) {
  if (knowledgeItemId === undefined || knowledgeItemId === null || knowledgeItemId === '') return null;
  if (!mongoose.isValidObjectId(knowledgeItemId)) {
    throw invalid('The selected runbook must be published and belong to this team');
  }
  const document = await KnowledgeItem.findOneAndUpdate(
    {
      _id: knowledgeItemId,
      teamId,
      kind: 'runbook',
      status: 'published',
    },
    { $inc: { handoverRefsVersion: 1 } },
    { returnDocument: 'after', session },
  );
  if (!document) throw invalid('The selected runbook must be published and belong to this team');
  return document._id;
}

async function recordItemAudit(item, actorUserId, action, metadata, session) {
  await AuditEvent.create(
    [
      {
        teamId: item.teamId,
        actorUserId,
        action,
        resourceType: 'handoverItem',
        resourceId: item._id,
        metadata: { handoverId: item.handoverId, ...metadata },
      },
    ],
    { session },
  );
}

function populateItem(query) {
  return query
    .populate('ownerUserId', 'displayName email')
    .populate('knowledgeItemId', 'title kind status');
}

export async function listHandoverItems(request, response, next) {
  try {
    const items = await populateItem(
      HandoverItem.find({
        handoverId: request.handover._id,
        teamId: request.handover.teamId,
      }).sort({ dueAt: 1, _id: 1 }),
    );
    response.json({ items });
  } catch (error) {
    next(error);
  }
}

export async function createHandoverItem(request, response, next) {
  const session = await mongoose.startSession();
  try {
    const body = request.body ?? {};
    const title = validateTitle(body.title);
    const details = validateDetails(body.details);
    if (!PRIORITIES.includes(body.priority ?? 'MEDIUM')) throw invalid('Invalid checklist priority');
    const dueAt = validateDueAt(body.dueAt);
    let itemId;

    await session.withTransaction(async () => {
      const handover = await lockHandover(
        request.handover._id,
        request.handover.teamId,
        session,
      );
      if (handover.status === 'closed') throw conflict('Closed handovers cannot be changed');
      await validateAssignee(request.handover.teamId, body.ownerUserId, session);
      const knowledgeItemId = await validateRunbook(
        request.handover.teamId,
        body.knowledgeItemId,
        session,
      );
      const [item] = await HandoverItem.create(
        [
          {
            handoverId: request.handover._id,
            teamId: request.handover.teamId,
            title,
            details,
            ownerUserId: body.ownerUserId,
            priority: body.priority ?? 'MEDIUM',
            dueAt,
            knowledgeItemId,
          },
        ],
        { session },
      );
      itemId = item._id;
      await recordItemAudit(
        item,
        request.user._id,
        'HANDOVER_ITEM_CREATED',
        {
          ownerUserId: item.ownerUserId,
          priority: item.priority,
          dueAt: item.dueAt,
        },
        session,
      );
    });

    const item = await populateItem(HandoverItem.findById(itemId));
    response.status(201).json({ item });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function updateHandoverItem(request, response, next) {
  const session = await mongoose.startSession();
  try {
    const updates = request.body ?? {};
    const allowed = new Set([
      'title',
      'details',
      'ownerUserId',
      'priority',
      'status',
      'dueAt',
      'knowledgeItemId',
    ]);
    if (Object.keys(updates).some((key) => !allowed.has(key))) {
      throw invalid('Request contains unsupported checklist fields');
    }

    let itemId;
    await session.withTransaction(async () => {
      const handover = await lockHandover(
        request.handover._id,
        request.handover.teamId,
        session,
      );
      if (handover.status === 'closed') throw conflict('Closed handovers cannot be changed');
      const item = await HandoverItem.findOne({
        _id: request.handoverItem._id,
        handoverId: request.handover._id,
        teamId: request.handover.teamId,
      }).session(session);
      if (!item) throw Object.assign(new Error('Handover item not found'), { statusCode: 404 });

      const auditMetadata = {};
      if (updates.title !== undefined) {
        item.title = validateTitle(updates.title);
        auditMetadata.titleChanged = true;
      }
      if (updates.details !== undefined) {
        item.details = validateDetails(updates.details);
        auditMetadata.detailsChanged = true;
      }
      if (updates.ownerUserId !== undefined) {
        await validateAssignee(item.teamId, updates.ownerUserId, session);
        item.ownerUserId = updates.ownerUserId;
        auditMetadata.ownerUserId = updates.ownerUserId;
      }
      if (updates.priority !== undefined) {
        if (!PRIORITIES.includes(updates.priority)) throw invalid('Invalid checklist priority');
        item.priority = updates.priority;
        auditMetadata.priority = item.priority;
      }
      if (updates.status !== undefined) {
        if (!STATUSES.includes(updates.status)) throw invalid('Invalid checklist status');
        item.status = updates.status;
        auditMetadata.status = item.status;
      }
      if (updates.dueAt !== undefined) {
        item.dueAt = validateDueAt(updates.dueAt);
        auditMetadata.dueAt = item.dueAt;
      }
      if (updates.knowledgeItemId !== undefined) {
        item.knowledgeItemId = await validateRunbook(item.teamId, updates.knowledgeItemId, session);
        auditMetadata.knowledgeItemId = item.knowledgeItemId;
      }
      if (!Object.keys(auditMetadata).length) throw invalid('Provide at least one checklist change');

      await item.save({ session });
      itemId = item._id;
      await recordItemAudit(item, request.user._id, 'HANDOVER_ITEM_UPDATED', auditMetadata, session);
    });

    const item = await populateItem(HandoverItem.findById(itemId));
    response.json({ item });
  } catch (error) {
    if (error.code === 112 || error.hasErrorLabel?.('TransientTransactionError')) {
      return next(conflict('Checklist item changed while it was being updated. Refresh and retry.'));
    }
    next(error);
  } finally {
    await session.endSession();
  }
}
