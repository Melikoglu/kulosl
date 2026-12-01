import mysql from 'mysql2/promise';

let pool;
let migrationPromise;

function getPool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured');
  if (!pool) {
    pool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      connectionLimit: 8,
      maxIdle: 4,
      idleTimeout: 240000,
      enableKeepAlive: true,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined,
    });
  }
  return pool;
}

export function database() {
  return getPool();
}

export async function migrate() {
  if (!migrationPromise) {
    migrationPromise = (async () => {
      const connection = await getPool().getConnection();
      try {
        await connection.query(`
          CREATE TABLE IF NOT EXISTS users (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            username VARCHAR(20) NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            country VARCHAR(40) NOT NULL,
            energy_seconds DECIMAL(8,3) NOT NULL DEFAULT 60,
            energy_updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            PRIMARY KEY (id),
            UNIQUE KEY users_username_unique (username)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        `);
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
