import mongoose from 'mongoose';
import { TeamMembership } from '../models/TeamMembership.js';

export function requireTeamRole(...allowedRoles) {
  return async (request, _response, next) => {
    try {
      const { teamId } = request.params;
      if (!mongoose.isValidObjectId(teamId)) {
        return next(Object.assign(new Error('Team not found'), { statusCode: 404 }));
      }
      const membership = await TeamMembership.findOne({
        teamId,
        userId: request.user._id,
        status: 'active',
      });

      if (!membership) {
        return next(Object.assign(new Error('Team not found'), { statusCode: 404 }));
      }

      if (!allowedRoles.includes(membership.role)) {
        return next(Object.assign(new Error('Insufficient team permissions'), { statusCode: 403 }));
      }

      request.teamMembership = membership;
      next();
    } catch (error) {
      next(error);
    }
  };
}
