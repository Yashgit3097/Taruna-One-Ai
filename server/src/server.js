import { app } from './app.js';
import { env } from './config/env.js';
import { pool, testDatabaseConnection } from './database/db.js';
import { logger } from './common/logger/logger.js';
import { startReminderScheduler } from './modules/notifications/services/reminderScheduler.js';
import { startQuotationExpiryScheduler } from './modules/quotations/services/quotationExpiryService.js';
import { startAutomationScheduler } from './modules/automation/services/automationEngineService.js';

async function startServer() {
  await testDatabaseConnection();
  logger.info('PostgreSQL connection verified');

  const stopScheduler = startReminderScheduler(30_000);
  const stopQuotationExpiry = startQuotationExpiryScheduler(60_000);
  const stopAutomation = startAutomationScheduler(60_000);

  const server = app.listen(env.PORT, () => {
    logger.info(`TARUNA ONE AI server listening on http://localhost:${env.PORT}`, {
      env: env.NODE_ENV,
    });
  });

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    stopScheduler();
    stopQuotationExpiry();
    stopAutomation();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.error('Failed to start server', { message: err.message });
  process.exit(1);
});
