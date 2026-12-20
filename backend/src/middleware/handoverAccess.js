import mongoose from 'mongoose';
import { Handover } from '../models/Handover.js';
import { HandoverItem } from '../models/HandoverItem.js';
import { TeamMembership } from '../models/TeamMembership.js';

export function requireHandoverAccess(...allowedRoles) {
  return async (request, _response, next) => {
    try {
      const { handoverId } = request.params;
      if (!mongoose.isValidObjectId(handoverId)) {
        return next(Object.assign(new Error('Handover not found'), { statusCode: 404 }));
      }

      const handover = await Handover.findById(handoverId);
      if (!handover) {
        return next(Object.assign(new Error('Handover not found'), { statusCode: 404 }));
      }
      const membership = await TeamMembership.findOne({
        teamId: handover.teamId,
        userId: request.user._id,
        status: 'active',
      });
      if (!membership) {
        return next(Object.assign(new Error('Handover not found'), { statusCode: 404 }));
      }
      if (!allowedRoles.includes(membership.role)) {
        return next(Object.assign(new Error('Insufficient team permissions'), { statusCode: 403 }));
      }
      if (membership.role === 'VIEWER' && handover.status === 'draft') {
        return next(Object.assign(new Error('Handover not found'), { statusCode: 404 }));
      }

      request.handover = handover;
      request.teamMembership = membership;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireHandoverItemAccess(...allowedRoles) {
  return async (request, _response, next) => {
    try {
      const { itemId } = request.params;
      if (!mongoose.isValidObjectId(itemId)) {
        return next(Object.assign(new Error('Handover item not found'), { statusCode: 404 }));
      }

      const item = await HandoverItem.findById(itemId);
      if (!item) {
        return next(Object.assign(new Error('Handover item not found'), { statusCode: 404 }));
      }
      const handover = await Handover.findOne({
        _id: item.handoverId,
        teamId: item.teamId,
      });
      if (!handover) {
        return next(Object.assign(new Error('Handover item not found'), { statusCode: 404 }));
      }
      const membership = await TeamMembership.findOne({
        teamId: item.teamId,
        userId: request.user._id,
        status: 'active',
      });
      if (!membership) {
        return next(Object.assign(new Error('Handover item not found'), { statusCode: 404 }));
      }
      if (!allowedRoles.includes(membership.role)) {
        return next(Object.assign(new Error('Insufficient team permissions'), { statusCode: 403 }));
      }
      if (membership.role === 'VIEWER' && handover.status === 'draft') {
        return next(Object.assign(new Error('Handover item not found'), { statusCode: 404 }));
      }

      request.handoverItem = item;
      request.handover = handover;
      request.teamMembership = membership;
      next();
    } catch (error) {
      next(error);
    }
  };
}
