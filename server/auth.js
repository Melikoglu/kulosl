import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import { database } from './db.js';

const scrypt = promisify(scryptCallback);
export const COUNTRIES = ['Türkiye', 'Almanya', 'Fransa', 'Birleşik Krallık', 'ABD'];
const SESSION_DAYS = 30;

export function normalizeUsername(value) {
  return String(value || '').trim().toLowerCase();
}

export function validateUsername(value) {
  const username = normalizeUsername(value);
  return /^[a-z0-9_]{3,20}$/.test(username) ? username : null;
}

export function validateCountry(value) {
  const country = String(value || '').trim();
  return COUNTRIES.includes(country) ? country : null;
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(String(password), salt, 64, { N: 16384, r: 8, p: 1 });
  return `${salt.toString('hex')}:${Buffer.from(derived).toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [saltHex, hashHex] = String(stored || '').split(':');
  if (!saltHex || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, 'hex');
    const actual = Buffer.from(await scrypt(String(password), Buffer.from(saltHex, 'hex'), expected.length, { N: 16384, r: 8, p: 1 }));
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(userId) {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await database().execute(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    [hashToken(token), userId, expires],
  );
  return { token, expires };
}

export function sessionCookie(token, expires) {
  return `mapcanvas_session=${encodeURIComponent(token)}; Max-Age=${Math.floor((expires.getTime() - Date.now()) / 1000)}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

export function clearSessionCookie() {
  return 'mapcanvas_session=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax';
}

function tokenFromRequest(request, bearerOnly = false) {
  const authorization = request.headers.authorization || '';
  if (authorization.startsWith('Bearer ')) return authorization.slice(7).trim();
  if (bearerOnly) return '';
  const cookie = request.headers.cookie || '';
  const match = cookie.match(/(?:^|;\s*)mapcanvas_session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

export async function getUser(request, { bearerOnly = false } = {}) {
  const token = tokenFromRequest(request, bearerOnly);
  if (!token) return null;
  const [rows] = await database().execute(
    `SELECT u.id, u.username, u.country, u.avatar_data, u.energy_seconds, u.energy_updated_at, u.created_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP(3)
     LIMIT 1`,
    [hashToken(token)],
  );
  return rows[0] || null;
}

export async function deleteSession(request, { bearerOnly = false } = {}) {
  const token = tokenFromRequest(request, bearerOnly);
  if (token) await database().execute('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
}

export function publicUser(user, energy = undefined) {
  if (!user) return null;
  return {
    id: Number(user.id),
    username: user.username,
    country: user.country,
    avatar: user.avatar_data || null,
    createdAt: new Date(user.created_at).toISOString(),
    ...(energy === undefined ? {} : { energy: Number(energy) }),
  };
}
