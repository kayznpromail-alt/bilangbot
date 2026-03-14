'use strict';

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new Database(path.join(DATA_DIR, 'orders.db'));

// Enable WAL mode for better concurrency performance
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS verified_orders (
    order_id   TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    username   TEXT NOT NULL,
    guild_id   TEXT NOT NULL,
    verified_at INTEGER NOT NULL,
    order_data TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS verification_attempts (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id     TEXT NOT NULL,
    user_id      TEXT NOT NULL,
    guild_id     TEXT NOT NULL,
    attempted_at INTEGER NOT NULL,
    success      INTEGER NOT NULL CHECK(success IN (0, 1))
  );

  CREATE INDEX IF NOT EXISTS idx_attempts_user_time
    ON verification_attempts (user_id, attempted_at);

  CREATE INDEX IF NOT EXISTS idx_orders_user_guild
    ON verified_orders (user_id, guild_id);

  CREATE INDEX IF NOT EXISTS idx_orders_verified_at
    ON verified_orders (guild_id, verified_at);
`);

/**
 * Retrieve a verified order by its order ID.
 * @param {string} orderId
 * @returns {{ order_id, user_id, username, guild_id, verified_at, order_data } | undefined}
 */
function getVerifiedOrder(orderId) {
  return db
    .prepare('SELECT * FROM verified_orders WHERE order_id = ?')
    .get(orderId);
}

/**
 * Persist a successfully verified order.
 * @param {string} orderId
 * @param {string} userId
 * @param {string} username
 * @param {string} guildId
 * @param {object} orderData  Raw order object from Billgang API
 */
function saveVerifiedOrder(orderId, userId, username, guildId, orderData) {
  db.prepare(`
    INSERT INTO verified_orders (order_id, user_id, username, guild_id, verified_at, order_data)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(orderId, userId, username, guildId, Date.now(), JSON.stringify(orderData));
}

/**
 * Record a verification attempt (success or failure).
 * @param {string} orderId
 * @param {string} userId
 * @param {string} guildId
 * @param {boolean} success
 */
function logAttempt(orderId, userId, guildId, success) {
  db.prepare(`
    INSERT INTO verification_attempts (order_id, user_id, guild_id, attempted_at, success)
    VALUES (?, ?, ?, ?, ?)
  `).run(orderId, userId, guildId, Date.now(), success ? 1 : 0);
}

/**
 * Count how many verification attempts a user has made within the last `windowMs` ms.
 * @param {string} userId
 * @param {number} windowMs  Default: 60 000 ms (1 minute)
 * @returns {number}
 */
function countRecentAttempts(userId, windowMs = 60_000) {
  const since = Date.now() - windowMs;
  const row = db
    .prepare(
      'SELECT COUNT(*) AS cnt FROM verification_attempts WHERE user_id = ? AND attempted_at >= ?'
    )
    .get(userId, since);
  return row ? row.cnt : 0;
}

/**
 * Get guild-level statistics.
 * @param {string} guildId
 * @returns {{ total: number, today: number }}
 */
function getStats(guildId) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const totalRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM verified_orders WHERE guild_id = ?')
    .get(guildId);

  const todayRow = db
    .prepare(
      'SELECT COUNT(*) AS cnt FROM verified_orders WHERE guild_id = ? AND verified_at >= ?'
    )
    .get(guildId, startOfDay.getTime());

  return {
    total: totalRow ? totalRow.cnt : 0,
    today: todayRow ? todayRow.cnt : 0,
  };
}

/**
 * Retrieve all orders verified by a specific user on a specific guild.
 * @param {string} userId
 * @param {string} guildId
 * @returns {Array<{ order_id, verified_at }>}
 */
function getOrdersByUser(userId, guildId) {
  return db
    .prepare(
      'SELECT order_id, verified_at FROM verified_orders WHERE user_id = ? AND guild_id = ? ORDER BY verified_at DESC'
    )
    .all(userId, guildId);
}

/**
 * Delete a verified order so it can be re-claimed.
 * @param {string} orderId
 * @returns {boolean}  true if a row was deleted
 */
function deleteVerifiedOrder(orderId) {
  const result = db
    .prepare('DELETE FROM verified_orders WHERE order_id = ?')
    .run(orderId);
  return result.changes > 0;
}

module.exports = {
  getVerifiedOrder,
  saveVerifiedOrder,
  logAttempt,
  countRecentAttempts,
  getStats,
  getOrdersByUser,
  deleteVerifiedOrder,
};
