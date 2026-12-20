import { Router } from 'express';
import { requireAuth } from '../../middleware/authenticate.js';
import {
  requireHandoverAccess,
  requireHandoverItemAccess,
} from '../../middleware/handoverAccess.js';
import { requireTeamRole } from '../../middleware/requireTeamRole.js';
import {
  acknowledgeHandover,
  closeHandover,
  createHandover,
  getHandover,
  listAcknowledgments,
  listHandovers,
  listTeamAuditEvents,
  publishHandover,
  updateHandover,
} from './handover.controller.js';
import {
  createHandoverItem,
  listHandoverItems,
  updateHandoverItem,
} from './item.controller.js';

export const teamHandoverRouter = Router({ mergeParams: true });

teamHandoverRouter.use(requireAuth);
teamHandoverRouter.get('/', requireTeamRole('OWNER', 'EDITOR', 'VIEWER'), listHandovers);
teamHandoverRouter.post('/', requireTeamRole('OWNER', 'EDITOR'), createHandover);

export const handoverResourceRouter = Router();

handoverResourceRouter.get(
  '/:handoverId/items',
  requireAuth,
  requireHandoverAccess('OWNER', 'EDITOR', 'VIEWER'),
  listHandoverItems,
);
handoverResourceRouter.post(
  '/:handoverId/items',
  requireAuth,
  requireHandoverAccess('OWNER', 'EDITOR'),
  createHandoverItem,
);
handoverResourceRouter.get(
  '/:handoverId/acknowledgments',
  requireAuth,
  requireHandoverAccess('OWNER', 'EDITOR', 'VIEWER'),
  listAcknowledgments,
);
handoverResourceRouter.post(
  '/:handoverId/acknowledgments',
  requireAuth,
  requireHandoverAccess('OWNER', 'EDITOR', 'VIEWER'),
  acknowledgeHandover,
);
handoverResourceRouter.get(
  '/:handoverId',
  requireAuth,
  requireHandoverAccess('OWNER', 'EDITOR', 'VIEWER'),
  getHandover,
);
handoverResourceRouter.patch(
  '/:handoverId',
  requireAuth,
  requireHandoverAccess('OWNER', 'EDITOR'),
  updateHandover,
);
handoverResourceRouter.post(
  '/:handoverId/publish',
  requireAuth,
  requireHandoverAccess('OWNER', 'EDITOR'),
  publishHandover,
);
handoverResourceRouter.post(
  '/:handoverId/close',
  requireAuth,
  requireHandoverAccess('OWNER', 'EDITOR'),
  closeHandover,
);

export const handoverItemResourceRouter = Router();
handoverItemResourceRouter.patch(
  '/:itemId',
  requireAuth,
  requireHandoverItemAccess('OWNER', 'EDITOR'),
  updateHandoverItem,
);

export const teamAuditRouter = Router({ mergeParams: true });
teamAuditRouter.get(
  '/',
  requireAuth,
  requireTeamRole('OWNER'),
  listTeamAuditEvents,
);
