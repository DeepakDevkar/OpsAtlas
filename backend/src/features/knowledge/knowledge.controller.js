import mongoose from 'mongoose';
import { getPagination } from '../../utils/pagination.js';
import { KnowledgeItem } from '../../models/KnowledgeItem.js';
import { KnowledgeRevision } from '../../models/KnowledgeRevision.js';
import { HandoverItem } from '../../models/HandoverItem.js';
import { Service } from '../../models/Service.js';

const KNOWLEDGE_KINDS = ['runbook', 'guide', 'decision', 'troubleshooting', 'sop'];

function invalid(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function conflict(message) {
  return Object.assign(new Error(message), { statusCode: 409 });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateFields({ title, description = '', kind, bodyMarkdown, tags = [] }) {
  if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 200) {
    throw invalid('Knowledge title must be between 2 and 200 characters');
  }
  if (typeof description !== 'string' || description.length > 2000) {
    throw invalid('Description must be no more than 2000 characters');
  }
  if (!KNOWLEDGE_KINDS.includes(kind)) throw invalid('Invalid knowledge document type');
  if (typeof bodyMarkdown !== 'string' || !bodyMarkdown.trim() || bodyMarkdown.length > 100000) {
    throw invalid('Markdown content is required and must be no more than 100000 characters');
  }
  if (
    !Array.isArray(tags) ||
    tags.length > 20 ||
    tags.some((tag) => typeof tag !== 'string' || !tag.trim() || tag.trim().length > 40)
  ) {
    throw invalid('Tags must contain no more than 20 values of at most 40 characters');
  }
  return {
    title: title.trim(),
    description: description.trim(),
    kind,
    bodyMarkdown,
    tags: [...new Set(tags.map((tag) => tag.trim()))],
  };
}

async function validateService(teamId, serviceId, session) {
  if (serviceId === undefined || serviceId === null || serviceId === '') return null;
  if (!mongoose.isValidObjectId(serviceId)) {
    throw invalid('The selected service does not belong to this team');
  }
  const service = await Service.findOne({ _id: serviceId, teamId }).session(session);
  if (!service) throw invalid('The selected service does not belong to this team');
  return service._id;
}

async function lockServiceAssociation(teamId, serviceId, session) {
  const service = await Service.findOneAndUpdate(
    { _id: serviceId, teamId },
    { $inc: { associationVersion: 1 } },
    { returnDocument: 'after', session },
  );
  if (!service) throw invalid('The selected service does not belong to this team');
}

function createSnapshot(item, changedBy, changeNote = '') {
  return {
    knowledgeItemId: item._id,
    teamId: item.teamId,
    version: item.currentRevision,
    title: item.title,
    description: item.description,
    kind: item.kind,
    bodyMarkdown: item.bodyMarkdown,
    tags: item.tags,
    serviceId: item.serviceId,
    status: item.status,
    changedBy,
    changeNote,
  };
}

function listQuery(request) {
  const query = { teamId: request.params.teamId };
  const { kind, q, serviceId, status } = request.query;

  if (request.teamMembership.role === 'VIEWER') query.status = 'published';
  else if (status) {
    if (!['draft', 'published'].includes(status)) throw invalid('Invalid publication status');
    query.status = status;
  }
  if (kind) {
    if (!KNOWLEDGE_KINDS.includes(kind)) throw invalid('Invalid knowledge type');
    query.kind = kind;
  }
  if (serviceId) {
    if (!mongoose.isValidObjectId(serviceId)) throw invalid('Invalid service ID');
    query.serviceId = serviceId;
  }
  if (q) {
    if (typeof q !== 'string' || q.length > 100) throw invalid('Search query is too long');
    const expression = new RegExp(escapeRegex(q), 'i');
    query.$or = [
      { title: expression },
      { description: expression },
      { bodyMarkdown: expression },
      { tags: expression },
    ];
  }
  return query;
}

export async function listKnowledge(request, response, next) {
  try {
    const query = listQuery(request);
    const { page, limit, skip } = getPagination(request.query);
    const [documents, total] = await Promise.all([
      KnowledgeItem.find(query)
        .sort({ updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate('serviceId', 'name slug')
        .select('-bodyMarkdown'),
      KnowledgeItem.countDocuments(query),
    ]);
    response.json({
      documents,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
}

export async function createKnowledge(request, response, next) {
  const session = await mongoose.startSession();
  try {
    const fields = validateFields(request.body ?? {});
    let document;

    await session.withTransaction(async () => {
      const serviceId = await validateService(request.params.teamId, request.body?.serviceId, session);
      if (serviceId) await lockServiceAssociation(request.params.teamId, serviceId, session);
      [document] = await KnowledgeItem.create(
        [
          {
            ...fields,
            teamId: request.params.teamId,
            serviceId,
            status: 'draft',
            authorId: request.user._id,
            currentRevision: 1,
          },
        ],
        { session },
      );
      await KnowledgeRevision.create([createSnapshot(document, request.user._id, 'Created draft')], {
        session,
      });
    });

    response.status(201).json({ document });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
}

export function getKnowledge(request, response) {
  response.json({ document: request.knowledgeItem });
}

export async function updateKnowledge(request, response, next) {
  const session = await mongoose.startSession();
  try {
    const updates = request.body ?? {};
    const allowed = new Set([
      'title',
      'description',
      'kind',
      'bodyMarkdown',
      'tags',
      'serviceId',
      'status',
      'expectedRevision',
      'changeNote',
    ]);
    if (Object.keys(updates).some((key) => !allowed.has(key))) {
      throw invalid('Request contains unsupported knowledge fields');
    }
    if (updates.status !== undefined && updates.status !== 'draft') {
      throw invalid('Use the publish endpoint to publish a document');
    }
    if (
      updates.expectedRevision !== undefined &&
      (!Number.isInteger(updates.expectedRevision) || updates.expectedRevision < 1)
    ) {
      throw invalid('Expected revision must be a positive integer');
    }
    if (updates.changeNote !== undefined && (typeof updates.changeNote !== 'string' || updates.changeNote.length > 500)) {
      throw invalid('Change note must be no more than 500 characters');
    }

    let document;
    await session.withTransaction(async () => {
      document = await KnowledgeItem.findById(request.knowledgeItem._id).session(session);
      if (!document) throw Object.assign(new Error('Knowledge document not found'), { statusCode: 404 });
      if (
        updates.expectedRevision !== undefined &&
        updates.expectedRevision !== document.currentRevision
      ) {
        throw conflict('This document changed since it was loaded. Refresh and retry.');
      }

      const merged = validateFields({
        title: updates.title ?? document.title,
        description: updates.description ?? document.description,
        kind: updates.kind ?? document.kind,
        bodyMarkdown: updates.bodyMarkdown ?? document.bodyMarkdown,
        tags: updates.tags ?? document.tags,
      });
      const previousServiceId = document.serviceId?.toString() || null;
      const serviceId = updates.serviceId === undefined
        ? document.serviceId
        : await validateService(document.teamId, updates.serviceId, session);
      const nextServiceId = serviceId?.toString() || null;
      if (previousServiceId !== nextServiceId) {
        if (previousServiceId) {
          await lockServiceAssociation(document.teamId, previousServiceId, session);
        }
        if (nextServiceId) {
          await lockServiceAssociation(document.teamId, nextServiceId, session);
        }
      }

      Object.assign(document, merged, { serviceId });
      if (updates.status === 'draft') document.status = 'draft';
      document.currentRevision += 1;
      await document.save({ session });
      await KnowledgeRevision.create(
        [createSnapshot(document, request.user._id, updates.changeNote ?? 'Updated document')],
        { session },
      );
    });

    response.json({ document });
  } catch (error) {
    if (error.code === 112 || error.hasErrorLabel?.('TransientTransactionError')) {
      return next(conflict('This document changed while it was being saved. Refresh and retry.'));
    }
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function publishKnowledge(request, response, next) {
  const session = await mongoose.startSession();
  try {
    let document;
    await session.withTransaction(async () => {
      document = await KnowledgeItem.findById(request.knowledgeItem._id).session(session);
      if (!document) throw Object.assign(new Error('Knowledge document not found'), { statusCode: 404 });
      if (document.status === 'published') return;

      document.status = 'published';
      document.currentRevision += 1;
      await document.save({ session });
      await KnowledgeRevision.create(
        [createSnapshot(document, request.user._id, 'Published document')],
        { session },
      );
    });
    response.json({ document });
  } catch (error) {
    if (error.code === 112 || error.hasErrorLabel?.('TransientTransactionError')) {
      return next(conflict('This document changed while it was being published. Refresh and retry.'));
    }
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function listRevisions(request, response, next) {
  try {
    const { page, limit, skip } = getPagination(request.query);
    const query = { knowledgeItemId: request.knowledgeItem._id };
    if (request.teamMembership.role === 'VIEWER') query.status = 'published';

    const [revisions, total] = await Promise.all([
      KnowledgeRevision.find(query)
        .sort({ version: -1 })
        .skip(skip)
        .limit(limit)
        .populate('changedBy', 'displayName')
        .populate('serviceId', 'name'),
      KnowledgeRevision.countDocuments(query),
    ]);
    response.json({
      revisions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteKnowledge(request, response, next) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const document = await KnowledgeItem.findOneAndUpdate(
        { _id: request.knowledgeItem._id, teamId: request.knowledgeItem.teamId },
        { $inc: { handoverRefsVersion: 1 } },
        { returnDocument: 'after', session },
      );
      if (!document) throw Object.assign(new Error('Knowledge document not found'), { statusCode: 404 });
      const linkedItems = await HandoverItem.exists({
        teamId: document.teamId,
        knowledgeItemId: document._id,
      }).session(session);
      if (linkedItems) {
        throw Object.assign(new Error('Unlink this runbook from handover items before deleting it'), {
          statusCode: 409,
        });
      }
      await KnowledgeRevision.deleteMany({ knowledgeItemId: request.knowledgeItem._id }, { session });
      await KnowledgeItem.deleteOne({ _id: document._id }, { session });
    });
    response.status(204).end();
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function searchPublishedKnowledge(request, response, next) {
  try {
    const { q = '', kind, serviceId } = request.query;
    if (typeof q !== 'string' || q.length > 100) throw invalid('Search query is too long');
    const query = { teamId: request.params.teamId, status: 'published' };
    if (kind) {
      if (!KNOWLEDGE_KINDS.includes(kind)) throw invalid('Invalid knowledge type');
      query.kind = kind;
    }
    if (serviceId) {
      if (!mongoose.isValidObjectId(serviceId)) throw invalid('Invalid service ID');
      query.serviceId = serviceId;
    }
    if (q.trim()) {
      const expression = new RegExp(escapeRegex(q.trim()), 'i');
      query.$or = [
        { title: expression },
        { description: expression },
        { bodyMarkdown: expression },
        { tags: expression },
      ];
    }

    const { page, limit, skip } = getPagination(request.query);
    const [documents, total] = await Promise.all([
      KnowledgeItem.find(query)
        .sort({ updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .select('-bodyMarkdown')
        .populate('serviceId', 'name slug'),
      KnowledgeItem.countDocuments(query),
    ]);
    response.json({
      documents,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
}
