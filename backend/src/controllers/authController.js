const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const LoginAttempt = require('../models/LoginAttempt');
const { formatRemainingDuration } = require('../utils/loginRateLimit');

function signToken(admin, keepSignedIn = false) {
  const secret = process.env.JWT_SECRET || 'tpl_premier_league_super_secret_key';
  const expiresIn = keepSignedIn
    ? process.env.JWT_REMEMBER_EXPIRES_IN || '30d'
    : process.env.JWT_EXPIRES_IN || '12h';
  return jwt.sign(
    { id: admin.id, username: admin.username, role: admin.role },
    secret,
    { expiresIn }
  );
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function buildLoginAttemptKeys(req, username) {
  const ip = getClientIp(req);
  const cleanUser = String(username || '').trim().toLowerCase();
  const keys = [`ip:${ip}`];
  if (cleanUser) {
    keys.push(`user:${cleanUser}`);
  }
  return keys;
}

async function setupStatus(_req, res, next) {
  try {
    const count = await Admin.count();
    res.json({ needsSetup: count === 0 });
  } catch (err) {
    next(err);
  }
}

async function loginStatus(req, res, next) {
  try {
    const keys = buildLoginAttemptKeys(req, req.query.username);
    const lockInfo = await LoginAttempt.checkLock(keys);
    res.json({
      locked: lockInfo.isLocked,
      retryAfterSeconds: lockInfo.retryAfterSeconds,
      lockedUntil: lockInfo.lockedUntil,
    });
  } catch (err) {
    next(err);
  }
}

async function registerInitialAdmin(req, res, next) {
  try {
    const count = await Admin.count();
    if (count > 0) {
      return res.status(403).json({
        message: 'Initial admin setup is already completed. Please sign in.',
      });
    }

    const { username, password, fullName } = req.body;
    if (!username || !password || !fullName) {
      return res.status(400).json({
        message: 'Username, full name, and password are required.',
      });
    }
    if (String(password).length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters.',
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const admin = await Admin.create({
      username: String(username).trim(),
      passwordHash,
      fullName: String(fullName).trim(),
      role: 'Administrator',
    });

    const token = signToken(admin, true);
    res.status(201).json({ token, admin });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { username, password, keepSignedIn } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required.' });
    }

    const attemptKeys = buildLoginAttemptKeys(req, username);
    const existingLock = await LoginAttempt.checkLock(attemptKeys);
    if (existingLock.isLocked) {
      res.set('Retry-After', String(existingLock.retryAfterSeconds));
      return res.status(429).json({
        message: `Too many wrong password attempts. Login is locked for ${formatRemainingDuration(
          existingLock.retryAfterSeconds
        )}.`,
        locked: true,
        retryAfterSeconds: existingLock.retryAfterSeconds,
        lockedUntil: existingLock.lockedUntil,
        remainingAttempts: 0,
      });
    }

    const admin = await Admin.findByUsername(String(username).trim());
    const isMatch = admin
      ? await bcrypt.compare(String(password), admin.password_hash)
      : false;

    if (!admin || !isMatch) {
      const failure = await LoginAttempt.recordFailure(attemptKeys);
      if (failure.locked) {
        res.set('Retry-After', String(failure.retryAfterSeconds));
        return res.status(429).json({
          message:
            'Too many wrong password attempts (4/4). Admin login is locked for 5 minutes.',
          locked: true,
          retryAfterSeconds: failure.retryAfterSeconds,
          lockedUntil: failure.lockedUntil,
          remainingAttempts: 0,
        });
      }

      return res.status(401).json({
        message: `Invalid username or password. ${failure.remainingAttempts} ${
          failure.remainingAttempts === 1 ? 'attempt' : 'attempts'
        } remaining before 5-minute lock.`,
        locked: false,
        remainingAttempts: failure.remainingAttempts,
      });
    }

    await LoginAttempt.clear(attemptKeys);

    const token = signToken(admin, Boolean(keepSignedIn));
    const { password_hash: _removed, ...safeAdmin } = admin;

    res.json({ token, admin: safeAdmin });
  } catch (err) {
    next(err);
  }
}

async function me(req, res) {
  res.json({ admin: req.admin });
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const cpKeys = [`cp_user:${req.admin.id}`];
    const existingLock = await LoginAttempt.checkLock(cpKeys);
    if (existingLock.isLocked) {
      res.set('Retry-After', String(existingLock.retryAfterSeconds));
      return res.status(429).json({
        message: `Too many wrong password attempts. Try again in ${formatRemainingDuration(
          existingLock.retryAfterSeconds
        )}.`,
        locked: true,
        retryAfterSeconds: existingLock.retryAfterSeconds,
        lockedUntil: existingLock.lockedUntil,
      });
    }

    const adminWithPass = await Admin.findWithPasswordById(req.admin.id);
    const matches = await bcrypt.compare(String(currentPassword), adminWithPass.password_hash);
    if (!matches) {
      const failure = await LoginAttempt.recordFailure(cpKeys);
      if (failure.locked) {
        res.set('Retry-After', String(failure.retryAfterSeconds));
        return res.status(429).json({
          message: 'Too many incorrect password attempts. Locked for 5 minutes.',
          locked: true,
          retryAfterSeconds: failure.retryAfterSeconds,
          lockedUntil: failure.lockedUntil,
        });
      }
      return res.status(400).json({
        message: `Current password is incorrect. ${failure.remainingAttempts} ${
          failure.remainingAttempts === 1 ? 'attempt' : 'attempts'
        } remaining.`,
      });
    }

    await LoginAttempt.clear(cpKeys);
    const hash = await bcrypt.hash(String(newPassword), 10);
    await Admin.updatePassword(req.admin.id, hash);
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  setupStatus,
  loginStatus,
  registerInitialAdmin,
  login,
  me,
  changePassword,
};
