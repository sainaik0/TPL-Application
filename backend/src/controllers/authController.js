const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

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

async function setupStatus(_req, res, next) {
  try {
    const count = await Admin.count();
    res.json({ needsSetup: count === 0 });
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

    const admin = await Admin.findByUsername(String(username).trim());
    if (!admin) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const isMatch = await bcrypt.compare(String(password), admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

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

    const adminWithPass = await Admin.findWithPasswordById(req.admin.id);
    const matches = await bcrypt.compare(String(currentPassword), adminWithPass.password_hash);
    if (!matches) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    const hash = await bcrypt.hash(String(newPassword), 10);
    await Admin.updatePassword(req.admin.id, hash);
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  setupStatus,
  registerInitialAdmin,
  login,
  me,
  changePassword,
};
