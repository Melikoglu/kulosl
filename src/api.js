const DEFAULT_API_ORIGIN = 'https://mapcanvas-zphiu3lr.manus.space';
const apiOrigin = (import.meta.env.VITE_API_URL || (window.location.hostname.endsWith('github.io') ? DEFAULT_API_ORIGIN : '')).replace(/\/$/, '');
const API_BASE = `${apiOrigin}/api`;
const SESSION_KEY = 'mapcanvas:session-token';

let sessionToken = localStorage.getItem(SESSION_KEY) || '';

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (sessionToken) headers.set('Authorization', `Bearer ${sessionToken}`);
  const response = await fetch(apiUrl(path), { ...options, headers, credentials: 'omit' });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || 'İstek başarısız.');
    error.status = response.status;
    error.code = payload.code;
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

export async function heartbeat() {
  return request('/presence', { method: 'POST' });
}

export async function getPixels(since = '') {
  return request(`/pixels${since ? `?since=${encodeURIComponent(since)}` : ''}`);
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
