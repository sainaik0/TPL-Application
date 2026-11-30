/**
 * Cricket formatting, run rate, and Net Run Rate (NRR) utilities.
 */

function ballsToOvers(legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  const completedOvers = Math.floor(safeBalls / 6);
  const remainderBalls = safeBalls % 6;
  return `${completedOvers}.${remainderBalls}`;
}

function ballsToExactOversDecimal(legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  return safeBalls / 6;
}

/**
 * In cricket NRR calculations, if a team is bowled all out before completing
 * their allotted overs, they are treated as having faced the full quota of overs.
 */
function effectiveBallsForNRR(legalBalls, allottedOvers, isAllOut) {
  const maxBalls = Math.max(1, Number(allottedOvers) || 20) * 6;
  if (isAllOut) return maxBalls;
  return Math.min(Math.max(0, Number(legalBalls) || 0), maxBalls);
}

function calculateRunRate(runs, legalBalls) {
  const safeBalls = Number(legalBalls) || 0;
  if (safeBalls <= 0) return '0.00';
  const overs = safeBalls / 6;
  return ((Number(runs) || 0) / overs).toFixed(2);
}

function calculateRequiredRunRate(runsRemaining, ballsRemaining) {
  if (runsRemaining <= 0) return '0.00';
  if (ballsRemaining <= 0) return '0.00';
  const oversRemaining = ballsRemaining / 6;
  return (runsRemaining / oversRemaining).toFixed(2);
}

function calculateNRR(runsScored, ballsFaced, runsConceded, ballsBowled) {
  const oversFaced = ballsFaced > 0 ? ballsFaced / 6 : 0;
  const oversBowled = ballsBowled > 0 ? ballsBowled / 6 : 0;
  const forRate = oversFaced > 0 ? runsScored / oversFaced : 0;
  const againstRate = oversBowled > 0 ? runsConceded / oversBowled : 0;
  return Number((forRate - againstRate).toFixed(3));
}

function formatNRR(nrrValue) {
  const num = Number(nrrValue) || 0;
  const fixed = num.toFixed(3);
  return num > 0 ? `+${fixed}` : fixed;
}

/**
 * Computes standings from team list, completed/no-result matches, and innings rows.
 */
function computeTeamStandings(teams, matches, inningsRows) {
  const map = new Map();
  for (const team of teams) {
    map.set(team.id, {
      team_id: team.id,
      team_name: team.name,
      short_code: team.short_code,
      logo_url: team.logo_url,
      badge_color: team.badge_color,
      played: 0,
      won: 0,
      lost: 0,
      no_result: 0,
      tied: 0,
      points: 0,
      runs_scored: 0,
      balls_faced: 0,
      runs_conceded: 0,
      balls_bowled: 0,
      nrr: 0,
    });
  }

  const inningsByMatch = new Map();
  for (const inn of inningsRows) {
    if (!inningsByMatch.has(inn.match_id)) {
      inningsByMatch.set(inn.match_id, []);
    }
    inningsByMatch.get(inn.match_id).push(inn);
  }

  for (const match of matches) {
    if (match.status !== 'Completed' && match.status !== 'No Result') {
      continue;
    }

    const rowA = map.get(match.team_a_id);
    const rowB = map.get(match.team_b_id);
    if (!rowA || !rowB) continue;

    if (match.status === 'No Result' || match.result_type === 'no_result') {
      rowA.played += 1;
      rowB.played += 1;
      rowA.no_result += 1;
      rowB.no_result += 1;
      rowA.points += 1;
      rowB.points += 1;
      continue;
    }

    rowA.played += 1;
    rowB.played += 1;

    if (match.result_type === 'tie') {
      rowA.tied += 1;
      rowB.tied += 1;
      rowA.points += 1;
      rowB.points += 1;
    } else if (match.winner_team_id === match.team_a_id) {
      rowA.won += 1;
      rowA.points += 2;
      rowB.lost += 1;
    } else if (match.winner_team_id === match.team_b_id) {
      rowB.won += 1;
      rowB.points += 2;
      rowA.lost += 1;
    }

    const matchInnings = inningsByMatch.get(match.id) || [];
    for (const inn of matchInnings) {
      const batRow = map.get(inn.batting_team_id);
      const bowlRow = map.get(inn.bowling_team_id);
      if (!batRow || !bowlRow) continue;

      const effBalls = effectiveBallsForNRR(
        inn.legal_balls,
        match.overs,
        Boolean(inn.all_out)
      );
      batRow.runs_scored += Number(inn.total_runs) || 0;
      batRow.balls_faced += effBalls;
      bowlRow.runs_conceded += Number(inn.total_runs) || 0;
      bowlRow.balls_bowled += effBalls;
    }
  }

  const standings = Array.from(map.values()).map((row) => ({
    ...row,
    nrr: calculateNRR(
      row.runs_scored,
      row.balls_faced,
      row.runs_conceded,
      row.balls_bowled
    ),
  }));

  standings.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.nrr !== a.nrr) return b.nrr - a.nrr;
    if (b.won !== a.won) return b.won - a.won;
    return a.team_name.localeCompare(b.team_name);
  });

  return standings;
}

module.exports = {
  ballsToOvers,
  ballsToExactOversDecimal,
  effectiveBallsForNRR,
  calculateRunRate,
  calculateRequiredRunRate,
  calculateNRR,
  formatNRR,
  computeTeamStandings,
};
