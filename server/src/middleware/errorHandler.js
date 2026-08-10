import mongoose from 'mongoose';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import { sendError } from '../utils/apiResponse.js';
import logger from '../utils/logger.js';

/** 404 handler for unmatched routes — runs before the error handler. */
export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Central error translator. Anything that is not an intentional ApiError is
 * logged in full and reported to the client as a generic 500 — internal
 * messages and stack traces never cross the network in production.
 */
// eslint-disable-next-line no-unused-vars -- Express identifies error middleware by arity
export function errorHandler(error, req, res, _next) {
  let normalized = error;

  if (error instanceof mongoose.Error.ValidationError) {
    normalized = ApiError.validation(
      'Data validation failed',
      Object.values(error.errors).map((issue) => ({
        path: issue.path,
        message: issue.message,
      }))
    );
  } else if (error instanceof mongoose.Error.CastError) {
    normalized = ApiError.badRequest(`Invalid value for "${error.path}"`);
  } else if (error?.code === 11000) {
    normalized = ApiError.conflict('A record with these details already exists', [
      { path: Object.keys(error.keyValue ?? {}).join(', '), message: 'Must be unique' },
    ]);
  } else if (error?.type === 'entity.parse.failed') {
    normalized = ApiError.badRequest('Malformed JSON in request body');
  } else if (!(error instanceof ApiError)) {
    logger.error('Unhandled error', {
      message: error?.message,
      stack: env.isProduction ? undefined : error?.stack,
      path: req.originalUrl,
    });
    normalized = ApiError.internal();
  }

  if (normalized.statusCode >= 500) {
    logger.error('Request failed', { path: req.originalUrl, message: normalized.message });
  } else {
    logger.debug('Request rejected', {
      path: req.originalUrl,
      code: normalized.code,
      message: normalized.message,
    });
  }

  return sendError(res, {
    status: normalized.statusCode,
    code: normalized.code,
    message: normalized.message,
    details: normalized.details,
  });
}

export default errorHandler;
