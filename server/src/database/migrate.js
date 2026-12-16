import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './db.js';
import { logger } from '../common/logger/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsFolder = path.resolve(__dirname, '../../drizzle/migrations');

async function runMigrations() {
  logger.info('Applying Drizzle migrations...', { migrationsFolder });
  await migrate(db, { migrationsFolder });
  logger.info('Drizzle migrations applied successfully');
}

runMigrations()
  .catch((err) => {
    logger.error('Migration failed', { message: err.message });
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
