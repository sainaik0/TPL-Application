const { query } = require('../config/database');

const Player = {
  async findAll({ tournamentId = null, teamId = null, role = null, search = null } = {}) {
    const clauses = [];
    const params = [];

    if (tournamentId) {
      clauses.push('t.tournament_id = ?');
      params.push(tournamentId);
    }
    if (teamId) {
      clauses.push('p.team_id = ?');
      params.push(teamId);
    }
    if (role) {
      clauses.push('p.role = ?');
      params.push(role);
    }
    if (search) {
      clauses.push('(p.name LIKE ? OR t.name LIKE ? OR CAST(p.jersey_number AS CHAR) LIKE ?)');
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return query(
      `SELECT p.id, p.team_id, t.name AS team_name, t.short_code AS team_short_code,
              t.tournament_id, t.badge_color AS team_color,
              p.name, p.jersey_number, p.role, p.photo_url, p.badge_color, p.created_at
       FROM players p
       INNER JOIN teams t ON t.id = p.team_id
       ${where}
       ORDER BY t.id ASC, p.jersey_number ASC, p.id ASC`,
      params
    );
  },

  async findById(id) {
    const rows = await query(
      `SELECT p.id, p.team_id, t.name AS team_name, t.short_code AS team_short_code,
              t.tournament_id, t.badge_color AS team_color,
              p.name, p.jersey_number, p.role, p.photo_url, p.badge_color, p.created_at
       FROM players p
       INNER JOIN teams t ON t.id = p.team_id
       WHERE p.id = ?
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  async create({ teamId, name, jerseyNumber, role, photoUrl = null, badgeColor = null }) {
    const teamRows = await query('SELECT badge_color FROM teams WHERE id = ? LIMIT 1', [teamId]);
    const color = badgeColor || teamRows[0]?.badge_color || '#1E4E8C';
    const result = await query(
      `INSERT INTO players (team_id, name, jersey_number, role, photo_url, badge_color)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [teamId, name, jerseyNumber, role, photoUrl, color]
    );
    return this.findById(result.insertId);
  },

  async update(id, { teamId, name, jerseyNumber, role, photoUrl, badgeColor }) {
    const current = await this.findById(id);
    if (!current) return null;
    await query(
      `UPDATE players
       SET team_id = ?, name = ?, jersey_number = ?, role = ?, photo_url = ?, badge_color = ?
       WHERE id = ?`,
      [
        teamId ?? current.team_id,
        name ?? current.name,
        jerseyNumber ?? current.jersey_number,
        role ?? current.role,
        photoUrl !== undefined ? photoUrl : current.photo_url,
        badgeColor || current.badge_color,
        id,
      ]
    );
    return this.findById(id);
  },

  async remove(id) {
    const result = await query('DELETE FROM players WHERE id = ?', [id]);
    return result.affectedRows > 0;
  },
};

module.exports = Player;
