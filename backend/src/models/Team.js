const { query } = require('../config/database');

const TEAM_PALETTE = [
  '#1E4E8C',
  '#B82828',
  '#8C6214',
  '#5A2D8C',
  '#137864',
  '#3A4454',
  '#0E3B25',
  '#A64B2A',
];

function buildShortCode(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return String(name || 'TM').slice(0, 2).toUpperCase();
}

const Team = {
  async findAll({ tournamentId = null } = {}) {
    const params = [];
    let where = '';
    if (tournamentId) {
      where = 'WHERE t.tournament_id = ?';
      params.push(tournamentId);
    }
    return query(
      `SELECT t.id, t.tournament_id, tr.name AS tournament_name, t.name, t.short_code,
              t.captain_name, t.logo_url, t.badge_color, t.created_at,
              COUNT(p.id) AS player_count
       FROM teams t
       LEFT JOIN tournaments tr ON tr.id = t.tournament_id
       LEFT JOIN players p ON p.team_id = t.id
       ${where}
       GROUP BY t.id
       ORDER BY t.id ASC`,
      params
    );
  },

  async findById(id) {
    const rows = await query(
      `SELECT t.id, t.tournament_id, tr.name AS tournament_name, t.name, t.short_code,
              t.captain_name, t.logo_url, t.badge_color, t.created_at,
              COUNT(p.id) AS player_count
       FROM teams t
       LEFT JOIN tournaments tr ON tr.id = t.tournament_id
       LEFT JOIN players p ON p.team_id = t.id
       WHERE t.id = ?
       GROUP BY t.id
       LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  async create({ tournamentId, name, shortCode, captainName, logoUrl = null, badgeColor = null }) {
    const existing = await this.findAll({ tournamentId });
    const chosenColor = badgeColor || TEAM_PALETTE[existing.length % TEAM_PALETTE.length];
    const code = (shortCode || buildShortCode(name)).slice(0, 8).toUpperCase();
    const result = await query(
      `INSERT INTO teams (tournament_id, name, short_code, captain_name, logo_url, badge_color)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [tournamentId, name, code, captainName, logoUrl, chosenColor]
    );
    return this.findById(result.insertId);
  },

  async update(id, { tournamentId, name, shortCode, captainName, logoUrl, badgeColor }) {
    const current = await this.findById(id);
    if (!current) return null;
    const code = (shortCode || buildShortCode(name)).slice(0, 8).toUpperCase();
    await query(
      `UPDATE teams
       SET tournament_id = ?, name = ?, short_code = ?, captain_name = ?, logo_url = ?, badge_color = ?
       WHERE id = ?`,
      [
        tournamentId ?? current.tournament_id,
        name ?? current.name,
        code,
        captainName ?? current.captain_name,
        logoUrl !== undefined ? logoUrl : current.logo_url,
        badgeColor || current.badge_color,
        id,
      ]
    );
    return this.findById(id);
  },

  async remove(id) {
    const result = await query('DELETE FROM teams WHERE id = ?', [id]);
    return result.affectedRows > 0;
  },
};

module.exports = Team;
