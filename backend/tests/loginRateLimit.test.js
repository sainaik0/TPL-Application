const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_FAILED_ATTEMPTS,
  LOCK_DURATION_MS,
  getActiveLockInfo,
  computeNextAttemptState,
} = require('../src/utils/loginRateLimit');

test('locks admin login for 5 minutes on the 4th failed attempt', () => {
  const now = new Date('2026-12-02T12:00:00.000Z').getTime();

  const a1 = computeNextAttemptState(null, now);
  assert.equal(a1.locked, false);
  assert.equal(a1.failedAttempts, 1);
  assert.equal(a1.remainingAttempts, 3);

  const a2 = computeNextAttemptState(
    { failed_attempts: a1.failedAttempts, locked_until: a1.lockedUntilDate },
    now + 1000
  );
  assert.equal(a2.locked, false);
  assert.equal(a2.remainingAttempts, 2);

  const a3 = computeNextAttemptState(
    { failed_attempts: a2.failedAttempts, locked_until: a2.lockedUntilDate },
    now + 2000
  );
  assert.equal(a3.locked, false);
  assert.equal(a3.remainingAttempts, 1);

  const a4 = computeNextAttemptState(
    { failed_attempts: a3.failedAttempts, locked_until: a3.lockedUntilDate },
    now + 3000
  );
  assert.equal(a4.locked, true);
  assert.equal(a4.failedAttempts, MAX_FAILED_ATTEMPTS);
  assert.equal(a4.remainingAttempts, 0);
  assert.equal(a4.retryAfterSeconds, LOCK_DURATION_MS / 1000);

  // While locked, getActiveLockInfo reports remaining lock time
  const active = getActiveLockInfo(
    { failed_attempts: a4.failedAttempts, locked_until: a4.lockedUntilDate },
    now + 63000
  );
  assert.equal(active.isLocked, true);
  assert.equal(active.retryAfterSeconds, 240);

  // After 5 minutes expire, next failure restarts cleanly from attempt 1
  const expiredNow = now + 3000 + LOCK_DURATION_MS + 1000;
  const expiredCheck = getActiveLockInfo(
    { failed_attempts: a4.failedAttempts, locked_until: a4.lockedUntilDate },
    expiredNow
  );
  assert.equal(expiredCheck.isLocked, false);

  const afterExpiry = computeNextAttemptState(
    { failed_attempts: a4.failedAttempts, locked_until: a4.lockedUntilDate },
    expiredNow
  );
  assert.equal(afterExpiry.locked, false);
  assert.equal(afterExpiry.failedAttempts, 1);
  assert.equal(afterExpiry.remainingAttempts, 3);
});
