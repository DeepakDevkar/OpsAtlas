import mongoose from 'mongoose';
import { TeamMembership } from '../../models/TeamMembership.js';
import { User } from '../../models/User.js';

function invalid(message, statusCode = 400) {
  return Object.assign(new Error(message), { statusCode });
}

export async function lockActiveTeamMember(teamId, userId, session, { statusCode = 400 } = {}) {
  if (!mongoose.isValidObjectId(userId)) {
    throw invalid('The user must be an active member of this team', statusCode);
  }
  const membership = await TeamMembership.findOne({
    teamId,
    userId,
    status: 'active',
  }).session(session);
  if (!membership) throw invalid('The user must be an active member of this team', statusCode);

  const result = await TeamMembership.updateOne(
    { _id: membership._id, status: 'active' },
    { $inc: { handoverVersion: 1 } },
    { session },
  );
  if (result.matchedCount !== 1) {
    throw invalid('Team membership changed. Refresh and retry.', 409);
  }

  const activeUser = await User.exists({ _id: userId, status: 'active' }).session(session);
  if (!activeUser) throw invalid('The user must be an active member of this team', statusCode);
  return membership;
}
