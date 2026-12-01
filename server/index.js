import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { database, migrate } from './db.js';
import {
  COUNTRIES,
  createSession,
  deleteSession,
  getUser,
  hashPassword,
  publicUser,
  sessionCookie,
  clearSessionCookie,
  validateCountry,
  validateUsername,
  verifyPassword,
} from './auth.js';

const PORT = Number(process.env.PORT || 3000);
const MAP_WIDTH = 6400;
const MAP_HEIGHT = 5473;
const MAX_ENERGY = 120;
const PIXEL_COST = 4;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const allowedOrigins = new Set([
  'https://melikoglu.github.io',
  'https://mapcanvas-zphiu3lr.manus.space',
]);
const loginAttempts = new Map();
let databaseReady = false;
let databaseReadyPromise;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureDatabaseReady() {
  if (databaseReady) return true;
  if (databaseReadyPromise) return databaseReadyPromise;
  databaseReadyPromise = (async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        await migrate();
        databaseReady = true;
        return true;
      } catch (error) {
        databaseReady = false;
        console.error(`Database migration attempt ${attempt + 1} failed:`, error.message);
        if (attempt < 3) await wait(400 * (2 ** attempt));
      }
    }
    return false;
  })().finally(() => {
    databaseReadyPromise = undefined;
  });
  return databaseReadyPromise;
}

function isAllowedOrigin(origin) {
  if (!origin) return false;
  return allowedOrigins.has(origin) || origin.endsWith('.manus.computer') || origin.startsWith('http://localhost:');
}

function setCors(request, response) {
  const origin = request.headers.origin;
  if (isAllowedOrigin(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Access-Control-Allow-Credentials', 'true');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    response.setHeader('Vary', 'Origin');
  }
}

function sendJson(response, status, payload, headers = {}) {
  const body = JSON.stringify(payload);
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  response.end(body);
}

function sendError(response, status, message, code = 'request_failed', extra = {}) {
  sendJson(response, status, { error: message, code, ...extra });
}

async function readJson(request, limit = 32_000) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error('Request body is too large'), { status: 413, code: 'body_too_large' });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Geçersiz istek verisi'), { status: 400, code: 'invalid_json' });
  }
}

function serializeDate(value) {
  return value ? new Date(value).toISOString() : null;
}

function energyForUser(user) {
  const updated = new Date(user.energy_updated_at).getTime();
  const regenerated = Math.max(0, (Date.now() - updated) / 1000);
  return Math.min(MAX_ENERGY, Number(user.energy_seconds) + regenerated);
}

async function onlineCount() {
  await database().execute('DELETE FROM presence WHERE last_seen < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 60 SECOND)');
  const [rows] = await database().query('SELECT COUNT(*) AS count FROM presence WHERE last_seen >= DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 60 SECOND)');
  return Number(rows[0].count);
}

async function requireUser(request, response) {
  const user = await getUser(request, { bearerOnly: true });
  if (!user) {
    sendError(response, 401, 'Bu işlem için giriş yapmalısın.', 'auth_required');
    return null;
  }
  return user;
}

async function handleApi(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/api/health') {
    const ready = await ensureDatabaseReady();
    sendJson(response, 200, {
      ok: ready,
      service: 'mapcanvas-api',
      database: ready,
      ready,
    }, ready ? {} : { 'Retry-After': '2' });
    return;
  }

  if (!databaseReady && !(await ensureDatabaseReady())) {
    sendJson(response, 503, { error: 'Canlı servis hazırlanıyor. Lütfen birkaç saniye sonra tekrar dene.', code: 'database_unavailable' }, { 'Retry-After': '2' });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/register') {
    const body = await readJson(request);
    const username = validateUsername(body.username);
    const country = validateCountry(body.country);
    const password = String(body.password || '');
    if (!username) return sendError(response, 400, 'Kullanıcı adı 3–20 karakter olmalı; yalnızca harf, rakam ve alt çizgi kullanılabilir.', 'invalid_username');
    if (password.length < 6 || password.length > 128) return sendError(response, 400, 'Şifre 6–128 karakter arasında olmalı.', 'invalid_password');
    if (!country) return sendError(response, 400, `Uyruk şu seçeneklerden biri olmalı: ${COUNTRIES.join(', ')}.`, 'invalid_country');
    try {
      const passwordHash = await hashPassword(password);
      const [result] = await database().execute(
        'INSERT INTO users (username, password_hash, country) VALUES (?, ?, ?)',
        [username, passwordHash, country],
      );
      const userId = result.insertId;
      const session = await createSession(userId);
      const [rows] = await database().execute('SELECT * FROM users WHERE id = ?', [userId]);
      sendJson(response, 201, { user: publicUser(rows[0], MAX_ENERGY), energy: MAX_ENERGY, sessionToken: session.token }, { 'Set-Cookie': sessionCookie(session.token, session.expires) });
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') return sendError(response, 409, 'Bu kullanıcı adı zaten kullanılıyor.', 'username_taken');
      throw error;
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/login') {
    const body = await readJson(request);
    const username = validateUsername(body.username);
    const password = String(body.password || '');
    if (!username || !password) return sendError(response, 400, 'Kullanıcı adı ve şifre gerekli.', 'invalid_credentials');
    const attemptKey = `${request.socket.remoteAddress || 'unknown'}:${username}`;
    const attempt = loginAttempts.get(attemptKey);
    if (attempt?.blockedUntil > Date.now()) return sendError(response, 429, 'Çok fazla başarısız deneme. Bir dakika sonra tekrar dene.', 'login_rate_limited');
    const [rows] = await database().execute('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
    if (!rows[0] || !(await verifyPassword(password, rows[0].password_hash))) {
      const next = { count: (attempt?.count || 0) + 1, blockedUntil: 0 };
      if (next.count >= 5) next.blockedUntil = Date.now() + 60_000;
      loginAttempts.set(attemptKey, next);
      return sendError(response, next.blockedUntil ? 429 : 401, next.blockedUntil ? 'Çok fazla başarısız deneme. Bir dakika sonra tekrar dene.' : 'Kullanıcı adı veya şifre hatalı.', next.blockedUntil ? 'login_rate_limited' : 'invalid_credentials');
    }
    loginAttempts.delete(attemptKey);
    const session = await createSession(rows[0].id);
    sendJson(response, 200, { user: publicUser(rows[0], energyForUser(rows[0])), sessionToken: session.token }, { 'Set-Cookie': sessionCookie(session.token, session.expires) });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/logout') {
    const user = await getUser(request, { bearerOnly: true });
    await deleteSession(request, { bearerOnly: true });
    if (user) await database().execute('DELETE FROM presence WHERE user_id = ?', [user.id]);
    sendJson(response, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie() });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/profile') {
    const user = await requireUser(request, response);
    if (!user) return;
    const body = await readJson(request, 450_000);
    const avatar = String(body.avatar || '').trim();
    if (avatar && (avatar.length > 360_000 || !/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(avatar))) {
      return sendError(response, 400, 'Profil resmi PNG, JPG, WEBP veya GIF olmalı ve 260 KB altında kalmalı.', 'invalid_avatar');
    }
    await database().execute('UPDATE users SET avatar_data = ? WHERE id = ?', [avatar || null, user.id]);
    user.avatar_data = avatar || null;
    sendJson(response, 200, { user: publicUser(user, energyForUser(user)) });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/me') {
    const user = await getUser(request);
    const count = await onlineCount();
    sendJson(response, 200, { user: publicUser(user, user ? energyForUser(user) : undefined), onlineCount: count });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/pixels') {
    const since = url.searchParams.get('since');
    const query = since
      ? ['SELECT x, y, color, updated_at AS updatedAt FROM pixels WHERE updated_at > ? ORDER BY updated_at ASC LIMIT 20000', [new Date(since)]]
      : ['SELECT x, y, color, updated_at AS updatedAt FROM pixels ORDER BY updated_at ASC LIMIT 100000', []];
    const [rows] = await database().execute(query[0], query[1]);
    const pixels = rows.map((pixel) => ({ x: pixel.x, y: pixel.y, color: pixel.color, updatedAt: serializeDate(pixel.updatedAt) }));
    sendJson(response, 200, { pixels, latestUpdatedAt: pixels.at(-1)?.updatedAt || since || null });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/stats') {
    const period = ['day', 'week', 'month'].includes(url.searchParams.get('period')) ? url.searchParams.get('period') : 'day';
    const interval = period === 'month' ? '30 DAY' : period === 'week' ? '7 DAY' : '1 DAY';
    const [users, colors, countries] = await Promise.all([
      database().execute(`SELECT u.username, COUNT(*) AS count FROM pixel_events e JOIN users u ON u.id = e.user_id WHERE e.created_at >= DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ${interval}) GROUP BY e.user_id, u.username ORDER BY count DESC, u.username ASC LIMIT 10`),
      database().execute(`SELECT color, COUNT(*) AS count FROM pixel_events WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ${interval}) GROUP BY color ORDER BY count DESC, color ASC LIMIT 10`),
      database().execute(`SELECT u.country, COUNT(*) AS count FROM pixel_events e JOIN users u ON u.id = e.user_id WHERE e.created_at >= DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ${interval}) GROUP BY u.country ORDER BY count DESC, u.country ASC LIMIT 10`),
    ]);
    sendJson(response, 200, {
      period,
      generatedAt: new Date().toISOString(),
      users: users[0].map((row) => ({ username: row.username, count: Number(row.count) })),
      colors: colors[0].map((row) => ({ color: row.color, count: Number(row.count) })),
      countries: countries[0].map((row) => ({ country: row.country, count: Number(row.count) })),
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/presence') {
    const user = await requireUser(request, response);
    if (!user) return;
    const energy = energyForUser(user);
    await database().execute(
      `INSERT INTO presence (user_id, last_seen) VALUES (?, UTC_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE last_seen = UTC_TIMESTAMP(3)`,
      [user.id],
    );
    sendJson(response, 200, { ok: true, onlineCount: await onlineCount(), energy: Math.floor(energy) });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/pixels') {
    const user = await requireUser(request, response);
    if (!user) return;
    const body = await readJson(request);
    const x = Number(body.x);
    const y = Number(body.y);
    const color = String(body.color || '').toLowerCase();
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= MAP_WIDTH || y >= MAP_HEIGHT || !/^#[0-9a-f]{6}$/.test(color)) {
      return sendError(response, 400, 'Geçersiz piksel koordinatı veya renk.', 'invalid_pixel');
    }
    const connection = await database().getConnection();
    try {
      await connection.beginTransaction();
      const [userRows] = await connection.execute('SELECT energy_seconds, energy_updated_at FROM users WHERE id = ? FOR UPDATE', [user.id]);
      const current = energyForUser(userRows[0]);
      const [existingRows] = await connection.execute('SELECT color, updated_at AS updatedAt FROM pixels WHERE x = ? AND y = ? FOR UPDATE', [x, y]);
      if (existingRows[0]?.color === color) {
        await connection.commit();
        return sendJson(response, 200, { pixel: { x, y, color, updatedAt: serializeDate(existingRows[0].updatedAt) }, energy: Math.floor(current), unchanged: true });
      }
      if (current < PIXEL_COST) {
        await connection.rollback();
        return sendError(response, 429, 'Piksel süren dolana kadar bekle.', 'cooldown', { energy: Math.floor(current), needed: PIXEL_COST });
      }
      const remaining = current - PIXEL_COST;
      const now = new Date();
      await connection.execute('UPDATE users SET energy_seconds = ?, energy_updated_at = ? WHERE id = ?', [remaining, now, user.id]);
      await connection.execute(
        `INSERT INTO pixels (x, y, color, user_id, updated_at) VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE color = VALUES(color), user_id = VALUES(user_id), updated_at = VALUES(updated_at)`,
        [x, y, color, user.id, now],
      );
      await connection.execute('INSERT INTO pixel_events (x, y, color, user_id, created_at) VALUES (?, ?, ?, ?, ?)', [x, y, color, user.id, now]);
      await connection.commit();
      sendJson(response, 201, { pixel: { x, y, color, updatedAt: now.toISOString() }, energy: Math.floor(remaining) });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/chat') {
    const user = await requireUser(request, response);
    if (!user) return;
    const after = Number(url.searchParams.get('after') || 0);
    const [rows] = after > 0
      ? await database().execute(
        `SELECT c.id, c.body, c.created_at AS createdAt, u.username, u.country, u.avatar_data AS avatar
         FROM chat_messages c JOIN users u ON u.id = c.user_id
         WHERE c.id > ? ORDER BY c.id ASC LIMIT 80`,
        [Number.isSafeInteger(after) ? after : 0],
      )
      : await database().query(
        `SELECT c.id, c.body, c.created_at AS createdAt, u.username, u.country, u.avatar_data AS avatar
         FROM chat_messages c JOIN users u ON u.id = c.user_id
         ORDER BY c.id DESC LIMIT 80`,
      );
    if (after === 0) rows.reverse();
    sendJson(response, 200, { messages: rows.map((message) => ({ id: Number(message.id), body: message.body, username: message.username, country: message.country, avatar: message.avatar || null, createdAt: serializeDate(message.createdAt) })), onlineCount: await onlineCount() });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/dm') {
    const user = await requireUser(request, response);
    if (!user) return;
    const username = validateUsername(url.searchParams.get('username'));
    if (!username || username === user.username) return sendError(response, 400, 'Geçerli bir oyuncu seçmelisin.', 'invalid_recipient');
    const [targetRows] = await database().execute('SELECT id, username, country, avatar_data FROM users WHERE username = ? LIMIT 1', [username]);
    if (!targetRows[0]) return sendError(response, 404, 'Bu oyuncu bulunamadı.', 'recipient_not_found');
    const target = targetRows[0];
    const after = Number(url.searchParams.get('after') || 0);
    const params = after > 0
      ? [user.id, target.id, target.id, user.id, Number.isSafeInteger(after) ? after : 0]
      : [user.id, target.id, target.id, user.id];
    const sql = after > 0
      ? `SELECT m.id, m.body, m.created_at AS createdAt, u.username, u.country, u.avatar_data AS avatar
         FROM direct_messages m JOIN users u ON u.id = m.sender_id
         WHERE ((m.sender_id = ? AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = ?)) AND m.id > ?
         ORDER BY m.id ASC LIMIT 80`
      : `SELECT m.id, m.body, m.created_at AS createdAt, u.username, u.country, u.avatar_data AS avatar
         FROM direct_messages m JOIN users u ON u.id = m.sender_id
         WHERE (m.sender_id = ? AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = ?)
         ORDER BY m.id DESC LIMIT 80`;
    const [rows] = await database().execute(sql, params);
    if (after === 0) rows.reverse();
    sendJson(response, 200, {
      target: { id: Number(target.id), username: target.username, country: target.country, avatar: target.avatar_data || null },
      messages: rows.map((message) => ({ id: Number(message.id), body: message.body, username: message.username, country: message.country, avatar: message.avatar || null, createdAt: serializeDate(message.createdAt) })),
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/chat') {
    const user = await requireUser(request, response);
    if (!user) return;
    const body = await readJson(request);
    const message = String(body.message || '').trim();
    if (!message || message.length > 240) return sendError(response, 400, 'Mesaj 1–240 karakter arasında olmalı.', 'invalid_message');
    const [recent] = await database().execute('SELECT created_at FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT 1', [user.id]);
    if (recent[0] && Date.now() - new Date(recent[0].created_at).getTime() < 900) return sendError(response, 429, 'Çok hızlı mesaj gönderiyorsun.', 'message_rate_limited');
    const [result] = await database().execute('INSERT INTO chat_messages (user_id, body) VALUES (?, ?)', [user.id, message]);
    sendJson(response, 201, { message: { id: Number(result.insertId), body: message, username: user.username, country: user.country, createdAt: new Date().toISOString() } });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/dm') {
    const user = await requireUser(request, response);
    if (!user) return;
    const body = await readJson(request);
    const username = validateUsername(body.username);
    const message = String(body.message || '').trim();
    if (!username || username === user.username) return sendError(response, 400, 'Geçerli bir oyuncu seçmelisin.', 'invalid_recipient');
    if (!message || message.length > 240) return sendError(response, 400, 'Mesaj 1–240 karakter arasında olmalı.', 'invalid_message');
    const [targetRows] = await database().execute('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
    if (!targetRows[0]) return sendError(response, 404, 'Bu oyuncu bulunamadı.', 'recipient_not_found');
    const [recent] = await database().execute('SELECT created_at FROM direct_messages WHERE sender_id = ? ORDER BY id DESC LIMIT 1', [user.id]);
    if (recent[0] && Date.now() - new Date(recent[0].created_at).getTime() < 700) return sendError(response, 429, 'Çok hızlı mesaj gönderiyorsun.', 'message_rate_limited');
    const [result] = await database().execute('INSERT INTO direct_messages (sender_id, recipient_id, body) VALUES (?, ?, ?)', [user.id, targetRows[0].id, message]);
    sendJson(response, 201, { message: { id: Number(result.insertId), body: message, username: user.username, country: user.country, avatar: user.avatar_data || null, createdAt: new Date().toISOString() } });
    return;
  }

  sendError(response, 404, 'API yolu bulunamadı.', 'not_found');
}

const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json; charset=utf-8', '.ico': 'image/x-icon' };

async function serveStatic(request, response, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return sendError(response, 405, 'Method not allowed', 'method_not_allowed');
  let requested = decodeURIComponent(url.pathname);
  if (requested === '/') requested = '/index.html';
  const safePath = path.normalize(requested).replace(/^([.][.][/\\])+/, '');
  let filePath = path.join(distDir, safePath);
  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) throw new Error('not_file');
  } catch {
    filePath = path.join(distDir, 'index.html');
  }
  try {
    const content = await readFile(filePath);
    const type = contentTypes[path.extname(filePath)] || 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': path.extname(filePath) === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable' });
    if (request.method === 'HEAD') response.end(); else response.end(content);
  } catch {
    sendError(response, 404, 'Sayfa bulunamadı.', 'not_found');
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  setCors(request, response);
  if (request.method === 'OPTIONS') {
    response.writeHead(204);
    response.end();
    return;
  }
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(request, response, url);
    else await serveStatic(request, response, url);
  } catch (error) {
    console.error(error);
    sendError(response, error.status || 500, error.status ? error.message : 'Sunucu hatası.', error.code || 'server_error');
  }
});

void ensureDatabaseReady();
server.listen(PORT, '0.0.0.0', () => console.log(`MapCanvas server listening on 0.0.0.0:${PORT}`));
