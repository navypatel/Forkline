/**
 * Wraps an async route handler so a rejected promise reaches Express's error
 * middleware instead of becoming an unhandled rejection. Without this, every
 * controller would need its own try/catch.
 *
 * @param {(req, res, next) => Promise<unknown>} handler
 */
export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export default asyncHandler;
