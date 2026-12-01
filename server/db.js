import mysql from 'mysql2/promise';

let pool;
let migrationPromise;

const TRANSIENT_DB_ERRORS = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
  'PROTOCOL_CONNECTION_LOST',
  'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR',
  'PROTOCOL_ENQUEUE_AFTER_QUIT',
]);

function createPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured');
  return mysql.createPool({
    uri: process.env.DATABASE_URL,
    connectionLimit: 8,
    maxIdle: 4,
    // Managed MySQL closes idle connections after roughly 340 seconds.
    // Close them earlier so the pool does not hand out stale sockets after sleep.
    idleTimeout: 180_000,
    waitForConnections: true,
    queueLimit: 0,
    connectTimeout: 10_000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined,
  });
}

function getPool() {
  if (!pool) pool = createPool();
  return pool;
}

function isTransientError(error) {
  return TRANSIENT_DB_ERRORS.has(error?.code) || /connection is closed|closed connection|socket hang up/i.test(String(error?.message || ''));
}

function isReadStatement(statement) {
  return /^\s*(SELECT|SHOW|DESCRIBE|DESC|EXPLAIN|WITH)\b/i.test(String(statement || ''));
}

async function resetPool(brokenPool) {
  if (pool !== brokenPool) return;
  pool = undefined;
  try {
    await brokenPool.end();
  } catch {
    // The pool is already discarded; the next request creates a fresh one.
  }
}

async function runPoolMethod(method, args) {
  const statement = args[0];
  const retryRead = isReadStatement(statement);
  let attempt = 0;
  while (true) {
    const activePool = getPool();
    try {
      return await activePool[method](...args);
    } catch (error) {
      if (!retryRead || attempt >= 1 || !isTransientError(error)) throw error;
      attempt += 1;
      await resetPool(activePool);
    }
  }
}

export function database() {
  return {
    execute: (...args) => runPoolMethod('execute', args),
    query: (...args) => runPoolMethod('query', args),
    getConnection: async () => {
      let attempt = 0;
      while (true) {
        const activePool = getPool();
        let connection;
        try {
          connection = await activePool.getConnection();
          await connection.ping();
          return connection;
        } catch (error) {
          connection?.destroy();
          if (attempt >= 1 || !isTransientError(error)) throw error;
          attempt += 1;
          await resetPool(activePool);
        }
      }
    },
  };
}

export async function migrate() {
  if (!migrationPromise) {
    migrationPromise = (async () => {
      const connection = await database().getConnection();
      try {
        await connection.query(`
          CREATE TABLE IF NOT EXISTS users (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            username VARCHAR(20) NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            country VARCHAR(40) NOT NULL,
            avatar_data MEDIUMTEXT NULL,
            energy_seconds DECIMAL(8,3) NOT NULL DEFAULT 120,
            energy_updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            PRIMARY KEY (id),
            UNIQUE KEY users_username_unique (username)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        try {
          await connection.query('ALTER TABLE users ADD COLUMN avatar_data MEDIUMTEXT NULL');
        } catch (error) {
          if (!['ER_DUP_FIELDNAME', 'ER_DUP_COLUMN'].includes(error.code)) throw error;
        }
        await connection.query('ALTER TABLE users MODIFY COLUMN energy_seconds DECIMAL(8,3) NOT NULL DEFAULT 120');
        await connection.query(`
          CREATE TABLE IF NOT EXISTS sessions (
            token_hash CHAR(64) NOT NULL,
            user_id BIGINT UNSIGNED NOT NULL,
            created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            expires_at DATETIME(3) NOT NULL,
            PRIMARY KEY (token_hash),
            KEY sessions_user_idx (user_id),
            KEY sessions_expiry_idx (expires_at),
            CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        await connection.query(`
          CREATE TABLE IF NOT EXISTS pixels (
            x INT UNSIGNED NOT NULL,
            y INT UNSIGNED NOT NULL,
            color CHAR(7) NOT NULL,
            user_id BIGINT UNSIGNED NOT NULL,
            updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            PRIMARY KEY (x, y),
            KEY pixels_updated_idx (updated_at),
            CONSTRAINT pixels_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        await connection.query(`
          CREATE TABLE IF NOT EXISTS pixel_events (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            x INT UNSIGNED NOT NULL,
            y INT UNSIGNED NOT NULL,
            color CHAR(7) NOT NULL,
            user_id BIGINT UNSIGNED NOT NULL,
            created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            PRIMARY KEY (id),
            KEY pixel_events_time_idx (created_at),
            KEY pixel_events_user_time_idx (user_id, created_at),
            CONSTRAINT pixel_events_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        await connection.query(`
          CREATE TABLE IF NOT EXISTS chat_messages (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            body VARCHAR(240) NOT NULL,
            created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            PRIMARY KEY (id),
            KEY chat_created_idx (created_at),
            CONSTRAINT chat_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        await connection.query(`
          CREATE TABLE IF NOT EXISTS presence (
            user_id BIGINT UNSIGNED NOT NULL,
            last_seen DATETIME(3) NOT NULL,
            PRIMARY KEY (user_id),
            KEY presence_seen_idx (last_seen),
            CONSTRAINT presence_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
        await connection.query(`
          CREATE TABLE IF NOT EXISTS direct_messages (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            sender_id BIGINT UNSIGNED NOT NULL,
            recipient_id BIGINT UNSIGNED NOT NULL,
            body VARCHAR(240) NOT NULL,
            created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            PRIMARY KEY (id),
            KEY direct_messages_pair_idx (sender_id, recipient_id, id),
            KEY direct_messages_recipient_idx (recipient_id, id),
            CONSTRAINT direct_messages_sender_fk FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
            CONSTRAINT direct_messages_recipient_fk FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
      } finally {
        connection.release();
      }
    })().catch((error) => {
      migrationPromise = undefined;
      throw error;
    });
  }
  return migrationPromise;
}

export async function closeDatabase() {
  if (pool) await pool.end();
}
