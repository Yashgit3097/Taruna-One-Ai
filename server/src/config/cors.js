import cors from 'cors';
import { env } from './env.js';

const allowedOrigins = [env.CLIENT_URL];

export const corsMiddleware = cors({
  origin(origin, callback) {
    // Allow non-browser requests (e.g. curl, server-to-server, supertest) with no Origin header
    if (!origin) {
      return callback(null, true);
    }
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Workspace-Id'],
});
