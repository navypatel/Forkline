/**
 * A single response envelope for the whole API so the client never has to
 * guess the shape of a payload:
 *
 *   success -> { success: true,  data, meta? }
 *   failure -> { success: false, error: { code, message, details? } }
 */

export function sendSuccess(res, { data, meta, status = 200 } = {}) {
  return res.status(status).json({
    success: true,
    data,
    ...(meta ? { meta } : {}),
  });
}

export function sendError(res, { status = 500, code = 'INTERNAL_ERROR', message, details } = {}) {
  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  });
}

export default { sendSuccess, sendError };
