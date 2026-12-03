const { query } = require('../config/database');
const {
  getActiveLockInfo,
  computeNextAttemptState,
} = require('../utils/loginRateLimit');

let tableEnsured = false;

async function ensureTable() {
  if (tableEnsured) return;
  await query(
    `CREATE TABLE IF NOT EXISTS login_attempts (
      attempt_key VARCHAR(160) PRIMARY KEY,
      failed_attempts INT NOT NULL DEFAULT 0,
      locked_until DATETIME DEFAULT NULL,
      last_attempt_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`
  );
  tableEnsured = true;
}

function toMySqlUtcDatetime(date) {
  if (!date) return null;
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function parseMySqlUtcDatetime(val) {
  if (!val) return null;
  if (val instanceof Date) return val;
  const iso = String(val).includes('T') ? String(val) : `${String(val).replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

const LoginAttempt = {
  async ensureTable() {
    await ensureTable();
  },

  async findByKeys(keys = []) {
    await ensureTable();
    const cleanKeys = keys.filter(Boolean);
    if (!cleanKeys.length) return [];
    const placeholders = cleanKeys.map(() => '?').join(',');
    const rows = await query(
      `SELECT attempt_key, failed_attempts, locked_until FROM login_attempts WHERE attempt_key IN (${placeholders})`,
      cleanKeys
    );
    return rows.map((r) => ({
      ...r,
      locked_until: parseMySqlUtcDatetime(r.locked_until),
    }));
  },

  async checkLock(keys = [], nowMs = Date.now()) {
    const records = await this.findByKeys(keys);
    let longestLock = { isLocked: false, retryAfterSeconds: 0, lockedUntil: null };
    for (const rec of records) {
      const info = getActiveLockInfo(rec, nowMs);
      if (info.isLocked && info.retryAfterSeconds > longestLock.retryAfterSeconds) {
        longestLock = info;
      }
    }
    return longestLock;
  },

  async recordFailure(keys = [], nowMs = Date.now()) {
    await ensureTable();
    const cleanKeys = keys.filter(Boolean);
    const existingRows = await this.findByKeys(cleanKeys);
    const byKey = new Map(existingRows.map((r) => [r.attempt_key, r]));

    let strictestResult = null;
    for (const key of cleanKeys) {
      const next = computeNextAttemptState(byKey.get(key), nowMs);
      await query(
        `INSERT INTO login_attempts (attempt_key, failed_attempts, locked_until)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE failed_attempts = VALUES(failed_attempts), locked_until = VALUES(locked_until)`,
        [key, next.failedAttempts, toMySqlUtcDatetime(next.lockedUntilDate)]
      );

      if (
        !strictestResult ||
        next.locked && !strictestResult.locked ||
        next.remainingAttempts < strictestResult.remainingAttempts
      ) {
        strictestResult = next;
      }
    }

    return strictestResult;
  },

  async clear(keys = []) {
    await ensureTable();
    const cleanKeys = keys.filter(Boolean);
    if (!cleanKeys.length) return;
    const placeholders = cleanKeys.map(() => '?').join(',');
    await query(
      `DELETE FROM login_attempts WHERE attempt_key IN (${placeholders})`,
      cleanKeys
    );
  },
};

module.exports = LoginAttempt;
