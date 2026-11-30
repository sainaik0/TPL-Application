const { query, withTransaction } = require('../config/database');
const Team = require('../models/Team');
const Match = require('../models/Match');
const { computeTeamStandings } = require('../utils/nrrCalculator');

async function recalculatePointsTable(tournamentId) {
  const [teams, matches, inningsRows] = await Promise.all([
    Team.findAll({ tournamentId }),
    Match.findAll({ tournamentId }),
    query(
      `SELECT i.*
       FROM innings i
       INNER JOIN matches m ON m.id = i.match_id
       WHERE m.tournament_id = ?`,
      [tournamentId]
    ),
  ]);

  const standings = computeTeamStandings(teams, matches, inningsRows);

  await withTransaction(async (conn) => {
    await conn.execute('DELETE FROM points_table WHERE tournament_id = ?', [tournamentId]);
    for (const row of standings) {
      await conn.execute(
        `INSERT INTO points_table (
          tournament_id, team_id, played, won, lost, no_result, tied, points,
          runs_scored, balls_faced, runs_conceded, balls_bowled, nrr
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tournamentId,
          row.team_id,
          row.played,
          row.won,
          row.lost,
          row.no_result,
          row.tied,
          row.points,
          row.runs_scored,
          row.balls_faced,
          row.runs_conceded,
          row.balls_bowled,
          row.nrr,
        ]
      );
    }
  });

  return getPointsTable(tournamentId);
}

async function getPointsTable(tournamentId) {
  if (!tournamentId) return [];

  const rows = await query(
    `SELECT pt.*, t.name AS team_name, t.short_code, t.logo_url, t.badge_color
     FROM points_table pt
     INNER JOIN teams t ON t.id = pt.team_id
     WHERE pt.tournament_id = ?
     ORDER BY pt.points DESC, pt.nrr DESC, pt.won DESC, t.name ASC`,
    [tournamentId]
  );

  // If teams exist in the tournament without points_table entries yet, initialize cleanly
  const teams = await Team.findAll({ tournamentId });
  if (rows.length !== teams.length) {
    return recalculatePointsTable(tournamentId);
  }

  return rows;
}

module.exports = {
  recalculatePointsTable,
  getPointsTable,
};
