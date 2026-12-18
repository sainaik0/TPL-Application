/**
 * Pure client-side cricket scoring & match state simulator for Offline Admin Mode.
 * Mirrors backend scoringService.js so Live Scoring, Toss & Playing XI, and
 * Match Result work seamlessly without internet and stay consistent on sync.
 */

function ballsToOvers(legalBalls) {
  const safe = Math.max(0, Number(legalBalls) || 0);
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

function calcRunRate(runs, legalBalls) {
  const safe = Number(legalBalls) || 0;
  if (safe <= 0) return '0.00';
  return ((Number(runs) || 0) / (safe / 6)).toFixed(2);
}

function calcRequiredRunRate(runsNeeded, ballsRemaining) {
  if (runsNeeded <= 0 || ballsRemaining <= 0) return '0.00';
  return (runsNeeded / (ballsRemaining / 6)).toFixed(2);
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function findPlayerInfo(state, playerId) {
  const pid = Number(playerId);
  if (!pid) return null;
  const pools = [
    ...(state.playing_xi?.team_a || []),
    ...(state.playing_xi?.team_b || []),
    ...(state.squads?.team_a || []),
    ...(state.squads?.team_b || []),
  ];
  return pools.find((p) => Number(p.player_id || p.id) === pid) || null;
}

function getTeamInfo(match, teamId) {
  if (Number(teamId) === Number(match.team_a_id)) {
    return { id: match.team_a_id, name: match.team_a_name, code: match.team_a_code };
  }
  return { id: match.team_b_id, name: match.team_b_name, code: match.team_b_code };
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
  if (ball.extra_type === 'bye') return { label: `B${ball.extras}`, badgeType: 'BYE' };
  if (ball.extra_type === 'leg_bye') return { label: `LB${ball.extras}`, badgeType: 'BYE' };
  if (ball.is_six) return { label: '6', badgeType: 'SIX' };
  if (ball.is_four) return { label: '4', badgeType: 'FOUR' };
  if ((Number(ball.runs_off_bat) || 0) === 0) return { label: '•', badgeType: 'RUN' };
  return { label: String(ball.runs_off_bat), badgeType: 'RUN' };
}

function formatDismissal(ball) {
  const type = ball.wicket_type || 'out';
  const bowler = ball.bowler_name || '';
  const fielder = ball.fielder_name || '';
  switch (type) {
    case 'bowled':
      return `b ${bowler}`;
    case 'caught':
      return fielder && fielder !== bowler ? `c ${fielder} b ${bowler}` : `c & b ${bowler}`;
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

function rebuildInningsDerived(innings, matchOvers) {
  const ascBalls = [...(innings._raw_balls || [])].sort(
    (a, b) => Number(a.ball_sequence) - Number(b.ball_sequence)
  );
  const battersMap = new Map();
  const bowlersMap = new Map();
  const fallOfWickets = [];
  const overTracker = new Map();

  let runningScore = 0;
  let runningWickets = 0;

  const ensureBatter = (id, name) => {
    const pid = Number(id);
    if (!pid) return null;
    if (!battersMap.has(pid)) {
      battersMap.set(pid, {
        player_id: pid,
        name: name || 'Batter',
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strike_rate: '0.0',
        is_out: false,
        dismissal_text: 'not out',
        is_striker: Number(innings.striker_id) === pid,
        is_non_striker: Number(innings.non_striker_id) === pid,
      });
    }
    return battersMap.get(pid);
  };

  const ensureBowler = (id, name) => {
    const pid = Number(id);
    if (!pid) return null;
    if (!bowlersMap.has(pid)) {
      bowlersMap.set(pid, {
        player_id: pid,
        name: name || 'Bowler',
        legal_balls: 0,
        overs: '0.0',
        maidens: 0,
        runs: 0,
        wickets: 0,
        wides: 0,
        no_balls: 0,
        economy: '0.00',
        is_current: Number(innings.current_bowler_id) === pid,
      });
    }
    return bowlersMap.get(pid);
  };

  ascBalls.forEach((ball, idx) => {
    const batEntry = ensureBatter(ball.batsman_id, ball.batsman_name);
    ensureBatter(ball.non_striker_id, ball.non_striker_name);
    const bowlEntry = ensureBowler(ball.bowler_id, ball.bowler_name);

    const batRuns = Number(ball.runs_off_bat) || 0;
    const extras = Number(ball.extras) || 0;
    runningScore += batRuns + extras;

    if (batEntry) {
      batEntry.runs += batRuns;
      if (ball.extra_type !== 'wide') batEntry.balls += 1;
      if (ball.is_four) batEntry.fours += 1;
      if (ball.is_six) batEntry.sixes += 1;
    }

    if (bowlEntry) {
      if (ball.is_legal_delivery) bowlEntry.legal_balls += 1;
      if (ball.extra_type === 'wide') {
        bowlEntry.wides += 1;
        bowlEntry.runs += extras;
      } else if (ball.extra_type === 'no_ball') {
        bowlEntry.no_balls += 1;
        bowlEntry.runs += batRuns + 1;
      } else if (ball.extra_type === 'none') {
        bowlEntry.runs += batRuns;
      }

      const key = `${ball.over_number}-${ball.bowler_id}`;
      if (!overTracker.has(key)) {
        overTracker.set(key, { bowlerId: Number(ball.bowler_id), legalBalls: 0, bowlerRuns: 0 });
      }
      const ot = overTracker.get(key);
      if (ball.is_legal_delivery) ot.legalBalls += 1;
      if (ball.extra_type === 'wide') ot.bowlerRuns += extras;
      else if (ball.extra_type === 'no_ball') ot.bowlerRuns += batRuns + 1;
      else if (ball.extra_type === 'none') ot.bowlerRuns += batRuns;
    }

    if (ball.is_wicket) {
      runningWickets += 1;
      const disId = Number(ball.dismissed_player_id || ball.batsman_id);
      const disEntry = battersMap.get(disId);
      if (disEntry) {
        disEntry.is_out = true;
        disEntry.dismissal_text = formatDismissal(ball);
      }
      if (bowlEntry && ball.wicket_type !== 'run_out') {
        bowlEntry.wickets += 1;
      }
      const legalUpToHere = ascBalls.slice(0, idx + 1).filter((b) => b.is_legal_delivery).length;
      fallOfWickets.push({
        wicket_number: runningWickets,
        score: runningScore,
        overs: ballsToOvers(legalUpToHere),
        player_id: disId,
        player_name: ball.dismissed_player_name || ball.batsman_name,
      });
    }
  });

  if (innings.striker_id) ensureBatter(innings.striker_id, innings.striker_name);
  if (innings.non_striker_id) ensureBatter(innings.non_striker_id, innings.non_striker_name);
  if (innings.current_bowler_id) ensureBowler(innings.current_bowler_id, innings.current_bowler_name);

  for (const ot of overTracker.values()) {
    if (ot.legalBalls === 6 && ot.bowlerRuns === 0) {
      const b = bowlersMap.get(ot.bowlerId);
      if (b) b.maidens += 1;
    }
  }

  innings.batting_card = Array.from(battersMap.values()).map((b) => ({
    ...b,
    strike_rate: b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0',
  }));
  innings.bowling_card = Array.from(bowlersMap.values()).map((bw) => ({
    ...bw,
    overs: ballsToOvers(bw.legal_balls),
    economy: bw.legal_balls > 0 ? (bw.runs / (bw.legal_balls / 6)).toFixed(2) : '0.00',
  }));
  innings.fall_of_wickets = fallOfWickets;

  const completedOvers = Math.floor((Number(innings.legal_balls) || 0) / 6);
  const currentOverIdx =
    innings.legal_balls > 0 &&
    innings.legal_balls % 6 === 0 &&
    ascBalls.length > 0 &&
    ascBalls[ascBalls.length - 1].is_legal_delivery
      ? completedOvers - 1
      : completedOvers;

  innings.this_over = ascBalls
    .filter((b) => Number(b.over_number) === currentOverIdx)
    .map((b) => ({ id: b.id, ...buildBallBadge(b), commentary_text: b.commentary_text }));

  innings.ball_by_ball = [...ascBalls].reverse().map((b) => ({
    ...b,
    ...buildBallBadge(b),
    over_display: `${b.over_number}.${b.ball_in_over}`,
  }));

  innings.overs_display = ballsToOvers(innings.legal_balls);
  innings.run_rate = calcRunRate(innings.total_runs, innings.legal_balls);
  const maxBalls = (Number(matchOvers) || 20) * 6;
  innings.balls_remaining = Math.max(0, maxBalls - (Number(innings.legal_balls) || 0));
  innings.runs_needed = innings.target_runs
    ? Math.max(0, Number(innings.target_runs) - Number(innings.total_runs))
    : null;
  innings.required_run_rate =
    innings.runs_needed !== null
      ? calcRequiredRunRate(innings.runs_needed, innings.balls_remaining)
      : null;

  return innings;
}

function hydrateRawBalls(innings) {
  if (!innings._raw_balls) {
    innings._raw_balls = [...(innings.ball_by_ball || [])].reverse();
  }
  return innings;
}

function getActiveInnings(state) {
  return (
    state.innings?.find((i) => !i.is_completed) ||
    state.innings?.[state.innings.length - 1] ||
    null
  );
}

export function applyStartInningsOffline(cachedState, { inningsNumber, battingTeamId, strikerId, nonStrikerId, bowlerId }) {
  const state = clone(cachedState);
  const match = state.match;
  const targetNum = Number(inningsNumber || (state.innings.length === 0 ? 1 : 2));

  let batTeamId = Number(battingTeamId || match.team_a_id);
  let targetRuns = null;
  if (targetNum === 2 && state.innings[0]) {
    state.innings[0].is_completed = true;
    batTeamId = Number(state.innings[0].bowling_team_id);
    targetRuns = Number(state.innings[0].total_runs) + 1;
  }

  const bowlTeamId =
    batTeamId === Number(match.team_a_id) ? Number(match.team_b_id) : Number(match.team_a_id);

  const batTeam = getTeamInfo(match, batTeamId);
  const bowlTeam = getTeamInfo(match, bowlTeamId);
  const striker = findPlayerInfo(state, strikerId);
  const nonStriker = findPlayerInfo(state, nonStrikerId);
  const bowler = findPlayerInfo(state, bowlerId);

  const newInnings = rebuildInningsDerived(
    {
      id: Date.now(),
      match_id: match.id,
      innings_number: targetNum,
      batting_team_id: batTeamId,
      bowling_team_id: bowlTeamId,
      batting_team_name: batTeam.name,
      batting_team_code: batTeam.code,
      bowling_team_name: bowlTeam.name,
      bowling_team_code: bowlTeam.code,
      total_runs: 0,
      total_wickets: 0,
      legal_balls: 0,
      extras_total: 0,
      wides: 0,
      no_balls: 0,
      byes: 0,
      leg_byes: 0,
      striker_id: Number(strikerId),
      striker_name: striker?.name || 'Striker',
      non_striker_id: Number(nonStrikerId),
      non_striker_name: nonStriker?.name || 'Non-striker',
      current_bowler_id: Number(bowlerId),
      current_bowler_name: bowler?.name || 'Bowler',
      target_runs: targetRuns,
      is_completed: false,
      all_out: false,
      _raw_balls: [],
    },
    match.overs
  );

  const idx = state.innings.findIndex((i) => Number(i.innings_number) === targetNum);
  if (idx >= 0) {
    state.innings[idx] = newInnings;
  } else {
    state.innings.push(newInnings);
  }
  match.status = 'Live';
  state.active_innings = getActiveInnings(state);
  return state;
}

export function applyRecordBallOffline(cachedState, payload) {
  const state = clone(cachedState);
  const match = state.match;
  const active = state.innings?.find((i) => !i.is_completed);
  if (!active) return state;

  hydrateRawBalls(active);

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

  const prevStrikerId = Number(active.striker_id);
  const prevNonStrikerId = Number(active.non_striker_id);
  const prevBowlerId = Number(active.current_bowler_id);
  const prevStrikerName = active.striker_name || findPlayerInfo(state, prevStrikerId)?.name || 'Batter';
  const prevNonStrikerName =
    active.non_striker_name || findPlayerInfo(state, prevNonStrikerId)?.name || 'Batter';
  const prevBowlerName =
    active.current_bowler_name || findPlayerInfo(state, prevBowlerId)?.name || 'Bowler';

  let batRuns = Math.max(0, Number(runsOffBat) || 0);
  let extras = 0;
  let isLegalDelivery = true;
  if (extraType === 'wide') {
    isLegalDelivery = false;
    extras = 1 + Math.max(0, Number(extraRuns) || 0);
    batRuns = 0;
    active.wides = (Number(active.wides) || 0) + extras;
  } else if (extraType === 'no_ball') {
    isLegalDelivery = false;
    extras = 1 + Math.max(0, Number(extraRuns) || 0);
    active.no_balls = (Number(active.no_balls) || 0) + 1;
    if (extraRuns > 0) active.byes = (Number(active.byes) || 0) + Number(extraRuns);
  } else if (extraType === 'bye') {
    extras = Math.max(1, Number(extraRuns) || batRuns || 1);
    batRuns = 0;
    active.byes = (Number(active.byes) || 0) + extras;
  } else if (extraType === 'leg_bye') {
    extras = Math.max(1, Number(extraRuns) || batRuns || 1);
    batRuns = 0;
    active.leg_byes = (Number(active.leg_byes) || 0) + extras;
  }

  const currentLegalBalls = Number(active.legal_balls) || 0;
  const overNumber = Math.floor(currentLegalBalls / 6);
  const ballInOver = (currentLegalBalls % 6) + 1;
  const resolvedDismissedId = isWicket ? Number(dismissedPlayerId || prevStrikerId) : null;
  const dismissedInfo = resolvedDismissedId ? findPlayerInfo(state, resolvedDismissedId) : null;
  const fielderInfo = fielderId ? findPlayerInfo(state, fielderId) : null;

  let commentaryText = `${batRuns} ${batRuns === 1 ? 'run' : 'runs'}`;
  if (isWicket) {
    commentaryText = `WICKET! ${dismissedInfo?.name || prevStrikerName} (${(
      wicketType || 'out'
    ).replace('_', ' ')}) off ${prevBowlerName}`;
  } else if (extraType === 'wide') {
    commentaryText = `Wide ball by ${prevBowlerName}`;
  } else if (extraType === 'no_ball') {
    commentaryText = `No ball by ${prevBowlerName}`;
  } else if (extraType === 'bye') {
    commentaryText = `${extras} bye${extras > 1 ? 's' : ''}`;
  } else if (extraType === 'leg_bye') {
    commentaryText = `${extras} leg bye${extras > 1 ? 's' : ''}`;
  } else if (batRuns === 6) {
    commentaryText = `SIX! ${prevStrikerName} launches ${prevBowlerName}`;
  } else if (batRuns === 4) {
    commentaryText = `4 runs! Crisp boundary by ${prevStrikerName}`;
  } else if (batRuns === 0) {
    commentaryText = 'Dot ball';
  }

  const nextSeq = (active._raw_balls?.length || 0) + 1;
  active._raw_balls.push({
    id: Date.now() + Math.random(),
    match_id: match.id,
    innings_id: active.id,
    ball_sequence: nextSeq,
    over_number: overNumber,
    ball_in_over: ballInOver,
    batsman_id: prevStrikerId,
    batsman_name: prevStrikerName,
    non_striker_id: prevNonStrikerId,
    non_striker_name: prevNonStrikerName,
    bowler_id: prevBowlerId,
    bowler_name: prevBowlerName,
    runs_off_bat: batRuns,
    extras,
    extra_type: extraType,
    is_legal_delivery: isLegalDelivery,
    is_four: batRuns === 4,
    is_six: batRuns === 6,
    is_wicket: Boolean(isWicket),
    wicket_type: isWicket ? wicketType || 'bowled' : null,
    dismissed_player_id: resolvedDismissedId,
    dismissed_player_name: dismissedInfo?.name || null,
    fielder_id: fielderId ? Number(fielderId) : null,
    fielder_name: fielderInfo?.name || null,
    prev_striker_id: prevStrikerId,
    prev_non_striker_id: prevNonStrikerId,
    prev_bowler_id: prevBowlerId,
    commentary_text: commentaryText,
  });

  active.total_runs = (Number(active.total_runs) || 0) + batRuns + extras;
  active.extras_total = (Number(active.extras_total) || 0) + extras;
  if (isWicket) active.total_wickets = (Number(active.total_wickets) || 0) + 1;
  if (isLegalDelivery) active.legal_balls = currentLegalBalls + 1;

  let nextStriker = prevStrikerId;
  let nextNonStriker = prevNonStrikerId;
  let runningRuns = batRuns;
  if (extraType === 'bye' || extraType === 'leg_bye') runningRuns = extras;
  else if (extraType === 'wide') runningRuns = Math.max(0, extras - 1);
  else if (extraType === 'no_ball') runningRuns = batRuns + Math.max(0, Number(extraRuns) || 0);

  if (runningRuns % 2 === 1) [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];

  if (isWicket) {
    const replacement = nextBatterId ? Number(nextBatterId) : null;
    if (resolvedDismissedId === nextStriker) nextStriker = replacement;
    else if (resolvedDismissedId === nextNonStriker) nextNonStriker = replacement;
  }

  const overCompleted = isLegalDelivery && active.legal_balls > 0 && active.legal_balls % 6 === 0;
  if (overCompleted) [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];

  active.striker_id = nextStriker;
  active.striker_name = nextStriker ? findPlayerInfo(state, nextStriker)?.name || null : null;
  active.non_striker_id = nextNonStriker;
  active.non_striker_name = nextNonStriker
    ? findPlayerInfo(state, nextNonStriker)?.name || null
    : null;

  const isTeamA = Number(active.batting_team_id) === Number(match.team_a_id);
  const xiCount = (isTeamA ? state.playing_xi?.team_a : state.playing_xi?.team_b)?.length || 0;
  const squadCount = (isTeamA ? state.squads?.team_a : state.squads?.team_b)?.length || 11;
  const teamSize = xiCount > 0 ? xiCount : squadCount;
  const maxWickets = Math.min(10, Math.max(1, teamSize - 1));

  const isAllOut = active.total_wickets >= maxWickets;
  const oversFinished = active.legal_balls >= (Number(match.overs) || 20) * 6;
  const targetReached =
    active.target_runs !== null && active.total_runs >= Number(active.target_runs);

  active.all_out = isAllOut;
  active.is_completed = Boolean(isAllOut || oversFinished || targetReached);

function finalizeSecondInningsOutcomeOffline(state, maxWickets = 10) {
  const match = state.match;
  const inn1 = state.innings?.[0];
  const inn2 = state.innings?.[1];
  if (!inn1 || !inn2 || !inn2.is_completed) return;

  const runs1 = Number(inn1.total_runs) || 0;
  const runs2 = Number(inn2.total_runs) || 0;

  if (runs2 > runs1) {
    const margin = Math.max(1, maxWickets - (Number(inn2.total_wickets) || 0));
    match.status = 'Completed';
    match.winner_team_id = inn2.batting_team_id;
    match.result_type = 'wickets';
    match.result_margin = margin;
    match.result_summary = `${inn2.batting_team_name} won by ${margin} ${
      margin === 1 ? 'wicket' : 'wickets'
    }`;
  } else if (runs1 > runs2) {
    const margin = runs1 - runs2;
    match.status = 'Completed';
    match.winner_team_id = inn1.batting_team_id;
    match.result_type = 'runs';
    match.result_margin = margin;
    match.result_summary = `${inn1.batting_team_name} won by ${margin} ${
      margin === 1 ? 'run' : 'runs'
    }`;
  } else {
    // Compulsory chase: equal score means chasing team fell 1 run short of target; bowling team wins
    match.status = 'Completed';
    match.winner_team_id = inn1.batting_team_id;
    match.result_type = 'runs';
    match.result_margin = 1;
    match.result_summary = `${inn1.batting_team_name} won (target ${
      runs1 + 1
    } not chased · 1 run short)`;
  }
}

  if (active.is_completed && Number(active.innings_number) === 2 && state.innings[0]) {
    finalizeSecondInningsOutcomeOffline(state, maxWickets);
  }

  rebuildInningsDerived(active, match.overs);
  state.active_innings = getActiveInnings(state);
  state.event_meta = {
    overCompleted,
    inningsCompleted: active.is_completed,
    targetReached,
    isAllOut,
  };
  return state;
}

export function applyUndoBallOffline(cachedState) {
  const state = clone(cachedState);
  const inningsList = state.innings || [];
  for (let i = inningsList.length - 1; i >= 0; i -= 1) {
    const inn = inningsList[i];
    hydrateRawBalls(inn);
    if (inn._raw_balls.length > 0) {
      const last = inn._raw_balls.pop();
      const totalDelta = (Number(last.runs_off_bat) || 0) + (Number(last.extras) || 0);
      inn.total_runs = Math.max(0, (Number(inn.total_runs) || 0) - totalDelta);
      inn.extras_total = Math.max(0, (Number(inn.extras_total) || 0) - (Number(last.extras) || 0));
      if (last.is_wicket) inn.total_wickets = Math.max(0, (Number(inn.total_wickets) || 0) - 1);
      if (last.is_legal_delivery) inn.legal_balls = Math.max(0, (Number(inn.legal_balls) || 0) - 1);
      if (last.extra_type === 'wide') inn.wides = Math.max(0, (Number(inn.wides) || 0) - (Number(last.extras) || 0));
      if (last.extra_type === 'no_ball') {
        inn.no_balls = Math.max(0, (Number(inn.no_balls) || 0) - 1);
        if ((Number(last.extras) || 0) > 1) inn.byes = Math.max(0, (Number(inn.byes) || 0) - (last.extras - 1));
      }
      if (last.extra_type === 'bye') inn.byes = Math.max(0, (Number(inn.byes) || 0) - (Number(last.extras) || 0));
      if (last.extra_type === 'leg_bye') inn.leg_byes = Math.max(0, (Number(inn.leg_byes) || 0) - (Number(last.extras) || 0));

      inn.striker_id = last.prev_striker_id;
      inn.striker_name = findPlayerInfo(state, last.prev_striker_id)?.name || null;
      inn.non_striker_id = last.prev_non_striker_id;
      inn.non_striker_name = findPlayerInfo(state, last.prev_non_striker_id)?.name || null;
      inn.current_bowler_id = last.prev_bowler_id;
      inn.current_bowler_name = findPlayerInfo(state, last.prev_bowler_id)?.name || null;
      inn.is_completed = false;
      inn.all_out = false;
      state.match.status = 'Live';
      state.match.winner_team_id = null;
      state.match.result_summary = null;
      state.match.man_of_the_match = null;
      rebuildInningsDerived(inn, state.match.overs);
      break;
    }
  }
  state.active_innings = getActiveInnings(state);
  return state;
}

export function applyChangeBowlerOffline(cachedState, bowlerId) {
  const state = clone(cachedState);
  const active = state.innings?.find((i) => !i.is_completed);
  if (active) {
    active.current_bowler_id = Number(bowlerId);
    active.current_bowler_name = findPlayerInfo(state, bowlerId)?.name || 'Bowler';
    rebuildInningsDerived(active, state.match.overs);
    state.active_innings = getActiveInnings(state);
  }
  return state;
}

export function applySetBattersOffline(cachedState, { strikerId, nonStrikerId }) {
  const state = clone(cachedState);
  const active = state.innings?.find((i) => !i.is_completed);
  if (active) {
    if (strikerId !== undefined) {
      active.striker_id = Number(strikerId);
      active.striker_name = findPlayerInfo(state, strikerId)?.name || 'Batter';
    }
    if (nonStrikerId !== undefined) {
      active.non_striker_id = Number(nonStrikerId);
      active.non_striker_name = findPlayerInfo(state, nonStrikerId)?.name || 'Batter';
    }
    rebuildInningsDerived(active, state.match.overs);
    state.active_innings = getActiveInnings(state);
  }
  return state;
}

export function applySwapStrikeOffline(cachedState) {
  const state = clone(cachedState);
  const active = state.innings?.find((i) => !i.is_completed);
  if (active) {
    [active.striker_id, active.non_striker_id] = [active.non_striker_id, active.striker_id];
    [active.striker_name, active.non_striker_name] = [active.non_striker_name, active.striker_name];
    rebuildInningsDerived(active, state.match.overs);
    state.active_innings = getActiveInnings(state);
  }
  return state;
}

export function applyEndInningsOffline(cachedState) {
  const state = clone(cachedState);
  const active = state.innings?.find((i) => !i.is_completed);
  if (active) {
    active.is_completed = true;
    if (Number(active.innings_number) === 2 && state.innings[0]) {
      const isTeamA = Number(active.batting_team_id) === Number(state.match.team_a_id);
      const xiCount = (isTeamA ? state.playing_xi?.team_a : state.playing_xi?.team_b)?.length || 0;
      const squadCount = (isTeamA ? state.squads?.team_a : state.squads?.team_b)?.length || 11;
      const teamSize = xiCount > 0 ? xiCount : squadCount;
      const maxWickets = Math.min(10, Math.max(1, teamSize - 1));
      finalizeSecondInningsOutcomeOffline(state, maxWickets);
    }
    state.active_innings = getActiveInnings(state);
  }
  return state;
}

export function applyTossAndXIOffline(cachedTossXI, payload) {
  const next = clone(cachedTossXI);
  const { tossWinnerId, tossDecision, teamAPlayerIds = [], teamBPlayerIds = [] } = payload;
  next.match.toss_winner_id = Number(tossWinnerId);
  next.match.toss_decision = tossDecision;
  next.match.toss_winner_name =
    Number(tossWinnerId) === Number(next.match.team_a_id)
      ? next.match.team_a_name
      : next.match.team_b_name;

  const mapPlayer = (pid, teamId, order) => {
    const pool =
      Number(teamId) === Number(next.match.team_a_id) ? next.teamAPlayers : next.teamBPlayers;
    const found = (pool || []).find((p) => Number(p.id) === Number(pid));
    return {
      match_id: next.match.id,
      team_id: Number(teamId),
      player_id: Number(pid),
      batting_order: order,
      name: found?.name || 'Player',
      jersey_number: found?.jersey_number || 0,
      role: found?.role || 'Batsman',
    };
  };

  next.playingXI = [
    ...teamAPlayerIds.map((pid, idx) => mapPlayer(pid, next.match.team_a_id, idx + 1)),
    ...teamBPlayerIds.map((pid, idx) => mapPlayer(pid, next.match.team_b_id, idx + 1)),
  ];
  return next;
}
