import { Router } from 'express';
import { requireAuth } from '../../middleware/authenticate.js';
import { requireServiceAccess } from '../../middleware/resourceAccess.js';
import { requireTeamRole } from '../../middleware/requireTeamRole.js';
import {
  createService,
  deleteService,
  getService,
  listServices,
  updateService,
} from './service.controller.js';

export const teamServiceRouter = Router({ mergeParams: true });

teamServiceRouter.use(requireAuth);
teamServiceRouter.get('/', requireTeamRole('OWNER', 'EDITOR', 'VIEWER'), listServices);
teamServiceRouter.post('/', requireTeamRole('OWNER', 'EDITOR'), createService);

export const serviceResourceRouter = Router();

serviceResourceRouter.get(
  '/:serviceId',
  requireAuth,
  requireServiceAccess('OWNER', 'EDITOR', 'VIEWER'),
  getService,
);
serviceResourceRouter.patch(
  '/:serviceId',
  requireAuth,
  requireServiceAccess('OWNER', 'EDITOR'),
  updateService,
);
serviceResourceRouter.delete(
  '/:serviceId',
  requireAuth,
  requireServiceAccess('OWNER', 'EDITOR'),
  deleteService,
);
