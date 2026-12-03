const MAX_FAILED_ATTEMPTS = 4;
const LOCK_DURATION_MS = 5 * 60 * 1000;

function formatRemainingDuration(seconds) {
  const safe = Math.max(1, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${secs}s`;
}

function getActiveLockInfo(record, nowMs = Date.now()) {
  if (!record || !record.locked_until) {
    return { isLocked: false, retryAfterSeconds: 0, lockedUntil: null };
  }
  const lockedMs =
    record.locked_until instanceof Date
      ? record.locked_until.getTime()
      : new Date(record.locked_until).getTime();

  if (Number.isNaN(lockedMs) || lockedMs <= nowMs) {
    return { isLocked: false, retryAfterSeconds: 0, lockedUntil: null };
  }

  const retryAfterSeconds = Math.max(1, Math.ceil((lockedMs - nowMs) / 1000));
  return {
    isLocked: true,
    retryAfterSeconds,
    lockedUntil: new Date(lockedMs).toISOString(),
  };
}

function computeNextAttemptState(existingRecord, nowMs = Date.now()) {
  const existingLock = getActiveLockInfo(existingRecord, nowMs);
  if (existingLock.isLocked) {
    return {
      failedAttempts: MAX_FAILED_ATTEMPTS,
      lockedUntilDate: new Date(existingLock.lockedUntil),
      locked: true,
      remainingAttempts: 0,
      retryAfterSeconds: existingLock.retryAfterSeconds,
      lockedUntil: existingLock.lockedUntil,
    };
  }

  // If a previous lock expired, restart count from 0
  const hadExpiredLock = Boolean(existingRecord?.locked_until);
  const previousCount = hadExpiredLock ? 0 : Number(existingRecord?.failed_attempts || 0);
  const nextCount = previousCount + 1;

  if (nextCount >= MAX_FAILED_ATTEMPTS) {
    const lockedUntilDate = new Date(nowMs + LOCK_DURATION_MS);
    return {
      failedAttempts: nextCount,
      lockedUntilDate,
      locked: true,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil(LOCK_DURATION_MS / 1000),
      lockedUntil: lockedUntilDate.toISOString(),
    };
  }

  return {
    failedAttempts: nextCount,
    lockedUntilDate: null,
    locked: false,
    remainingAttempts: MAX_FAILED_ATTEMPTS - nextCount,
    retryAfterSeconds: 0,
    lockedUntil: null,
  };
}

module.exports = {
  MAX_FAILED_ATTEMPTS,
  LOCK_DURATION_MS,
  formatRemainingDuration,
  getActiveLockInfo,
  computeNextAttemptState,
};
