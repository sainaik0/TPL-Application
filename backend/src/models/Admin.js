const { query } = require('../config/database');

const Admin = {
  async count() {
    const rows = await query('SELECT COUNT(*) AS total FROM admins');
    return rows[0]?.total || 0;
  },

  async findByUsername(username) {
    const rows = await query(
      'SELECT id, username, password_hash, full_name, role, created_at FROM admins WHERE username = ? LIMIT 1',
      [username]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const rows = await query(
      'SELECT id, username, full_name, role, created_at FROM admins WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] || null;
  },

  async findWithPasswordById(id) {
    const rows = await query(
      'SELECT id, username, password_hash, full_name, role, created_at FROM admins WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] || null;
  },

  async create({ username, passwordHash, fullName, role = 'Administrator' }) {
    const result = await query(
      'INSERT INTO admins (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
      [username, passwordHash, fullName, role]
    );
    return this.findById(result.insertId);
  },

  async updatePassword(id, passwordHash) {
    await query('UPDATE admins SET password_hash = ? WHERE id = ?', [passwordHash, id]);
    return this.findById(id);
  },
};

module.exports = Admin;
