const { query } = require('../config/database');

const Innings = {
  async findByMatchId(matchId) {
    return query(
      `SELECT i.*,
              bt.name AS batting_team_name, bt.short_code AS batting_team_code, bt.badge_color AS batting_team_color, bt.logo_url AS batting_team_logo,
              bw.name AS bowling_team_name, bw.short_code AS bowling_team_code, bw.badge_color AS bowling_team_color, bw.logo_url AS bowling_team_logo,
              ps.name AS striker_name,
              pns.name AS non_striker_name,
              pb.name AS current_bowler_name
       FROM innings i
       INNER JOIN teams bt ON bt.id = i.batting_team_id
       INNER JOIN teams bw ON bw.id = i.bowling_team_id
       LEFT JOIN players ps ON ps.id = i.striker_id
       LEFT JOIN players pns ON pns.id = i.non_striker_id
       LEFT JOIN players pb ON pb.id = i.current_bowler_id
       WHERE i.match_id = ?
       ORDER BY i.innings_number ASC`,
      [matchId]
    );
  },

  async findById(id) {
    const rows = await query('SELECT * FROM innings WHERE id = ? LIMIT 1', [id]);
    return rows[0] || null;
  },
};

module.exports = Innings;
