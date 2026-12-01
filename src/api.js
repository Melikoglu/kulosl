const DEFAULT_API_ORIGIN = 'https://mapcanvas-zphiu3lr.manus.space';
const apiOrigin = (import.meta.env.VITE_API_URL || (window.location.hostname.endsWith('github.io') ? DEFAULT_API_ORIGIN : '')).replace(/\/$/, '');
const API_BASE = `${apiOrigin}/api`;
const SESSION_KEY = 'mapcanvas:session-token';
const REQUEST_TIMEOUT_MS = 15_000;
const RETRY_DELAYS_MS = [700, 1_500, 3_000];

let sessionToken = localStorage.getItem(SESSION_KEY) || '';

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status) {
  return status === 502 || status === 503 || status === 504;
}

function networkError(error) {
  const wrapped = new Error('Canlı servise ulaşılamadı. Servis uyanıyor olabilir; lütfen birkaç saniye sonra tekrar dene.');
  wrapped.code = 'network_unavailable';
  wrapped.cause = error;
  return wrapped;
}

async function fetchWithRetry(url, options, method) {
  const retryableRequest = method === 'GET' || method === 'HEAD';
  let attempt = 0;
  while (true) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeout);
      if (retryableRequest && isRetryableStatus(response.status) && attempt < RETRY_DELAYS_MS.length) {
        const retryAfter = Number(response.headers.get('Retry-After'));
        await wait(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : RETRY_DELAYS_MS[attempt]);
        attempt += 1;
        continue;
      }
      return response;
    } catch (error) {
      clearTimeout(timeout);
      if (!retryableRequest || attempt >= RETRY_DELAYS_MS.length) throw networkError(error);
      await wait(RETRY_DELAYS_MS[attempt]);
      attempt += 1;
    }
  }
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (sessionToken) headers.set('Authorization', `Bearer ${sessionToken}`);
  const method = String(options.method || 'GET').toUpperCase();
  const response = await fetchWithRetry(apiUrl(path), { ...options, headers, credentials: 'omit' }, method);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || (response.status >= 500 ? 'Canlı servis geçici olarak kullanılamıyor.' : 'İstek başarısız.'));
    error.status = response.status;
    error.code = payload.code || (response.status >= 500 ? 'server_unavailable' : 'request_failed');
    Object.assign(error, payload);
    throw error;
  }
  return payload;
}

function saveSession(response) {
  if (response?.sessionToken) {
    sessionToken = response.sessionToken;
    localStorage.setItem(SESSION_KEY, sessionToken);
  }
}

export function hasSession() {
  return Boolean(sessionToken);
}

export async function registerAccount(username, password, country) {
  const response = await request('/auth/register', { method: 'POST', body: JSON.stringify({ username, password, country }) });
  saveSession(response);
  return response;
}

export async function loginAccount(username, password) {
  const response = await request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
  saveSession(response);
  return response;
}

export async function logoutAccount() {
  try { await request('/auth/logout', { method: 'POST' }); } finally {
    sessionToken = '';
    localStorage.removeItem(SESSION_KEY);
  }
}

export async function getMe() {
  return request('/me');
}

export async function updateProfile(avatar) {
  return request('/profile', { method: 'POST', body: JSON.stringify({ avatar }) });
}

export async function heartbeat() {
  return request('/presence', { method: 'POST' });
}

export async function getPixels(since = '') {
  return request(`/pixels${since ? `?since=${encodeURIComponent(since)}` : ''}`);
}

export async function getStats(period = 'day') {
  return request(`/stats?period=${encodeURIComponent(period)}`);
}

export async function placeRemotePixel(x, y, color) {
  return request('/pixels', { method: 'POST', body: JSON.stringify({ x, y, color }) });
}

export async function getChat(after = 0) {
  return request(`/chat?after=${encodeURIComponent(after)}`);
}

export async function sendChat(message) {
  return request('/chat', { method: 'POST', body: JSON.stringify({ message }) });
}

export async function getDirectMessages(username, after = 0) {
  return request(`/dm?username=${encodeURIComponent(username)}&after=${encodeURIComponent(after)}`);
}

export async function sendDirectMessage(username, message) {
  return request('/dm', { method: 'POST', body: JSON.stringify({ username, message }) });
}
