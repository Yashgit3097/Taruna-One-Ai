import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { corsMiddleware } from './config/cors.js';
import { testDatabaseConnection } from './database/db.js';
import { errorHandler } from './common/middleware/errorHandler.js';
import { notFoundHandler } from './common/middleware/notFoundHandler.js';
import { aiRoutes } from './modules/ai/routes/aiRoutes.js';
import { analyticsRoutes } from './modules/analytics/routes/analyticsRoutes.js';
import {
  communicationRoutes,
  communicationWebhookRoutes,
} from './modules/communications/routes/communicationRoutes.js';
import { authRoutes } from './modules/auth/routes/authRoutes.js';
import {
  crmIntelligenceRoutes,
  workspaceAutomationRoutes,
} from './modules/automation/routes/automationRoutes.js';
import { contactRoutes } from './modules/contacts/routes/contactRoutes.js';
import { crmConfigRoutes } from './modules/crmConfig/routes/crmConfigRoutes.js';
import { leadRoutes } from './modules/leads/routes/leadRoutes.js';
import { notificationRoutes } from './modules/notifications/routes/notificationRoutes.js';
import { publicQuotationRoutes } from './modules/quotations/routes/publicQuotationRoutes.js';
import { quotationRoutes } from './modules/quotations/routes/quotationRoutes.js';
import { quotationTemplateRoutes } from './modules/quotations/routes/quotationTemplateRoutes.js';
import { taskRoutes } from './modules/tasks/routes/taskRoutes.js';
import { invitationRoutes, workspaceRoutes } from './modules/workspaces/routes/workspaceRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(corsMiddleware);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res, next) => {
    try {
      await testDatabaseConnection();
      res.status(200).json({
        success: true,
        data: {
          status: 'ok',
          database: 'connected',
          timestamp: new Date().toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/workspace', crmConfigRoutes);
  app.use('/api/workspace/automation-rules', workspaceAutomationRoutes);
  app.use('/api/crm', crmIntelligenceRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/communications', communicationRoutes);
  app.use('/api/webhooks/communications', communicationWebhookRoutes);
  app.use('/api/invitations', invitationRoutes);
  app.use('/api/contacts', contactRoutes);
  app.use('/api/leads', leadRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/public/quotations', publicQuotationRoutes);
  app.use('/api/quotations', quotationRoutes);
  app.use('/api/quotation-templates', quotationTemplateRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
