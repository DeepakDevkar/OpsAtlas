import { Router } from 'express';
import { requireAuth } from '../../middleware/authenticate.js';
import { requireKnowledgeAccess } from '../../middleware/resourceAccess.js';
import { requireTeamRole } from '../../middleware/requireTeamRole.js';
import {
  createKnowledge,
  deleteKnowledge,
  getKnowledge,
  listKnowledge,
  listRevisions,
  publishKnowledge,
  searchPublishedKnowledge,
  updateKnowledge,
} from './knowledge.controller.js';

export const teamKnowledgeRouter = Router({ mergeParams: true });

teamKnowledgeRouter.use(requireAuth);
teamKnowledgeRouter.get('/', requireTeamRole('OWNER', 'EDITOR', 'VIEWER'), listKnowledge);
teamKnowledgeRouter.post('/', requireTeamRole('OWNER', 'EDITOR'), createKnowledge);

export const knowledgeResourceRouter = Router();

knowledgeResourceRouter.get(
  '/:knowledgeId',
  requireAuth,
  requireKnowledgeAccess('OWNER', 'EDITOR', 'VIEWER'),
  (request, response, next) => {
    if (request.teamMembership.role === 'VIEWER' && request.knowledgeItem.status !== 'published') {
      return next(Object.assign(new Error('Knowledge document not found'), { statusCode: 404 }));
    }
    next();
  },
  getKnowledge,
);
knowledgeResourceRouter.patch(
  '/:knowledgeId',
  requireAuth,
  requireKnowledgeAccess('OWNER', 'EDITOR'),
  updateKnowledge,
);
knowledgeResourceRouter.delete(
  '/:knowledgeId',
  requireAuth,
  requireKnowledgeAccess('OWNER', 'EDITOR'),
  deleteKnowledge,
);
knowledgeResourceRouter.post(
  '/:knowledgeId/publish',
  requireAuth,
  requireKnowledgeAccess('OWNER', 'EDITOR'),
  publishKnowledge,
);
knowledgeResourceRouter.get(
  '/:knowledgeId/revisions',
  requireAuth,
  requireKnowledgeAccess('OWNER', 'EDITOR', 'VIEWER'),
  (request, _response, next) => {
    if (request.teamMembership.role === 'VIEWER' && request.knowledgeItem.status !== 'published') {
      return next(Object.assign(new Error('Knowledge document not found'), { statusCode: 404 }));
    }
    next();
  },
  listRevisions,
);

export const teamKnowledgeSearchRouter = Router({ mergeParams: true });
teamKnowledgeSearchRouter.get(
  '/',
  requireAuth,
  requireTeamRole('OWNER', 'EDITOR', 'VIEWER'),
  searchPublishedKnowledge,
);
