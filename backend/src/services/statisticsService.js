const { query } = require('../config/database');
const { ballsToOvers } = require('../utils/nrrCalculator');

async function getTournamentStatistics(tournamentId) {
  if (!tournamentId) {
    return {
      batting: [],
      bowling: [],
      summary: {
        total_runs: 0,
        total_wickets: 0,
        total_fours: 0,
        total_sixes: 0,
        highest_score: null,
        best_bowling: null,
      },
    };
  }

  const players = await query(
    `SELECT p.id, p.name, p.jersey_number, p.role, p.photo_url, p.badge_color,
            t.id AS team_id, t.name AS team_name, t.short_code AS team_short_code
     FROM players p
     INNER JOIN teams t ON t.id = p.team_id
     WHERE t.tournament_id = ?
     ORDER BY p.name ASC`,
    [tournamentId]
  );

  const balls = await query(
    `SELECT b.*, i.innings_number, m.id AS match_ref_id
     FROM balls b
     INNER JOIN innings i ON i.id = b.innings_id
     INNER JOIN matches m ON m.id = b.match_id
     WHERE m.tournament_id = ?
     ORDER BY b.match_id ASC, i.innings_number ASC, b.ball_sequence ASC`,
    [tournamentId]
  );

  const batMap = new Map();
  const bowlMap = new Map();

  for (const p of players) {
    batMap.set(p.id, {
      player_id: p.id,
      name: p.name,
      jersey_number: p.jersey_number,
      role: p.role,
      photo_url: p.photo_url,
      badge_color: p.badge_color,
      team_id: p.team_id,
      team_name: p.team_name,
      team_short_code: p.team_short_code,
      innings_set: new Set(),
      not_outs: 0,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      high_score: 0,
      fifties: 0,
      hundreds: 0,
      innings_runs: new Map(),
      dismissed_innings: new Set(),
    });

    bowlMap.set(p.id, {
      player_id: p.id,
      name: p.name,
      jersey_number: p.jersey_number,
      role: p.role,
      photo_url: p.photo_url,
      badge_color: p.badge_color,
      team_id: p.team_id,
      team_name: p.team_name,
      team_short_code: p.team_short_code,
      innings_set: new Set(),
      legal_balls: 0,
      runs_conceded: 0,
      wickets: 0,
      wides: 0,
      no_balls: 0,
      innings_figures: new Map(),
    });
  }

  let totalRuns = 0;
  let totalWickets = 0;
  let totalFours = 0;
  let totalSixes = 0;

  for (const b of balls) {
    const batRuns = Number(b.runs_off_bat) || 0;
    const extras = Number(b.extras) || 0;
    totalRuns += batRuns + extras;
    if (b.is_four) totalFours += 1;
    if (b.is_six) totalSixes += 1;
    if (b.is_wicket) totalWickets += 1;

    const bat = batMap.get(b.batsman_id);
    if (bat) {
      bat.innings_set.add(b.innings_id);
      bat.runs += batRuns;
      if (b.extra_type !== 'wide') bat.balls += 1;
      if (b.is_four) bat.fours += 1;
      if (b.is_six) bat.sixes += 1;
      bat.innings_runs.set(
        b.innings_id,
        (bat.innings_runs.get(b.innings_id) || 0) + batRuns
      );
    }

    const ns = batMap.get(b.non_striker_id);
    if (ns) {
      ns.innings_set.add(b.innings_id);
    }

    if (b.is_wicket && b.dismissed_player_id) {
      const dis = batMap.get(b.dismissed_player_id);
      if (dis) {
        dis.innings_set.add(b.innings_id);
        dis.dismissed_innings.add(b.innings_id);
      }
    }

    const bowl = bowlMap.get(b.bowler_id);
    if (bowl) {
      bowl.innings_set.add(b.innings_id);
      if (b.is_legal_delivery) bowl.legal_balls += 1;
      let bowlRuns = 0;
      if (b.extra_type === 'wide') {
        bowl.wides += 1;
        bowlRuns = extras;
      } else if (b.extra_type === 'no_ball') {
        bowl.no_balls += 1;
        bowlRuns = batRuns + 1;
      } else if (b.extra_type === 'none') {
        bowlRuns = batRuns;
      }
      bowl.runs_conceded += bowlRuns;

      const wicketForBowler = b.is_wicket && b.wicket_type !== 'run_out' ? 1 : 0;
      bowl.wickets += wicketForBowler;

      const prevFig = bowl.innings_figures.get(b.innings_id) || { wickets: 0, runs: 0 };
      bowl.innings_figures.set(b.innings_id, {
        wickets: prevFig.wickets + wicketForBowler,
        runs: prevFig.runs + bowlRuns,
      });
    }
  }

  const batting = Array.from(batMap.values())
    .map((b) => {
      const inningsCount = b.innings_set.size;
      const dismissals = b.dismissed_innings.size;
      const notOuts = Math.max(0, inningsCount - dismissals);
      let highScore = 0;
      let fifties = 0;
      let hundreds = 0;
      for (const score of b.innings_runs.values()) {
        if (score > highScore) highScore = score;
        if (score >= 100) hundreds += 1;
        else if (score >= 50) fifties += 1;
      }
      const average = dismissals > 0 ? (b.runs / dismissals).toFixed(2) : b.runs > 0 ? b.runs.toFixed(2) : '0.00';
      const strikeRate = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';

      return {
        player_id: b.player_id,
        name: b.name,
        jersey_number: b.jersey_number,
        role: b.role,
        photo_url: b.photo_url,
        badge_color: b.badge_color,
        team_id: b.team_id,
        team_name: b.team_name,
        team_short_code: b.team_short_code,
        innings: inningsCount,
        not_outs: notOuts,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        high_score: highScore,
        fifties,
        hundreds,
        average,
        strike_rate: strikeRate,
      };
    })
    .sort((a, b) => b.runs - a.runs || Number(b.strike_rate) - Number(a.strike_rate));

  const bowling = Array.from(bowlMap.values())
    .map((bw) => {
      const oversDecimal = bw.legal_balls / 6;
      const economy = oversDecimal > 0 ? (bw.runs_conceded / oversDecimal).toFixed(2) : '0.00';
      const average = bw.wickets > 0 ? (bw.runs_conceded / bw.wickets).toFixed(2) : '—';
      let best = { wickets: 0, runs: 0 };
      for (const fig of bw.innings_figures.values()) {
        if (
          fig.wickets > best.wickets ||
          (fig.wickets === best.wickets && fig.runs < best.runs)
        ) {
          best = fig;
        }
      }
      return {
        player_id: bw.player_id,
        name: bw.name,
        jersey_number: bw.jersey_number,
        role: bw.role,
        photo_url: bw.photo_url,
        badge_color: bw.badge_color,
        team_id: bw.team_id,
        team_name: bw.team_name,
        team_short_code: bw.team_short_code,
        innings: bw.innings_set.size,
        legal_balls: bw.legal_balls,
        overs: ballsToOvers(bw.legal_balls),
        runs_conceded: bw.runs_conceded,
        wickets: bw.wickets,
        wides: bw.wides,
        no_balls: bw.no_balls,
        economy,
        average,
        best_bowling: bw.innings_set.size > 0 ? `${best.wickets}/${best.runs}` : '0/0',
      };
    })
    .sort((a, b) => b.wickets - a.wickets || Number(a.economy) - Number(b.economy));

  const topBatter = batting.find((b) => b.runs > 0) || null;
  const topBowler = bowling.find((b) => b.wickets > 0) || null;

  return {
    batting,
    bowling,
    summary: {
      total_runs: totalRuns,
      total_wickets: totalWickets,
      total_fours: totalFours,
      total_sixes: totalSixes,
      top_scorer: topBatter,
      top_wicket_taker: topBowler,
    },
  };
}

module.exports = {
  getTournamentStatistics,
};
