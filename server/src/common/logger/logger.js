import { env } from '../../config/env.js';

function formatMeta(meta) {
  if (!meta || Object.keys(meta).length === 0) return '';
  return ` ${JSON.stringify(meta)}`;
}

export const logger = {
  info(message, meta) {
    if (env.isTest) return;
    console.log(`[INFO] ${new Date().toISOString()} ${message}${formatMeta(meta)}`);
  },
  warn(message, meta) {
    if (env.isTest) return;
    console.warn(`[WARN] ${new Date().toISOString()} ${message}${formatMeta(meta)}`);
  },
  error(message, meta) {
    if (env.isTest && !process.env.DEBUG_TESTS) return;
    console.error(`[ERROR] ${new Date().toISOString()} ${message}${formatMeta(meta)}`);
  },
  devOnly(message, meta) {
    if (!env.isDev) return;
    console.log(`[DEV] ${new Date().toISOString()} ${message}${formatMeta(meta)}`);
  },
};
