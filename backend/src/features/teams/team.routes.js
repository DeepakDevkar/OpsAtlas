import { Router } from 'express';
import { requireAuth } from '../../middleware/authenticate.js';
import { requireTeamRole } from '../../middleware/requireTeamRole.js';
import {
  addMember,
  createTeam,
  deleteTeam,
  listMembers,
  listTeams,
  removeMember,
  updateMemberRole,
  updateTeam,
} from './team.controller.js';

export const teamRouter = Router();

teamRouter.use(requireAuth);
teamRouter.get('/', listTeams);
teamRouter.post('/', createTeam);
teamRouter.get('/:teamId/members', requireTeamRole('OWNER', 'EDITOR', 'VIEWER'), listMembers);
teamRouter.post('/:teamId/members', requireTeamRole('OWNER'), addMember);
teamRouter.patch('/:teamId/members/:membershipId', requireTeamRole('OWNER'), updateMemberRole);
teamRouter.delete('/:teamId/members/:membershipId', requireTeamRole('OWNER'), removeMember);
teamRouter.patch('/:teamId', requireTeamRole('OWNER'), updateTeam);
teamRouter.delete('/:teamId', requireTeamRole('OWNER'), deleteTeam);
