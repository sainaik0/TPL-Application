const { query } = require('../config/database');

const BASE_MATCH_SELECT = `
  SELECT m.*,
         tr.name AS tournament_name, tr.format AS tournament_format,
         ta.name AS team_a_name, ta.short_code AS team_a_code, ta.logo_url AS team_a_logo, ta.badge_color AS team_a_color,
         tb.name AS team_b_name, tb.short_code AS team_b_code, tb.logo_url AS team_b_logo, tb.badge_color AS team_b_color,
         tw.name AS toss_winner_name, tw.short_code AS toss_winner_code,
         win.name AS winner_team_name, win.short_code AS winner_team_code
  FROM matches m
  INNER JOIN tournaments tr ON tr.id = m.tournament_id
  INNER JOIN teams ta ON ta.id = m.team_a_id
  INNER JOIN teams tb ON tb.id = m.team_b_id
  LEFT JOIN teams tw ON tw.id = m.toss_winner_id
  LEFT JOIN teams win ON win.id = m.winner_team_id
`;

const Match = {
  async findAll({ tournamentId = null, status = null } = {}) {
    const clauses = [];
    const params = [];
    if (tournamentId) {
      clauses.push('m.tournament_id = ?');
      params.push(tournamentId);
    }
    if (status) {
      clauses.push('m.status = ?');
      params.push(status);
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    return query(
      `${BASE_MATCH_SELECT}
       ${where}
       ORDER BY FIELD(m.status, 'Live', 'Upcoming', 'Completed', 'No Result'), m.match_date ASC, m.match_number ASC`,
      params
    );
  },

  async findById(id) {
    const rows = await query(`${BASE_MATCH_SELECT} WHERE m.id = ? LIMIT 1`, [id]);
    return rows[0] || null;
  },

  async getNextMatchNumber(tournamentId) {
    const rows = await query(
      'SELECT COALESCE(MAX(match_number), 0) + 1 AS next_num FROM matches WHERE tournament_id = ?',
      [tournamentId]
    );
    return rows[0]?.next_num || 1;
  },

  async create({ tournamentId, matchNumber, teamAId, teamBId, matchDate, matchTime, venue, overs, status = 'Upcoming' }) {
    const num = matchNumber || (await this.getNextMatchNumber(tournamentId));
    const result = await query(
      `INSERT INTO matches (tournament_id, match_number, team_a_id, team_b_id, match_date, match_time, venue, overs, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tournamentId, num, teamAId, teamBId, matchDate, matchTime, venue, overs, status]
    );
    return this.findById(result.insertId);
  },

  async update(id, { tournamentId, matchNumber, teamAId, teamBId, matchDate, matchTime, venue, overs, status }) {
    const current = await this.findById(id);
    if (!current) return null;
    await query(
      `UPDATE matches
       SET tournament_id = ?, match_number = ?, team_a_id = ?, team_b_id = ?, match_date = ?, match_time = ?, venue = ?, overs = ?, status = ?
       WHERE id = ?`,
      [
        tournamentId ?? current.tournament_id,
        matchNumber ?? current.match_number,
        teamAId ?? current.team_a_id,
        teamBId ?? current.team_b_id,
        matchDate ?? current.match_date,
        matchTime ?? current.match_time,
        venue ?? current.venue,
        overs ?? current.overs,
        status ?? current.status,
        id,
      ]
    );
    return this.findById(id);
  },

  async updateToss(id, { tossWinnerId, tossDecision }) {
    await query(
      'UPDATE matches SET toss_winner_id = ?, toss_decision = ? WHERE id = ?',
      [tossWinnerId, tossDecision, id]
    );
    return this.findById(id);
  },

  async getPlayingXI(matchId) {
    return query(
      `SELECT px.id, px.match_id, px.team_id, px.player_id, px.batting_order,
              p.name, p.jersey_number, p.role, p.photo_url, p.badge_color
       FROM playing_xi px
       INNER JOIN players p ON p.id = px.player_id
       WHERE px.match_id = ?
       ORDER BY px.team_id ASC, px.batting_order ASC, p.id ASC`,
      [matchId]
    );
  },

  async setPlayingXI(matchId, entries) {
    await query('DELETE FROM playing_xi WHERE match_id = ?', [matchId]);
    for (let i = 0; i < entries.length; i += 1) {
      const { teamId, playerId, battingOrder } = entries[i];
      await query(
        'INSERT INTO playing_xi (match_id, team_id, player_id, batting_order) VALUES (?, ?, ?, ?)',
        [matchId, teamId, playerId, battingOrder ?? i + 1]
      );
    }
    return this.getPlayingXI(matchId);
  },

  async remove(id) {
    const result = await query('DELETE FROM matches WHERE id = ?', [id]);
    return result.affectedRows > 0;
  },
};

module.exports = Match;
