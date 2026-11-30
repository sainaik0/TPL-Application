const { query } = require('../config/database');

const Ball = {
  async findByInningsId(inningsId) {
    return query(
      `SELECT b.*,
              bat.name AS batsman_name,
              ns.name AS non_striker_name,
              bowl.name AS bowler_name,
              dis.name AS dismissed_player_name,
              fld.name AS fielder_name
       FROM balls b
       INNER JOIN players bat ON bat.id = b.batsman_id
       INNER JOIN players ns ON ns.id = b.non_striker_id
       INNER JOIN players bowl ON bowl.id = b.bowler_id
       LEFT JOIN players dis ON dis.id = b.dismissed_player_id
       LEFT JOIN players fld ON fld.id = b.fielder_id
       WHERE b.innings_id = ?
       ORDER BY b.ball_sequence ASC`,
      [inningsId]
    );
  },

  async findByMatchId(matchId) {
    return query(
      `SELECT b.*,
              i.innings_number,
              bat.name AS batsman_name,
              ns.name AS non_striker_name,
              bowl.name AS bowler_name,
              dis.name AS dismissed_player_name,
              fld.name AS fielder_name
       FROM balls b
       INNER JOIN innings i ON i.id = b.innings_id
       INNER JOIN players bat ON bat.id = b.batsman_id
       INNER JOIN players ns ON ns.id = b.non_striker_id
       INNER JOIN players bowl ON bowl.id = b.bowler_id
       LEFT JOIN players dis ON dis.id = b.dismissed_player_id
       LEFT JOIN players fld ON fld.id = b.fielder_id
       WHERE b.match_id = ?
       ORDER BY i.innings_number ASC, b.ball_sequence ASC`,
      [matchId]
    );
  },
};

module.exports = Ball;
