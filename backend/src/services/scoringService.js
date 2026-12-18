const { query, withTransaction } = require('../config/database');
const Match = require('../models/Match');
const Innings = require('../models/Innings');
const Ball = require('../models/Ball');
const Player = require('../models/Player');
const {
  ballsToOvers,
  calculateRunRate,
  calculateRequiredRunRate,
} = require('../utils/nrrCalculator');
const { calculateManOfTheMatch } = require('../utils/motmCalculator');
const { recalculatePointsTable } = require('./pointsTableService');

function formatDismissal(ball) {
  const type = ball.wicket_type || 'out';
  const bowler = ball.bowler_name || '';
  const fielder = ball.fielder_name || '';
  switch (type) {
    case 'bowled':
      return `b ${bowler}`;
    case 'caught':
      return fielder && fielder !== bowler
        ? `c ${fielder} b ${bowler}`
        : `c & b ${bowler}`;
    case 'lbw':
      return `lbw b ${bowler}`;
    case 'stumped':
      return fielder ? `st ${fielder} b ${bowler}` : `st b ${bowler}`;
    case 'run_out':
      return fielder ? `run out (${fielder})` : 'run out';
    case 'hit_wicket':
      return `hit wicket b ${bowler}`;
    default:
      return type;
  }
}

function buildBallBadge(ball) {
  if (ball.is_wicket) return { label: 'W', badgeType: 'WICKET' };
  if (ball.extra_type === 'wide') {
    const extraRun = Math.max(0, (Number(ball.extras) || 1) - 1);
    return { label: extraRun > 0 ? `WD+${extraRun}` : 'WD', badgeType: 'WIDE' };
  }
  if (ball.extra_type === 'no_ball') {
    const batRun = Number(ball.runs_off_bat) || 0;
    return { label: batRun > 0 ? `NB+${batRun}` : 'NB', badgeType: 'NO_BALL' };
  }
  if (ball.extra_type === 'bye') {
    return { label: `B${ball.extras}`, badgeType: 'BYE' };
  }
  if (ball.extra_type === 'leg_bye') {
    return { label: `LB${ball.extras}`, badgeType: 'BYE' };
  }
  if (ball.is_six) return { label: '6', badgeType: 'SIX' };
  if (ball.is_four) return { label: '4', badgeType: 'FOUR' };
  if ((Number(ball.runs_off_bat) || 0) === 0) return { label: '•', badgeType: 'RUN' };
  return { label: String(ball.runs_off_bat), badgeType: 'RUN' };
}

function buildInningsDetail(inningsRow, balls, matchOvers) {
  const battersMap = new Map();
  const bowlersMap = new Map();
  const fallOfWickets = [];

  const ensureBatter = (playerId, playerName) => {
    if (!playerId) return null;
    if (!battersMap.has(playerId)) {
      battersMap.set(playerId, {
        player_id: playerId,
        name: playerName || 'Batter',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strike_rate: '0.0',
        is_out: false,
        dismissal_text: 'not out',
        is_striker: Number(inningsRow.striker_id) === Number(playerId),
        is_non_striker: Number(inningsRow.non_striker_id) === Number(playerId),
      });
    }
    return battersMap.get(playerId);
  };

  const ensureBowler = (playerId, playerName) => {
    if (!playerId) return null;
    if (!bowlersMap.has(playerId)) {
      bowlersMap.set(playerId, {
        player_id: playerId,
        name: playerName || 'Bowler',
        legal_balls: 0,
        overs: '0.0',
        maidens: 0,
        runs: 0,
        wickets: 0,
        wides: 0,
        no_balls: 0,
        economy: '0.00',
        is_current: Number(inningsRow.current_bowler_id) === Number(playerId),
      });
    }
    return bowlersMap.get(playerId);
  };

  // Track cumulative score & per-over bowler conceded runs for maiden calculation
  let runningScore = 0;
  let runningWickets = 0;
  const overTracker = new Map();

  for (const ball of balls) {
    const batEntry = ensureBatter(ball.batsman_id, ball.batsman_name);
    ensureBatter(ball.non_striker_id, ball.non_striker_name);
    const bowlEntry = ensureBowler(ball.bowler_id, ball.bowler_name);

    const batRuns = Number(ball.runs_off_bat) || 0;
    const extras = Number(ball.extras) || 0;
    runningScore += batRuns + extras;

    if (batEntry) {
      batEntry.runs += batRuns;
      if (ball.extra_type !== 'wide') {
        batEntry.balls += 1;
      }
      if (ball.is_four) batEntry.fours += 1;
      if (ball.is_six) batEntry.sixes += 1;
    }

    if (bowlEntry) {
      if (ball.is_legal_delivery) {
        bowlEntry.legal_balls += 1;
      }
      if (ball.extra_type === 'wide') {
        bowlEntry.wides += 1;
        bowlEntry.runs += extras;
      } else if (ball.extra_type === 'no_ball') {
        bowlEntry.no_balls += 1;
        bowlEntry.runs += batRuns + 1;
      } else if (ball.extra_type === 'none') {
        bowlEntry.runs += batRuns;
      }

      const overKey = `${ball.over_number}-${ball.bowler_id}`;
      if (!overTracker.has(overKey)) {
        overTracker.set(overKey, {
          bowlerId: ball.bowler_id,
          legalBalls: 0,
          bowlerRuns: 0,
        });
      }
      const ot = overTracker.get(overKey);
      if (ball.is_legal_delivery) ot.legalBalls += 1;
      if (ball.extra_type === 'wide') ot.bowlerRuns += extras;
      else if (ball.extra_type === 'no_ball') ot.bowlerRuns += batRuns + 1;
      else if (ball.extra_type === 'none') ot.bowlerRuns += batRuns;
    }

    if (ball.is_wicket) {
      runningWickets += 1;
      const dismissedId = ball.dismissed_player_id || ball.batsman_id;
      const dismissedEntry = battersMap.get(dismissedId);
      if (dismissedEntry) {
        dismissedEntry.is_out = true;
        dismissedEntry.dismissal_text = formatDismissal(ball);
      }
      if (bowlEntry && ball.wicket_type !== 'run_out') {
        bowlEntry.wickets += 1;
      }
      const legalCountUpToHere = balls
        .slice(0, balls.indexOf(ball) + 1)
        .filter((b) => b.is_legal_delivery).length;
      fallOfWickets.push({
        wicket_number: runningWickets,
        score: runningScore,
        overs: ballsToOvers(legalCountUpToHere),
        player_id: dismissedId,
        player_name: ball.dismissed_player_name || ball.batsman_name,
      });
    }
  }

  // Ensure current striker/non-striker/bowler appear even before facing/bowling a ball
  if (inningsRow.striker_id) {
    ensureBatter(inningsRow.striker_id, inningsRow.striker_name);
  }
  if (inningsRow.non_striker_id) {
    ensureBatter(inningsRow.non_striker_id, inningsRow.non_striker_name);
  }
  if (inningsRow.current_bowler_id) {
    ensureBowler(inningsRow.current_bowler_id, inningsRow.current_bowler_name);
  }

  for (const ot of overTracker.values()) {
    if (ot.legalBalls === 6 && ot.bowlerRuns === 0) {
      const b = bowlersMap.get(ot.bowlerId);
      if (b) b.maidens += 1;
    }
  }

  const battingCard = Array.from(battersMap.values()).map((b) => ({
    ...b,
    strike_rate: b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0',
  }));

  const bowlingCard = Array.from(bowlersMap.values()).map((bw) => {
    const oversFloat = bw.legal_balls / 6;
    return {
      ...bw,
      overs: ballsToOvers(bw.legal_balls),
      economy: oversFloat > 0 ? (bw.runs / oversFloat).toFixed(2) : '0.00',
    };
  });

  // Compute current over display chips
  const completedOvers = Math.floor((Number(inningsRow.legal_balls) || 0) / 6);
  const currentOverIndex =
    inningsRow.legal_balls > 0 && inningsRow.legal_balls % 6 === 0 && balls.length > 0 && balls[balls.length - 1].is_legal_delivery
      ? completedOvers - 1
      : completedOvers;

  const thisOverBalls = balls
    .filter((b) => Number(b.over_number) === currentOverIndex)
    .map((b) => ({
      id: b.id,
      ...buildBallBadge(b),
      commentary_text: b.commentary_text,
    }));

  const recentBalls = [...balls]
    .reverse()
    .map((b) => ({
      ...b,
      ...buildBallBadge(b),
      over_display: `${b.over_number}.${b.ball_in_over}`,
    }));

  const maxBalls = (Number(matchOvers) || 20) * 6;
  const ballsRemaining = Math.max(0, maxBalls - (Number(inningsRow.legal_balls) || 0));
  const runsNeeded = inningsRow.target_runs
    ? Math.max(0, Number(inningsRow.target_runs) - Number(inningsRow.total_runs))
    : null;

  return {
    ...inningsRow,
    overs_display: ballsToOvers(inningsRow.legal_balls),
    run_rate: calculateRunRate(inningsRow.total_runs, inningsRow.legal_balls),
    balls_remaining: ballsRemaining,
    runs_needed: runsNeeded,
    required_run_rate:
      runsNeeded !== null
        ? calculateRequiredRunRate(runsNeeded, ballsRemaining)
        : null,
    batting_card: battingCard,
    bowling_card: bowlingCard,
    fall_of_wickets: fallOfWickets,
    this_over: thisOverBalls,
    ball_by_ball: recentBalls,
  };
}

async function getFullMatchState(matchId) {
  const match = await Match.findById(matchId);
  if (!match) return null;

  const [playingXI, allPlayersA, allPlayersB, inningsRows, matchBalls] = await Promise.all([
    Match.getPlayingXI(matchId),
    Player.findAll({ teamId: match.team_a_id }),
    Player.findAll({ teamId: match.team_b_id }),
    Innings.findByMatchId(matchId),
    Ball.findByMatchId(matchId),
  ]);

  const xiTeamA = playingXI.filter((p) => Number(p.team_id) === Number(match.team_a_id));
  const xiTeamB = playingXI.filter((p) => Number(p.team_id) === Number(match.team_b_id));

  const inningsDetails = inningsRows.map((inn) => {
    const innBalls = matchBalls.filter((b) => Number(b.innings_id) === Number(inn.id));
    return buildInningsDetail(inn, innBalls, match.overs);
  });

  const activeInnings =
    inningsDetails.find((i) => !i.is_completed) ||
    inningsDetails[inningsDetails.length - 1] ||
    null;

  const previousMotmWinners = await getPreviousMotmWinners(match.tournament_id, matchId);

  let provisionalWinnerTeamId = match.winner_team_id;
  if (!provisionalWinnerTeamId && inningsDetails.length === 2 && inningsDetails[1].is_completed) {
    const r1 = Number(inningsDetails[0].total_runs) || 0;
    const r2 = Number(inningsDetails[1].total_runs) || 0;
    provisionalWinnerTeamId =
      r2 > r1 ? inningsDetails[1].batting_team_id : inningsDetails[0].batting_team_id;
  }

  const autoMotm = calculateManOfTheMatch({
    inningsDetails,
    balls: matchBalls,
    winnerTeamId: provisionalWinnerTeamId,
    previousMotmWinners,
  });

  return {
    match,
    playing_xi: {
      team_a: xiTeamA,
      team_b: xiTeamB,
    },
    squads: {
      team_a: allPlayersA,
      team_b: allPlayersB,
    },
    innings: inningsDetails,
    active_innings: activeInnings,
    auto_motm: autoMotm,
    previous_motm_winners: previousMotmWinners,
  };
}

async function getPreviousMotmWinners(tournamentId, excludeMatchId) {
  if (!tournamentId) return [];
  return query(
    `SELECT man_of_the_match_player_id AS player_id, man_of_the_match AS name
     FROM matches
     WHERE tournament_id = ?
       AND id != ?
       AND status = 'Completed'
       AND (man_of_the_match_player_id IS NOT NULL OR man_of_the_match IS NOT NULL)`,
    [tournamentId, excludeMatchId]
  );
}

async function computeMatchMotm(matchId, winnerTeamId = null) {
  const match = await Match.findById(matchId);
  if (!match) return null;
  const [inningsRows, matchBalls, previousMotmWinners] = await Promise.all([
    Innings.findByMatchId(matchId),
    Ball.findByMatchId(matchId),
    getPreviousMotmWinners(match.tournament_id, matchId),
  ]);
  const inningsDetails = inningsRows.map((inn) => {
    const innBalls = matchBalls.filter((b) => Number(b.innings_id) === Number(inn.id));
    return buildInningsDetail(inn, innBalls, match.overs);
  });
  return calculateManOfTheMatch({
    inningsDetails,
    balls: matchBalls,
    winnerTeamId: winnerTeamId ?? match.winner_team_id,
    previousMotmWinners,
  });
}

async function autoFinalizeMatchIfCompleted(matchId) {
  const match = await Match.findById(matchId);
  if (!match) return null;

  const [inningsRows, matchBalls, previousMotmWinners] = await Promise.all([
    Innings.findByMatchId(matchId),
    Ball.findByMatchId(matchId),
    getPreviousMotmWinners(match.tournament_id, matchId),
  ]);

  if (inningsRows.length < 2) return null;
  const inn1 = inningsRows.find((i) => Number(i.innings_number) === 1);
  const inn2 = inningsRows.find((i) => Number(i.innings_number) === 2);
  if (!inn1 || !inn2 || !inn2.is_completed) return null;

  const [xiRows, squadRows] = await Promise.all([
    query('SELECT COUNT(*) AS cnt FROM playing_xi WHERE match_id = ? AND team_id = ?', [
      matchId,
      inn2.batting_team_id,
    ]),
    query('SELECT COUNT(*) AS cnt FROM players WHERE team_id = ?', [inn2.batting_team_id]),
  ]);
  const battingTeamSize = (xiRows[0]?.cnt || 0) > 0 ? xiRows[0].cnt : squadRows[0]?.cnt || 11;
  const maxWickets = Math.min(10, Math.max(1, battingTeamSize - 1));

  const runs1 = Number(inn1.total_runs) || 0;
  const runs2 = Number(inn2.total_runs) || 0;

  let winnerTeamId = Number(inn1.batting_team_id);
  let resultType = 'runs';
  let resultMargin = 1;
  let summary = `${inn1.batting_team_name} won (target ${runs1 + 1} not chased · 1 run short)`;

  if (runs2 > runs1) {
    winnerTeamId = Number(inn2.batting_team_id);
    resultType = 'wickets';
    resultMargin = Math.max(1, maxWickets - (Number(inn2.total_wickets) || 0));
    summary = `${inn2.batting_team_name} won by ${resultMargin} ${
      resultMargin === 1 ? 'wicket' : 'wickets'
    }`;
  } else if (runs1 > runs2) {
    winnerTeamId = Number(inn1.batting_team_id);
    resultType = 'runs';
    resultMargin = runs1 - runs2;
    summary = `${inn1.batting_team_name} won by ${resultMargin} ${
      resultMargin === 1 ? 'run' : 'runs'
    }`;
  }

  const inningsDetails = inningsRows.map((inn) => {
    const innBalls = matchBalls.filter((b) => Number(b.innings_id) === Number(inn.id));
    return buildInningsDetail(inn, innBalls, match.overs);
  });

  const motm = calculateManOfTheMatch({
    inningsDetails,
    balls: matchBalls,
    winnerTeamId,
    previousMotmWinners,
  });

  await query(
    `UPDATE matches
     SET status = 'Completed',
         winner_team_id = ?,
         result_margin = ?,
         result_type = ?,
         result_summary = ?,
         man_of_the_match = ?,
         man_of_the_match_player_id = ?
     WHERE id = ?`,
    [
      winnerTeamId,
      resultMargin,
      resultType,
      summary,
      motm?.name || null,
      motm?.player_id || null,
      matchId,
    ]
  );

  const standings = await recalculatePointsTable(match.tournament_id);
  return {
    matchCompleted: true,
    tournamentId: match.tournament_id,
    standings,
  };
}

async function resolveTeamRolesForInnings(match, inningsNumber, explicitBattingTeamId) {
  if (inningsNumber === 1) {
    let battingTeamId = explicitBattingTeamId ? Number(explicitBattingTeamId) : null;
    if (!battingTeamId) {
      if (match.toss_winner_id && match.toss_decision) {
        const tossWinner = Number(match.toss_winner_id);
        const otherTeam =
          tossWinner === Number(match.team_a_id)
            ? Number(match.team_b_id)
            : Number(match.team_a_id);
        battingTeamId = match.toss_decision === 'bat' ? tossWinner : otherTeam;
      } else {
        battingTeamId = Number(match.team_a_id);
      }
    }
    const bowlingTeamId =
      battingTeamId === Number(match.team_a_id)
        ? Number(match.team_b_id)
        : Number(match.team_a_id);
    return { battingTeamId, bowlingTeamId, targetRuns: null };
  }

  const firstInningsRows = await query(
    'SELECT * FROM innings WHERE match_id = ? AND innings_number = 1 LIMIT 1',
    [match.id]
  );
  const firstInnings = firstInningsRows[0];
  if (!firstInnings) {
    throw new Error('First innings must exist before starting the second innings.');
  }

  const battingTeamId = Number(firstInnings.bowling_team_id);
  const bowlingTeamId = Number(firstInnings.batting_team_id);
  const targetRuns = Number(firstInnings.total_runs) + 1;
  return { battingTeamId, bowlingTeamId, targetRuns };
}

async function startInnings(matchId, { inningsNumber, battingTeamId, strikerId, nonStrikerId, bowlerId }) {
  const match = await Match.findById(matchId);
  if (!match) {
    const err = new Error('Match not found.');
    err.status = 404;
    throw err;
  }

  const existingInnings = await Innings.findByMatchId(matchId);
  const targetInningsNum = Number(inningsNumber || (existingInnings.length === 0 ? 1 : 2));

  const alreadyExists = existingInnings.find((i) => Number(i.innings_number) === targetInningsNum);
  if (alreadyExists) {
    // Allow updating opening players if no balls have been bowled yet
    const ballCountRows = await query('SELECT COUNT(*) AS cnt FROM balls WHERE innings_id = ?', [alreadyExists.id]);
    if ((ballCountRows[0]?.cnt || 0) === 0) {
      await query(
        'UPDATE innings SET striker_id = ?, non_striker_id = ?, current_bowler_id = ? WHERE id = ?',
        [strikerId || null, nonStrikerId || null, bowlerId || null, alreadyExists.id]
      );
      await query('UPDATE matches SET status = ? WHERE id = ?', ['Live', matchId]);
      return getFullMatchState(matchId);
    }
    return getFullMatchState(matchId);
  }

  if (targetInningsNum === 2) {
    const first = existingInnings.find((i) => Number(i.innings_number) === 1);
    if (first && !first.is_completed) {
      await query('UPDATE innings SET is_completed = TRUE WHERE id = ?', [first.id]);
    }
  }

  const { battingTeamId: batId, bowlingTeamId: bowlId, targetRuns } =
    await resolveTeamRolesForInnings(match, targetInningsNum, battingTeamId);

  if (!strikerId || !nonStrikerId || !bowlerId) {
    const err = new Error('Please select striker, non-striker, and opening bowler.');
    err.status = 400;
    throw err;
  }
  if (Number(strikerId) === Number(nonStrikerId)) {
    const err = new Error('Striker and non-striker must be different players.');
    err.status = 400;
    throw err;
  }

  await withTransaction(async (conn) => {
    await conn.execute(
      `INSERT INTO innings (match_id, innings_number, batting_team_id, bowling_team_id, striker_id, non_striker_id, current_bowler_id, target_runs)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [matchId, targetInningsNum, batId, bowlId, strikerId, nonStrikerId, bowlerId, targetRuns]
    );
    await conn.execute('UPDATE matches SET status = ? WHERE id = ?', ['Live', matchId]);
  });

  return getFullMatchState(matchId);
}

function buildCommentaryText({ batsmanName, bowlerName, runsOffBat, extraType, extras, isWicket, wicketType, dismissedName }) {
  if (isWicket) {
    const label = (wicketType || 'out').replace('_', ' ');
    return `WICKET! ${dismissedName || batsmanName} (${label}) off ${bowlerName}`;
  }
  if (extraType === 'wide') {
    const extra = Math.max(0, extras - 1);
    return extra > 0 ? `Wide + ${extra} run(s) by ${bowlerName}` : `Wide ball by ${bowlerName}`;
  }
  if (extraType === 'no_ball') {
    return runsOffBat > 0
      ? `No ball! ${batsmanName} scores ${runsOffBat} run(s)`
      : `No ball by ${bowlerName}`;
  }
  if (extraType === 'bye') {
    return `${extras} bye${extras > 1 ? 's' : ''}`;
  }
  if (extraType === 'leg_bye') {
    return `${extras} leg bye${extras > 1 ? 's' : ''}`;
  }
  if (runsOffBat === 6) return `SIX! ${batsmanName} launches ${bowlerName}`;
  if (runsOffBat === 4) return `4 runs! Crisp boundary by ${batsmanName}`;
  if (runsOffBat === 0) return `Dot ball`;
  return `${runsOffBat} ${runsOffBat === 1 ? 'run' : 'runs'}`;
}

async function recordBall(matchId, payload) {
  const {
    runsOffBat = 0,
    extraType = 'none',
    extraRuns = 0,
    isWicket = false,
    wicketType = null,
    dismissedPlayerId = null,
    fielderId = null,
    nextBatterId = null,
  } = payload;

  const resultMeta = await withTransaction(async (conn) => {
    const [matchRows] = await conn.execute('SELECT * FROM matches WHERE id = ? LIMIT 1', [matchId]);
    const match = matchRows[0];
    if (!match) {
      const err = new Error('Match not found.');
      err.status = 404;
      throw err;
    }

    const [inningsRows] = await conn.execute(
      'SELECT * FROM innings WHERE match_id = ? AND is_completed = FALSE ORDER BY innings_number ASC LIMIT 1',
      [matchId]
    );
    const innings = inningsRows[0];
    if (!innings) {
      const err = new Error('No active innings found. Start the innings first.');
      err.status = 400;
      throw err;
    }

    if (!innings.striker_id || !innings.non_striker_id || !innings.current_bowler_id) {
      const err = new Error('Select striker, non-striker, and bowler before scoring.');
      err.status = 400;
      throw err;
    }

    const [xiRows] = await conn.execute(
      'SELECT COUNT(*) AS cnt FROM playing_xi WHERE match_id = ? AND team_id = ?',
      [matchId, innings.batting_team_id]
    );
    const [squadRows] = await conn.execute(
      'SELECT COUNT(*) AS cnt FROM players WHERE team_id = ?',
      [innings.batting_team_id]
    );
    const battingTeamSize = (xiRows[0]?.cnt || 0) > 0 ? xiRows[0].cnt : squadRows[0]?.cnt || 11;
    const maxWickets = Math.min(10, Math.max(1, battingTeamSize - 1));

    const prevStrikerId = Number(innings.striker_id);
    const prevNonStrikerId = Number(innings.non_striker_id);
    const prevBowlerId = Number(innings.current_bowler_id);

    const [playerRows] = await conn.execute(
      'SELECT id, name FROM players WHERE id IN (?, ?, ?)',
      [prevStrikerId, prevNonStrikerId, prevBowlerId]
    );
    const playerMap = new Map(playerRows.map((p) => [Number(p.id), p.name]));

    let batRuns = Math.max(0, Number(runsOffBat) || 0);
    let extras = 0;
    let isLegalDelivery = true;
    let widesInc = 0;
    let noBallsInc = 0;
    let byesInc = 0;
    let legByesInc = 0;

    if (extraType === 'wide') {
      isLegalDelivery = false;
      extras = 1 + Math.max(0, Number(extraRuns) || 0);
      batRuns = 0;
      widesInc = extras;
    } else if (extraType === 'no_ball') {
      isLegalDelivery = false;
      const nbExtras = 1 + Math.max(0, Number(extraRuns) || 0);
      extras = nbExtras;
      noBallsInc = 1;
      if (extraRuns > 0) byesInc = Number(extraRuns);
    } else if (extraType === 'bye') {
      extras = Math.max(1, Number(extraRuns) || batRuns || 1);
      batRuns = 0;
      byesInc = extras;
    } else if (extraType === 'leg_bye') {
      extras = Math.max(1, Number(extraRuns) || batRuns || 1);
      batRuns = 0;
      legByesInc = extras;
    }

    const isFour = batRuns === 4;
    const isSix = batRuns === 6;

    const currentLegalBalls = Number(innings.legal_balls) || 0;
    const overNumber = Math.floor(currentLegalBalls / 6);
    const ballInOver = isLegalDelivery ? (currentLegalBalls % 6) + 1 : (currentLegalBalls % 6) + 1;

    const [seqRows] = await conn.execute(
      'SELECT COALESCE(MAX(ball_sequence), 0) + 1 AS next_seq FROM balls WHERE innings_id = ?',
      [innings.id]
    );
    const ballSequence = seqRows[0].next_seq;

    const resolvedDismissedId = isWicket
      ? Number(dismissedPlayerId || prevStrikerId)
      : null;
    const dismissedName = resolvedDismissedId
      ? playerMap.get(resolvedDismissedId) || 'Batter'
      : null;

    const commentaryText = buildCommentaryText({
      batsmanName: playerMap.get(prevStrikerId) || 'Batter',
      bowlerName: playerMap.get(prevBowlerId) || 'Bowler',
      runsOffBat: batRuns,
      extraType,
      extras,
      isWicket: Boolean(isWicket),
      wicketType,
      dismissedName,
    });

    await conn.execute(
      `INSERT INTO balls (
        match_id, innings_id, ball_sequence, over_number, ball_in_over,
        batsman_id, non_striker_id, bowler_id,
        runs_off_bat, extras, extra_type, is_legal_delivery,
        is_four, is_six, is_wicket, wicket_type, dismissed_player_id, fielder_id,
        prev_striker_id, prev_non_striker_id, prev_bowler_id, commentary_text
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        matchId,
        innings.id,
        ballSequence,
        overNumber,
        ballInOver,
        prevStrikerId,
        prevNonStrikerId,
        prevBowlerId,
        batRuns,
        extras,
        extraType,
        isLegalDelivery ? 1 : 0,
        isFour ? 1 : 0,
        isSix ? 1 : 0,
        isWicket ? 1 : 0,
        isWicket ? wicketType || 'bowled' : null,
        resolvedDismissedId,
        isWicket && fielderId ? Number(fielderId) : null,
        prevStrikerId,
        prevNonStrikerId,
        prevBowlerId,
        commentaryText,
      ]
    );

    const newTotalRuns = Number(innings.total_runs) + batRuns + extras;
    const newTotalWickets = Number(innings.total_wickets) + (isWicket ? 1 : 0);
    const newLegalBalls = currentLegalBalls + (isLegalDelivery ? 1 : 0);

    // Strike rotation from running
    let nextStriker = prevStrikerId;
    let nextNonStriker = prevNonStrikerId;

    let runningRuns = batRuns;
    if (extraType === 'bye' || extraType === 'leg_bye') runningRuns = extras;
    else if (extraType === 'wide') runningRuns = Math.max(0, extras - 1);
    else if (extraType === 'no_ball') runningRuns = batRuns + Math.max(0, Number(extraRuns) || 0);

    if (runningRuns % 2 === 1) {
      [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
    }

    // Handle dismissed batter replacement
    if (isWicket) {
      const replacement = nextBatterId ? Number(nextBatterId) : null;
      if (resolvedDismissedId === nextStriker) {
        nextStriker = replacement;
      } else if (resolvedDismissedId === nextNonStriker) {
        nextNonStriker = replacement;
      }
    }

    // Over completion rotates strike
    const overCompleted = isLegalDelivery && newLegalBalls > 0 && newLegalBalls % 6 === 0;
    if (overCompleted) {
      [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
    }

    const isAllOut = newTotalWickets >= maxWickets;
    const oversFinished = newLegalBalls >= Number(match.overs) * 6;
    const targetReached =
      innings.target_runs !== null && newTotalRuns >= Number(innings.target_runs);

    const inningsCompleted = Boolean(isAllOut || oversFinished || targetReached);

    await conn.execute(
      `UPDATE innings
       SET total_runs = ?, total_wickets = ?, legal_balls = ?,
           extras_total = extras_total + ?, wides = wides + ?, no_balls = no_balls + ?,
           byes = byes + ?, leg_byes = leg_byes + ?,
           striker_id = ?, non_striker_id = ?,
           is_completed = ?, all_out = ?
       WHERE id = ?`,
      [
        newTotalRuns,
        newTotalWickets,
        newLegalBalls,
        extras,
        widesInc,
        noBallsInc,
        byesInc,
        legByesInc,
        nextStriker,
        nextNonStriker,
        inningsCompleted ? 1 : 0,
        isAllOut ? 1 : 0,
        innings.id,
      ]
    );

    return {
      overCompleted,
      inningsCompleted,
      targetReached,
      isAllOut,
    };
  });

  let completionMeta = null;
  if (resultMeta.inningsCompleted) {
    completionMeta = await autoFinalizeMatchIfCompleted(matchId);
  }

  const state = await getFullMatchState(matchId);
  return {
    ...state,
    event_meta: {
      ...resultMeta,
      ...(completionMeta || {}),
    },
  };
}

async function undoLastBall(matchId) {
  let reopenMeta = null;
  await withTransaction(async (conn) => {
    const [matchRows] = await conn.execute('SELECT id, status, tournament_id FROM matches WHERE id = ? LIMIT 1', [matchId]);
    const currentMatch = matchRows[0];

    const [ballRows] = await conn.execute(
      `SELECT b.*, i.innings_number
       FROM balls b
       INNER JOIN innings i ON i.id = b.innings_id
       WHERE b.match_id = ?
       ORDER BY i.innings_number DESC, b.ball_sequence DESC
       LIMIT 1`,
      [matchId]
    );
    const lastBall = ballRows[0];
    if (!lastBall) {
      const err = new Error('No balls left to undo.');
      err.status = 400;
      throw err;
    }

    const totalRunsDelta = (Number(lastBall.runs_off_bat) || 0) + (Number(lastBall.extras) || 0);
    const wicketDelta = lastBall.is_wicket ? 1 : 0;
    const legalDelta = lastBall.is_legal_delivery ? 1 : 0;
    const extrasDelta = Number(lastBall.extras) || 0;
    const widesDelta = lastBall.extra_type === 'wide' ? extrasDelta : 0;
    const noBallsDelta = lastBall.extra_type === 'no_ball' ? 1 : 0;
    const byesDelta =
      lastBall.extra_type === 'bye'
        ? extrasDelta
        : lastBall.extra_type === 'no_ball' && extrasDelta > 1
        ? extrasDelta - 1
        : 0;
    const legByesDelta = lastBall.extra_type === 'leg_bye' ? extrasDelta : 0;

    await conn.execute(
      `UPDATE innings
       SET total_runs = GREATEST(0, total_runs - ?),
           total_wickets = GREATEST(0, total_wickets - ?),
           legal_balls = GREATEST(0, legal_balls - ?),
           extras_total = GREATEST(0, extras_total - ?),
           wides = GREATEST(0, wides - ?),
           no_balls = GREATEST(0, no_balls - ?),
           byes = GREATEST(0, byes - ?),
           leg_byes = GREATEST(0, leg_byes - ?),
           striker_id = ?,
           non_striker_id = ?,
           current_bowler_id = ?,
           is_completed = FALSE,
           all_out = FALSE
       WHERE id = ?`,
      [
        totalRunsDelta,
        wicketDelta,
        legalDelta,
        extrasDelta,
        widesDelta,
        noBallsDelta,
        byesDelta,
        legByesDelta,
        lastBall.prev_striker_id,
        lastBall.prev_non_striker_id,
        lastBall.prev_bowler_id,
        lastBall.innings_id,
      ]
    );

    await conn.execute('DELETE FROM balls WHERE id = ?', [lastBall.id]);
    await conn.execute(
      `UPDATE matches
       SET status = 'Live',
           winner_team_id = NULL,
           result_margin = NULL,
           result_type = NULL,
           result_summary = NULL,
           man_of_the_match = NULL,
           man_of_the_match_player_id = NULL
       WHERE id = ?`,
      [matchId]
    );

    if (currentMatch && currentMatch.status === 'Completed') {
      reopenMeta = {
        matchReopened: true,
        tournamentId: currentMatch.tournament_id,
      };
    }
  });

  if (reopenMeta?.matchReopened) {
    reopenMeta.standings = await recalculatePointsTable(reopenMeta.tournamentId);
  }

  const state = await getFullMatchState(matchId);
  return reopenMeta ? { ...state, event_meta: reopenMeta } : state;
}

async function changeBowler(matchId, bowlerId) {
  const inningsRows = await query(
    'SELECT * FROM innings WHERE match_id = ? AND is_completed = FALSE ORDER BY innings_number ASC LIMIT 1',
    [matchId]
  );
  const active = inningsRows[0];
  if (!active) {
    const err = new Error('No active innings to update bowler.');
    err.status = 400;
    throw err;
  }
  await query('UPDATE innings SET current_bowler_id = ? WHERE id = ?', [bowlerId, active.id]);
  return getFullMatchState(matchId);
}

async function setBatters(matchId, { strikerId, nonStrikerId }) {
  const inningsRows = await query(
    'SELECT * FROM innings WHERE match_id = ? AND is_completed = FALSE ORDER BY innings_number ASC LIMIT 1',
    [matchId]
  );
  const active = inningsRows[0];
  if (!active) {
    const err = new Error('No active innings to update batters.');
    err.status = 400;
    throw err;
  }
  const nextStriker = strikerId !== undefined ? strikerId : active.striker_id;
  const nextNonStriker = nonStrikerId !== undefined ? nonStrikerId : active.non_striker_id;
  if (nextStriker && nextNonStriker && Number(nextStriker) === Number(nextNonStriker)) {
    const err = new Error('Striker and non-striker cannot be the same player.');
    err.status = 400;
    throw err;
  }
  await query('UPDATE innings SET striker_id = ?, non_striker_id = ? WHERE id = ?', [
    nextStriker,
    nextNonStriker,
    active.id,
  ]);
  return getFullMatchState(matchId);
}

async function swapStrike(matchId) {
  const inningsRows = await query(
    'SELECT * FROM innings WHERE match_id = ? AND is_completed = FALSE ORDER BY innings_number ASC LIMIT 1',
    [matchId]
  );
  const active = inningsRows[0];
  if (!active) {
    const err = new Error('No active innings.');
    err.status = 400;
    throw err;
  }
  await query('UPDATE innings SET striker_id = ?, non_striker_id = ? WHERE id = ?', [
    active.non_striker_id,
    active.striker_id,
    active.id,
  ]);
  return getFullMatchState(matchId);
}

async function endInnings(matchId) {
  const inningsRows = await query(
    'SELECT * FROM innings WHERE match_id = ? AND is_completed = FALSE ORDER BY innings_number ASC LIMIT 1',
    [matchId]
  );
  const active = inningsRows[0];
  if (!active) {
    const err = new Error('No active innings to end.');
    err.status = 400;
    throw err;
  }
  await query('UPDATE innings SET is_completed = TRUE WHERE id = ?', [active.id]);

  let completionMeta = null;
  if (Number(active.innings_number) === 2) {
    completionMeta = await autoFinalizeMatchIfCompleted(matchId);
  }

  const state = await getFullMatchState(matchId);
  return completionMeta ? { ...state, event_meta: completionMeta } : state;
}

module.exports = {
  getFullMatchState,
  computeMatchMotm,
  startInnings,
  recordBall,
  undoLastBall,
  changeBowler,
  setBatters,
  swapStrike,
  endInnings,
};
