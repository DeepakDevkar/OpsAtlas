import mongoose from 'mongoose';
import { KnowledgeItem } from '../models/KnowledgeItem.js';
import { Service } from '../models/Service.js';
import { TeamMembership } from '../models/TeamMembership.js';

function accessMiddleware(Model, idParam, fieldName, ...allowedRoles) {
  return async (request, _response, next) => {
    try {
      const resourceId = request.params[idParam];
      if (!mongoose.isValidObjectId(resourceId)) {
        return next(Object.assign(new Error('Resource not found'), { statusCode: 404 }));
      }

      const resource = await Model.findById(resourceId);
      if (!resource) {
        return next(Object.assign(new Error('Resource not found'), { statusCode: 404 }));
      }

      const membership = await TeamMembership.findOne({
        teamId: resource.teamId,
        userId: request.user._id,
        status: 'active',
      });
      if (!membership) {
        return next(Object.assign(new Error('Resource not found'), { statusCode: 404 }));
      }
      if (!allowedRoles.includes(membership.role)) {
        return next(Object.assign(new Error('Insufficient team permissions'), { statusCode: 403 }));
      }

      request[fieldName] = resource;
      request.teamMembership = membership;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const requireServiceAccess = (...roles) =>
  accessMiddleware(Service, 'serviceId', 'service', ...roles);

export const requireKnowledgeAccess = (...roles) =>
  accessMiddleware(KnowledgeItem, 'knowledgeId', 'knowledgeItem', ...roles);
