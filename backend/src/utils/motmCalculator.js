/**
 * Automatic performance-based Man of the Match calculator.
 * Evaluates batting, bowling, fielding, and winning-team impact from match data.
 */

function computeBattingImpact(b) {
  const runs = Number(b.runs) || 0;
  const balls = Number(b.balls) || 0;
  const fours = Number(b.fours) || 0;
  const sixes = Number(b.sixes) || 0;
  const sr = Number(b.strike_rate) || 0;

  let pts = runs + fours + sixes * 2;
  if (runs >= 100) pts += 50;
  else if (runs >= 50) pts += 25;
  else if (runs >= 30) pts += 10;

  if (balls >= 10) {
    if (sr >= 150) pts += 10;
    else if (sr >= 125) pts += 5;
    else if (sr < 80) pts -= 5;
  }

  return pts;
}

function computeBowlingImpact(bw) {
  const wickets = Number(bw.wickets) || 0;
  const maidens = Number(bw.maidens) || 0;
  const legalBalls = Number(bw.legal_balls) || 0;
  const econ = Number(bw.economy) || 0;

  let pts = wickets * 25 + maidens * 12;
  if (wickets >= 5) pts += 25;
  else if (wickets >= 3) pts += 10;

  if (legalBalls >= 12) {
    if (econ <= 5.0) pts += 12;
    else if (econ <= 6.5) pts += 6;
    else if (econ >= 10.0) pts -= 6;
  }

  return pts;
}

function formatMotmSummary(p) {
  const parts = [];
  if (p.runs > 0 || p.balls > 0) {
    parts.push(`${p.runs}${p.notOut ? '*' : ''} (${p.balls}b)`);
  }
  if (p.wickets > 0 || p.legalBalls >= 6) {
    parts.push(`${p.wickets}/${p.runsConceded}`);
  }
  if (!parts.length && p.fielding > 0) {
    parts.push(`${p.fielding} ${p.fielding === 1 ? 'dismissal' : 'dismissals'}`);
  }
  return parts.join(' · ');
}

function calculateManOfTheMatch({ inningsDetails = [], balls = [], winnerTeamId = null }) {
  const players = new Map();

  const ensurePlayer = (playerId, name, teamId) => {
    const id = Number(playerId);
    if (!id) return null;
    if (!players.has(id)) {
      players.set(id, {
        player_id: id,
        name: name || 'Player',
        team_id: teamId ? Number(teamId) : null,
        runs: 0,
        balls: 0,
        notOut: false,
        wickets: 0,
        runsConceded: 0,
        legalBalls: 0,
        fielding: 0,
        battingPoints: 0,
        bowlingPoints: 0,
        fieldingPoints: 0,
        bonusPoints: 0,
        participated: false,
      });
    }
    const entry = players.get(id);
    if (name) entry.name = name;
    if (teamId) entry.team_id = Number(teamId);
    return entry;
  };

  for (const inn of inningsDetails) {
    for (const b of inn.batting_card || []) {
      const entry = ensurePlayer(b.player_id, b.name, inn.batting_team_id);
      if (!entry) continue;
      const runs = Number(b.runs) || 0;
      const ballsFaced = Number(b.balls) || 0;
      if (runs > 0 || ballsFaced > 0 || b.is_out) {
        entry.participated = true;
      }
      entry.runs += runs;
      entry.balls += ballsFaced;
      if (!b.is_out && ballsFaced > 0) entry.notOut = true;
      entry.battingPoints += computeBattingImpact(b);
    }

    for (const bw of inn.bowling_card || []) {
      const entry = ensurePlayer(bw.player_id, bw.name, inn.bowling_team_id);
      if (!entry) continue;
      const wickets = Number(bw.wickets) || 0;
      const legalBalls = Number(bw.legal_balls) || 0;
      const runsConceded = Number(bw.runs) || 0;
      if (legalBalls > 0 || wickets > 0 || runsConceded > 0) {
        entry.participated = true;
      }
      entry.wickets += wickets;
      entry.legalBalls += legalBalls;
      entry.runsConceded += runsConceded;
      entry.bowlingPoints += computeBowlingImpact(bw);
    }
  }

  for (const ball of balls) {
    if (ball.is_wicket && ball.fielder_id) {
      const entry = ensurePlayer(ball.fielder_id, ball.fielder_name, null);
      if (entry) {
        entry.participated = true;
        entry.fielding += 1;
        entry.fieldingPoints += 8;
      }
    }
  }

  const candidates = Array.from(players.values())
    .filter((p) => p.participated)
    .map((p) => {
      const isWinner = winnerTeamId && p.team_id === Number(winnerTeamId);
      const winBonus = isWinner ? 10 : 0;
      const points = p.battingPoints + p.bowlingPoints + p.fieldingPoints + winBonus;
      return {
        ...p,
        isWinner: Boolean(isWinner),
        points,
        summary: formatMotmSummary(p),
      };
    });

  if (!candidates.length) return null;

  candidates.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
    const impactB = b.wickets * 20 + b.runs;
    const impactA = a.wickets * 20 + a.runs;
    if (impactB !== impactA) return impactB - impactA;
    return a.player_id - b.player_id;
  });

  const top = candidates[0];
  return {
    player_id: top.player_id,
    name: top.name,
    team_id: top.team_id,
    points: top.points,
    summary: top.summary,
  };
}

module.exports = {
  calculateManOfTheMatch,
};
