const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

async function protectAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required. Please sign in.' });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: 'Invalid authentication token.' });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'tpl_premier_league_super_secret_key'
    );

    const admin = await Admin.findById(decoded.id);
    if (!admin) {
      return res.status(401).json({ message: 'Admin account no longer exists.' });
    }

    req.admin = admin;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired. Please sign in again.' });
    }
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
}

module.exports = {
  protectAdmin,
};
