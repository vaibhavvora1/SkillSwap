// One place for every backend call: cookies, CSRF header, one shared refresh, clear errors.
const BASE = import.meta.env.VITE_API_URL || '/api';
const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class ApiError extends Error {
  constructor(status, error) {
    super(error?.message || fallbackErrorMessage(status));
    this.status = status;
    this.code = error?.code;
    this.details = error?.details ?? [];
  }
}

function fallbackErrorMessage(status) {
  if (status === 0) return 'Cannot reach the server. Check your connection and try again.';
  if (status >= 500) {
    return 'The service is temporarily unavailable. If your account may have been created, try logging in before submitting again.';
  }
  return `Request failed (${status}). Please check your details and try again.`;
}

let csrf = null;
let onSessionLost = () => {};

export const setSessionLostHandler = (fn) => {
  onSessionLost = fn;
};
export const resetCsrf = () => {
  csrf = null;
};
export const clearCsrfToken = resetCsrf;

async function getCsrf(force = false) {
  if (csrf && !force) return csrf;
  const res = await fetch(`${BASE}/auth/csrf`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  }).catch(() => {
    throw new ApiError(0, {
      code: 'NETWORK',
      message: 'Cannot reach SkillSwap right now. Check your connection and try again.',
    });
  });
  const json = await res.json().catch(() => null);
  csrf = json?.data?.csrfToken ?? null;
  if (!csrf) {
    throw new ApiError(res.status, {
      code: 'CSRF_UNAVAILABLE',
      message: 'Could not get a security token. Check that /api is proxied to the backend.',
    });
  }
  return csrf;
}

async function send(method, path, body, headers = {}) {
  const h = { Accept: 'application/json', ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (WRITES.has(method)) h['X-CSRF-Token'] = await getCsrf();
  try {
    return await fetch(`${BASE}${path}`, {
      method,
      headers: h,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, {
      code: 'NETWORK',
      message: 'Cannot reach SkillSwap right now. Check your connection and try again.',
    });
  }
}

// All parallel requests wait for one refresh call.
let refreshing = null;
export const refreshSession = () => {
  refreshing ??= send('POST', '/auth/refresh')
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

async function request(method, path, body, headers) {
  const attempt = async () => {
    const res = await send(method, path, body, headers);
    return { res, json: await res.json().catch(() => null) };
  };

  let { res, json } = await attempt();
  const code = json?.error?.code;

  if (res.status === 403 && code === 'CSRF_INVALID') {
    await getCsrf(true);
    ({ res, json } = await attempt());
  } else if (
    res.status === 401 &&
    code === 'TOKEN_EXPIRED' &&
    path !== '/auth/refresh' &&
    path !== '/auth/login' &&
    path !== '/auth/register'
  ) {
    if (await refreshSession()) {
      ({ res, json } = await attempt());
    } else if (path !== '/auth/me') {
      onSessionLost();
    }
  }

  if (!res.ok) throw new ApiError(res.status, json?.error);
  return json?.data ?? null;
}

export const newIdempotencyKey = () => crypto.randomUUID();

export const api = {
  get: (path) => request('GET', path),
  post: (path, body, headers) => request('POST', path, body ?? {}, headers),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
};

export async function apiRequest(path, { method = 'GET', body, headers } = {}) {
  const data = await request(method.toUpperCase(), path, body, headers);
  return { success: true, data };
}

export async function apiBlob(path) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { credentials: 'include', headers: { Accept: 'text/csv' } });
  } catch {
    throw new ApiError(0, {
      code: 'NETWORK',
      message: 'Cannot reach SkillSwap right now. Check your connection and try again.',
    });
  }
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new ApiError(res.status, json?.error);
  }
  return res.blob();
}
