import rateLimit from 'express-rate-limit';
import env from '../config/env.js';
import { sendError } from '../utils/apiResponse.js';

const rejection = (res) =>
  sendError(res, {
    status: 429,
    code: 'RATE_LIMITED',
    message: 'Too many requests — please wait a moment and try again.',
  });

/** Broad limiter applied to every /api route. */
export const apiLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest, // deterministic tests shouldn't fight the limiter
  handler: (_req, res) => rejection(res),
});

/**
 * Tighter limiter on order writes. Placing an order is the expensive,
 * abusable operation — a scraper hitting the menu is far less costly.
 */
export const orderWriteLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.ORDER_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, res) => rejection(res),
});

export default apiLimiter;
