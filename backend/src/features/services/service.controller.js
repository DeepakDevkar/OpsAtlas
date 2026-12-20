import mongoose from 'mongoose';
import { getPagination } from '../../utils/pagination.js';
import { KnowledgeItem } from '../../models/KnowledgeItem.js';
import { Handover } from '../../models/Handover.js';
import { Service } from '../../models/Service.js';
import { TeamMembership } from '../../models/TeamMembership.js';

const SERVICE_STATUSES = ['PLANNED', 'ACTIVE', 'MAINTENANCE', 'DEPRECATED'];

function invalid(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function makeSlug(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateName(name) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 120) {
    throw invalid('Service name must be between 2 and 120 characters');
  }
  if (!makeSlug(name)) throw invalid('Service name must contain letters or numbers');
}

function validateStringList(values, label, maxItems, maxLength) {
  if (
    !Array.isArray(values) ||
    values.length > maxItems ||
    values.some((value) => typeof value !== 'string' || !value.trim() || value.trim().length > maxLength)
  ) {
    throw invalid(`${label} must contain no more than ${maxItems} non-empty values`);
  }
  return [...new Set(values.map((value) => value.trim()))];
}

async function validateOwners(teamId, ownerUserIds) {
  const ids = validateStringList(ownerUserIds, 'Service owners', 20, 24);
  if (ids.some((id) => !mongoose.isValidObjectId(id))) {
    throw invalid('Every service owner must be an active team member');
  }
  if (ids.length) {
    const memberships = await TeamMembership.countDocuments({
      teamId,
      userId: { $in: ids },
      status: 'active',
    });
    if (memberships !== ids.length) {
      throw invalid('Every service owner must be an active member of this team');
    }
  }
  return ids;
}

function serviceQuery(request) {
  const query = { teamId: request.params.teamId };
  const { lifecycleStatus, q } = request.query;
  if (lifecycleStatus) {
    if (!SERVICE_STATUSES.includes(lifecycleStatus)) throw invalid('Invalid service lifecycle status');
    query.lifecycleStatus = lifecycleStatus;
  }
  if (q) {
    if (typeof q !== 'string' || q.length > 100) throw invalid('Search query is too long');
    const expression = new RegExp(escapeRegex(q), 'i');
    query.$or = [{ name: expression }, { description: expression }, { technologies: expression }];
  }
  return query;
}

export async function listServices(request, response, next) {
  try {
    const query = serviceQuery(request);
    const { page, limit, skip } = getPagination(request.query);
    const [services, total] = await Promise.all([
      Service.find(query)
        .sort({ updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .populate('ownerUserIds', 'displayName email'),
      Service.countDocuments(query),
    ]);

    response.json({
      services,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
}

export async function createService(request, response, next) {
  try {
    const { name, description = '', technologies = [], lifecycleStatus = 'ACTIVE', ownerUserIds = [] } =
      request.body ?? {};
    validateName(name);
    if (typeof description !== 'string' || description.length > 2000) {
      throw invalid('Service description must be no more than 2000 characters');
    }
    if (!SERVICE_STATUSES.includes(lifecycleStatus)) throw invalid('Invalid service lifecycle status');

    const service = await Service.create({
      teamId: request.params.teamId,
      name: name.trim(),
      slug: makeSlug(name),
      description: description.trim(),
      technologies: validateStringList(technologies, 'Technologies', 30, 80),
      lifecycleStatus,
      ownerUserIds: await validateOwners(request.params.teamId, ownerUserIds),
    });
    response.status(201).json({ service });
  } catch (error) {
    if (error.code === 11000) {
      return next(Object.assign(new Error('A service with this name already exists in the team'), { statusCode: 409 }));
    }
    next(error);
  }
}

export async function getService(request, response, next) {
  try {
    await request.service.populate('ownerUserIds', 'displayName email');
    response.json({ service: request.service });
  } catch (error) {
    next(error);
  }
}

export async function updateService(request, response, next) {
  try {
    const updates = request.body ?? {};
    const allowed = new Set(['name', 'description', 'technologies', 'lifecycleStatus', 'ownerUserIds']);
    if (Object.keys(updates).some((key) => !allowed.has(key))) {
      throw invalid('Request contains unsupported service fields');
    }
    if (updates.name !== undefined) {
      validateName(updates.name);
      request.service.name = updates.name.trim();
      request.service.slug = makeSlug(updates.name);
    }
    if (updates.description !== undefined) {
      if (typeof updates.description !== 'string' || updates.description.length > 2000) {
        throw invalid('Service description must be no more than 2000 characters');
      }
      request.service.description = updates.description.trim();
    }
    if (updates.technologies !== undefined) {
      request.service.technologies = validateStringList(updates.technologies, 'Technologies', 30, 80);
    }
    if (updates.lifecycleStatus !== undefined) {
      if (!SERVICE_STATUSES.includes(updates.lifecycleStatus)) throw invalid('Invalid service lifecycle status');
      request.service.lifecycleStatus = updates.lifecycleStatus;
    }
    if (updates.ownerUserIds !== undefined) {
      request.service.ownerUserIds = await validateOwners(request.service.teamId, updates.ownerUserIds);
    }

    await request.service.save();
    response.json({ service: request.service });
  } catch (error) {
    if (error.code === 11000) {
      return next(Object.assign(new Error('A service with this name already exists in the team'), { statusCode: 409 }));
    }
    next(error);
  }
}

export async function deleteService(request, response, next) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const service = await Service.findOneAndUpdate(
        { _id: request.service._id, teamId: request.service.teamId },
        { $inc: { associationVersion: 1 } },
        { returnDocument: 'after', session },
      );
      if (!service) throw Object.assign(new Error('Service not found'), { statusCode: 404 });

      const linkedKnowledge = await KnowledgeItem.exists({
        teamId: request.service.teamId,
        serviceId: request.service._id,
      }).session(session);
      const linkedHandovers = await Handover.exists({
        teamId: request.service.teamId,
        serviceId: request.service._id,
      }).session(session);
      if (linkedKnowledge || linkedHandovers) {
        throw Object.assign(
          new Error('Reassign or unlink associated knowledge and handovers before deleting this service'),
          { statusCode: 409 },
        );
      }
      await Service.deleteOne({ _id: service._id }, { session });
    });
    response.status(204).end();
  } catch (error) {
    if (error.code === 112 || error.hasErrorLabel?.('TransientTransactionError')) {
      return next(
        Object.assign(new Error('Service relationships changed while deleting. Refresh and retry.'), {
          statusCode: 409,
        }),
      );
    }
    next(error);
  } finally {
    await session.endSession();
  }
}
