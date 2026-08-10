import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import env from './config/env.js';
import routes from './routes/index.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

/**
 * Builds the Express app WITHOUT starting a listener.
 *
 * This separation is what lets the integration tests drive the real app
 * through Supertest — same middleware, same routes, same error handling as
 * production — with no port binding and no open handles to clean up.
 */
export function createApp() {
  const app = express();

  // Correct client IPs for rate limiting when behind a platform proxy.
  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  // --- Security -----------------------------------------------------------
  app.use(
    helmet({
      // The API serves JSON only; CORP would otherwise block cross-origin reads.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin/non-browser callers (curl, health checks, SSR).
        if (!origin) return callback(null, true);
        if (env.clientOrigins.includes(origin)) return callback(null, true);
        return callback(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    })
  );

  // --- Parsing ------------------------------------------------------------
  // A 100kb cap: a legitimate order body is well under 5kb.
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(compression());

  if (!env.isTest) {
    app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  }

  // --- Routes -------------------------------------------------------------
  app.use('/api', apiLimiter, routes);

  app.get('/', (_req, res) =>
    res.json({
      success: true,
      data: { message: 'Food Delivery Order Management API. See /api for endpoints.' },
    })
  );

  // --- Fallbacks (must stay last) ----------------------------------------
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
