const { query } = require('../config/database');

const Tournament = {
  async findAll() {
    return query(
      `SELECT id, name, format, overs_per_innings, start_date, end_date, status, created_at
       FROM tournaments
       ORDER BY FIELD(status, 'Ongoing', 'Draft', 'Completed'), start_date DESC, id DESC`
    );
  },

  async findById(id) {
    const rows = await query(
      'SELECT id, name, format, overs_per_innings, start_date, end_date, status, created_at FROM tournaments WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] || null;
  },

  async findActive() {
    const ongoing = await query(
      `SELECT id, name, format, overs_per_innings, start_date, end_date, status
       FROM tournaments
       WHERE status = 'Ongoing'
       ORDER BY id DESC
       LIMIT 1`
    );
    if (ongoing[0]) return ongoing[0];

    const latest = await query(
      `SELECT id, name, format, overs_per_innings, start_date, end_date, status
       FROM tournaments
       ORDER BY start_date DESC, id DESC
       LIMIT 1`
    );
    return latest[0] || null;
  },

  async create({ name, format, oversPerInnings, startDate, endDate, status = 'Draft' }) {
    const result = await query(
      `INSERT INTO tournaments (name, format, overs_per_innings, start_date, end_date, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, format, oversPerInnings, startDate, endDate, status]
    );
    return this.findById(result.insertId);
  },

  async update(id, { name, format, oversPerInnings, startDate, endDate, status }) {
    await query(
      `UPDATE tournaments
       SET name = ?, format = ?, overs_per_innings = ?, start_date = ?, end_date = ?, status = ?
       WHERE id = ?`,
      [name, format, oversPerInnings, startDate, endDate, status, id]
    );
    return this.findById(id);
  },

  async remove(id) {
    const result = await query('DELETE FROM tournaments WHERE id = ?', [id]);
    return result.affectedRows > 0;
  },
};

module.exports = Tournament;
