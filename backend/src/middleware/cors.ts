import cors from 'cors';
import { getAllowedOrigins, getEnv } from '../config/env.js';
import { AppError } from './errorHandler.js';

export function createCorsMiddleware() {
  const env = getEnv();
  const allowedOrigins = getAllowedOrigins(env);

  return cors({
    origin(origin, callback) {
      // Allow requests with no Origin header only for health checks or non-browser tools in development
      if (!origin) {
        if (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'CORS_ORIGIN_REQUIRED', 'Origin header is required.'));
        return;
      }

      const isAllowedExplicit = allowedOrigins.includes(origin);
      const isDevExtensionWildcard =
        env.NODE_ENV === 'development' &&
        env.ALLOWED_EXTENSION_IDS.trim() === '' &&
        origin.startsWith('chrome-extension://');

      if (isAllowedExplicit || isDevExtensionWildcard) {
        callback(null, true);
        return;
      }

      callback(new AppError(403, 'CORS_FORBIDDEN', 'Origin is not permitted by CORS policy.'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 600,
  });
}
