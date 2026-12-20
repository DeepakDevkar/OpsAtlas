import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { authRouter } from './features/auth/auth.routes.js';
import { getDashboard } from './features/dashboard/dashboard.controller.js';
import {
  handoverItemResourceRouter,
  handoverResourceRouter,
  teamAuditRouter,
  teamHandoverRouter,
} from './features/handovers/handover.routes.js';
import {
  knowledgeResourceRouter,
  teamKnowledgeRouter,
  teamKnowledgeSearchRouter,
} from './features/knowledge/knowledge.routes.js';
import { serviceResourceRouter, teamServiceRouter } from './features/services/service.routes.js';
import { teamRouter } from './features/teams/team.routes.js';
import { getEnv } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/authenticate.js';
import { requireTeamRole } from './middleware/requireTeamRole.js';
import { validateOrigin } from './middleware/validateOrigin.js';

export function createApp() {
  const app = express();
  const { clientUrl, nodeEnv } = getEnv();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: clientUrl,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(validateOrigin);

  const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: nodeEnv === 'test' ? 1000 : 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { status: 429, message: 'Too many authentication attempts' } },
  });

  app.use('/api/auth', authRateLimit, authRouter);
  app.use('/api/teams/:teamId/services', teamServiceRouter);
  app.use('/api/teams/:teamId/knowledge', teamKnowledgeRouter);
  app.use('/api/teams/:teamId/search', teamKnowledgeSearchRouter);
  app.use('/api/teams/:teamId/handovers', teamHandoverRouter);
  app.use('/api/teams/:teamId/audit-events', teamAuditRouter);
  app.get(
    '/api/teams/:teamId/dashboard',
    requireAuth,
    requireTeamRole('OWNER', 'EDITOR', 'VIEWER'),
    getDashboard,
  );
  app.use('/api/services', serviceResourceRouter);
  app.use('/api/knowledge', knowledgeResourceRouter);
  app.use('/api/handovers', handoverResourceRouter);
  app.use('/api/handover-items', handoverItemResourceRouter);
  app.use(
    '/api/teams',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 60,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skip: (request) => ['GET', 'HEAD', 'OPTIONS'].includes(request.method),
      message: { error: { status: 429, message: 'Too many team changes' } },
    }),
    teamRouter,
  );

  app.get('/api/health', (_request, response) => {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    response.status(200).json({
      status: 'ok',
      service: 'opsatlas-api',
      database: states[mongoose.connection.readyState] || 'unknown',
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
