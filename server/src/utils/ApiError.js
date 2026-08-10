/**
 * Every failure the API deliberately produces is an ApiError. The error
 * middleware can therefore tell "we rejected this on purpose" (safe to expose)
 * apart from "something blew up" (never expose internals).
 */
export class ApiError extends Error {
  /**
   * @param {number} statusCode
   * @param {string} code    stable machine-readable code for API consumers
   * @param {string} message human-readable message
   * @param {Array<{path: string, message: string}>} [details]
   */
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, ApiError);
  }

  static badRequest(message, details) {
    return new ApiError(400, 'BAD_REQUEST', message, details);
  }

  static validation(message = 'Request validation failed', details) {
    return new ApiError(422, 'VALIDATION_ERROR', message, details);
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(404, 'NOT_FOUND', message);
  }

  static conflict(message, details) {
    return new ApiError(409, 'CONFLICT', message, details);
  }

  static unprocessable(message, details) {
    return new ApiError(422, 'UNPROCESSABLE_ENTITY', message, details);
  }

  static tooManyRequests(message = 'Too many requests, please slow down') {
    return new ApiError(429, 'RATE_LIMITED', message);
  }

  static internal(message = 'Something went wrong') {
    return new ApiError(500, 'INTERNAL_ERROR', message);
  }
}

export default ApiError;
