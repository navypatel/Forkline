/**
 * Single HTTP boundary for the app.
 *
 * Every network call goes through `request()`, so the API's error envelope is
 * unwrapped in exactly one place. Components receive either data or an
 * `ApiRequestError` carrying field-level `details` — they never inspect
 * `response.ok` or parse JSON themselves.
 */

const API_BASE = (import.meta.env?.VITE_API_URL ?? '').replace(/\/$/, '');

export class ApiRequestError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    /** @type {Array<{path: string, message: string}>|undefined} */
    this.details = details;
  }

  /** Field-level errors keyed by path, ready to drop into form state. */
  get fieldErrors() {
    if (!this.details?.length) return {};
    return this.details.reduce((accumulator, detail) => {
      // "delivery.phone" -> "phone", so the shape matches the form's fields.
      const key = detail.path.split('.').pop();
      if (!accumulator[key]) accumulator[key] = detail.message;
      return accumulator;
    }, {});
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let response;

  try {
    response = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    // fetch only rejects on a transport failure — surface that as a
    // recognisable, actionable message rather than "Failed to fetch".
    throw new ApiRequestError(
      'Cannot reach the server. Check that the API is running and try again.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  }

  // 204 has no body to parse.
  const payload = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok || payload?.success === false) {
    throw new ApiRequestError(payload?.error?.message ?? `Request failed (${response.status})`, {
      status: response.status,
      code: payload?.error?.code ?? 'UNKNOWN',
      details: payload?.error?.details,
    });
  }

  return payload;
}

export const menuApi = {
  list: (params = {}, options) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
    ).toString();
    return request(`/menu${query ? `?${query}` : ''}`, options);
  },
  categories: (options) => request('/menu/categories', options),
  get: (id, options) => request(`/menu/${id}`, options),
};

export const orderApi = {
  create: (payload) => request('/orders', { method: 'POST', body: payload }),
  get: (id, options) => request(`/orders/${id}`, options),
  getByReference: (reference, options) => request(`/orders/reference/${reference}`, options),
  list: (params = {}, options) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== '')
    ).toString();
    return request(`/orders${query ? `?${query}` : ''}`, options);
  },
  updateStatus: (id, status, note) =>
    request(`/orders/${id}/status`, { method: 'PATCH', body: { status, note } }),
  cancel: (id, reason) => request(`/orders/${id}/cancel`, { method: 'POST', body: { reason } }),
};

export default { menuApi, orderApi, ApiRequestError };
