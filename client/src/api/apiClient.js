import { clientEnv } from '../config/env.js';

export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   * @param {string} [code]
   * @param {Record<string, string>} [details]
   */
  constructor(message, status, code = 'API_ERROR', details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Shared credentialed API client for TARUNA ONE AI.
 * All requests send HTTP-only session cookies via `credentials: 'include'`.
 *
 * @param {string} path
 * @param {RequestInit & { body?: unknown }} [options]
 */
async function request(path, options = {}) {
  const { body, headers: customHeaders, ...rest } = options;

  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  let serializedBody = body;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    serializedBody = JSON.stringify(body);
  }

  const url = `${clientEnv.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const response = await fetch(url, {
    ...rest,
    headers,
    body: serializedBody,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    const errObj = payload?.error || {};
    throw new ApiError(
      errObj.message || `Request failed with status ${response.status}`,
      response.status,
      errObj.code || 'API_ERROR',
      errObj.details
    );
  }

  return payload;
}

async function requestBlob(path, options = {}) {
  const { body, headers: customHeaders, method = 'GET', ...rest } = options;
  const url = `${clientEnv.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const headers = {
    Accept: 'application/pdf, application/json',
    ...customHeaders,
  };
  let serializedBody = body;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    serializedBody = JSON.stringify(body);
  }

  const response = await fetch(url, {
    ...rest,
    method,
    headers,
    body: serializedBody,
    credentials: 'include',
  });

  if (!response.ok) {
    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json') ? await response.json() : null;
    const errObj = payload?.error || {};
    throw new ApiError(
      errObj.message || `Request failed with status ${response.status}`,
      response.status,
      errObj.code || 'API_ERROR',
      errObj.details
    );
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  return {
    blob,
    fileName: match ? match[1] : 'quotation.pdf',
  };
}

export const apiClient = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  getBlob: (path, options) => requestBlob(path, { ...options, method: 'GET' }),
  postBlob: (path, body, options) => requestBlob(path, { ...options, method: 'POST', body }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};
