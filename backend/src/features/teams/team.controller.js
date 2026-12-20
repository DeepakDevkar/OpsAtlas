import mongoose from 'mongoose';
import { AuditEvent } from '../../models/AuditEvent.js';
import { Handover } from '../../models/Handover.js';
import { HandoverAcknowledgment } from '../../models/HandoverAcknowledgment.js';
import { HandoverItem } from '../../models/HandoverItem.js';
import { KnowledgeItem } from '../../models/KnowledgeItem.js';
import { KnowledgeRevision } from '../../models/KnowledgeRevision.js';
import { Service } from '../../models/Service.js';
import { Team } from '../../models/Team.js';
import { TeamMembership } from '../../models/TeamMembership.js';
import { User } from '../../models/User.js';

function slugify(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function invalid(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function forbidden(message) {
  return Object.assign(new Error(message), { statusCode: 403 });
}

function conflict(message) {
  return Object.assign(new Error(message), { statusCode: 409 });
}

export async function listTeams(request, response, next) {
  try {
    const memberships = await TeamMembership.find({
      userId: request.user._id,
      status: 'active',
    })
      .select('teamId role')
      .populate('teamId', 'name slug');

    response.json({
      teams: memberships.map(({ teamId, role }) => ({
        id: teamId._id,
        name: teamId.name,
        slug: teamId.slug,
        role,
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function createTeam(request, response, next) {
  let team;
  try {
    const { name } = request.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      throw invalid('Team name must be between 2 and 100 characters');
    }

    const slug = slugify(name);
    if (!slug) throw invalid('Team name must contain letters or numbers');

    team = await Team.create({ name: name.trim(), slug, createdBy: request.user._id });
    await TeamMembership.create({
      teamId: team._id,
      userId: request.user._id,
      role: 'OWNER',
    });

    response.status(201).json({
      team: { id: team._id, name: team.name, slug: team.slug, role: 'OWNER' },
    });
  } catch (error) {
    if (team?._id) await Team.deleteOne({ _id: team._id });
    if (error.code === 11000) {
      return next(Object.assign(new Error('A team with this name already exists'), { statusCode: 409 }));
    }
    next(error);
  }
}

export async function updateTeam(request, response, next) {
  try {
    const { name } = request.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      throw invalid('Team name must be between 2 and 100 characters');
    }
    if (!slugify(name)) throw invalid('Team name must contain letters or numbers');
    const team = await Team.findByIdAndUpdate(
      request.params.teamId,
      { name: name.trim(), slug: slugify(name) },
      { returnDocument: 'after', runValidators: true },
    );
    if (!team) return next(Object.assign(new Error('Team not found'), { statusCode: 404 }));
    response.json({ team: { id: team._id, name: team.name, slug: team.slug } });
  } catch (error) {
    if (error.code === 11000) {
      return next(Object.assign(new Error('A team with this name already exists'), { statusCode: 409 }));
    }
    next(error);
  }
}

export async function deleteTeam(request, response, next) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const team = await Team.findById(request.params.teamId).session(session);
      if (!team) throw Object.assign(new Error('Team not found'), { statusCode: 404 });

      const relatedData = await Promise.all([
        AuditEvent.exists({ teamId: team._id }).session(session),
        Handover.exists({ teamId: team._id }).session(session),
        HandoverAcknowledgment.exists({ teamId: team._id }).session(session),
        HandoverItem.exists({ teamId: team._id }).session(session),
        KnowledgeItem.exists({ teamId: team._id }).session(session),
        KnowledgeRevision.exists({ teamId: team._id }).session(session),
        Service.exists({ teamId: team._id }).session(session),
      ]);
      if (relatedData.some(Boolean)) {
        throw conflict('Teams with operational data or audit history cannot be deleted');
      }

      await TeamMembership.deleteMany({ teamId: team._id }, { session });
      await Team.deleteOne({ _id: team._id }, { session });
    });
    response.status(204).end();
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
}

export async function listMembers(request, response, next) {
  try {
    const members = await TeamMembership.find({
      teamId: request.params.teamId,
      status: 'active',
    })
      .select('role userId')
      .populate('userId', 'displayName email');
    response.json({
      members: members.map(({ _id, role, userId }) => ({
        membershipId: _id,
        id: userId._id,
        displayName: userId.displayName,
        email: userId.email,
        role,
      })),
    });
  } catch (error) {
    next(error);
  }
}

export async function addMember(request, response, next) {
  try {
    const { email, role } = request.body ?? {};
    if (typeof email !== 'string' || !['EDITOR', 'VIEWER'].includes(role)) {
      throw invalid('Provide an email and an EDITOR or VIEWER role');
    }
    const user = await User.findOne({ email: email.trim().toLowerCase(), status: 'active' });
    if (!user) {
      return response.status(202).json({
        message: 'If the account is eligible, it has been added to the team.',
      });
    }

    await TeamMembership.create({
      teamId: request.params.teamId,
      userId: user._id,
      role,
    });
    response.status(202).json({
      message: 'If the account is eligible, it has been added to the team.',
    });
  } catch (error) {
    if (error.code === 11000) {
      return response.status(202).json({
        message: 'If the account is eligible, it has been added to the team.',
      });
    }
    next(error);
  }
}

async function findEditableMembership(request, session) {
  if (!mongoose.isValidObjectId(request.params.membershipId)) {
    throw Object.assign(new Error('Team member not found'), { statusCode: 404 });
  }
  const query = TeamMembership.findOne({
    _id: request.params.membershipId,
    teamId: request.params.teamId,
    status: 'active',
  });
  if (session) query.session(session);
  const membership = await query;
  if (!membership) throw Object.assign(new Error('Team member not found'), { statusCode: 404 });
  if (membership.role === 'OWNER') {
    throw forbidden('The team owner cannot be changed through member role management');
  }
  return membership;
}

export async function updateMemberRole(request, response, next) {
  try {
    const { role } = request.body ?? {};
    if (!['EDITOR', 'VIEWER'].includes(role)) {
      throw invalid('Role must be EDITOR or VIEWER');
    }
    const membership = await findEditableMembership(request);
    membership.role = role;
    await membership.save();
    response.json({ membership: { id: membership._id, role: membership.role } });
  } catch (error) {
    next(error);
  }
}

export async function removeMember(request, response, next) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const membership = await findEditableMembership(request, session);
      const lockResult = await TeamMembership.updateOne(
        { _id: membership._id, status: 'active' },
        { $inc: { handoverVersion: 1 } },
        { session },
      );
      if (lockResult.matchedCount !== 1) {
        throw conflict('Team membership changed. Refresh and retry.');
      }

      const [linkedHandover, linkedItem, ownedService] = await Promise.all([
        Handover.exists({
          teamId: membership.teamId,
          $or: [{ fromUserId: membership.userId }, { toUserId: membership.userId }],
        }).session(session),
        HandoverItem.exists({
          teamId: membership.teamId,
          ownerUserId: membership.userId,
        }).session(session),
        Service.exists({
          teamId: membership.teamId,
          ownerUserIds: membership.userId,
        }).session(session),
      ]);
      if (linkedHandover || linkedItem || ownedService) {
        throw conflict("Reassign this member's handovers, checklist items, and service ownership before removing them");
      }

      await TeamMembership.deleteOne({ _id: membership._id }, { session });
    });
    response.status(204).end();
  } catch (error) {
    if (error.code === 112 || error.hasErrorLabel?.('TransientTransactionError')) {
      return next(conflict('Team membership changed. Refresh and retry.'));
    }
    next(error);
  } finally {
    await session.endSession();
  }
}
