const { query } = require('../config/database');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const Team = require('../models/Team');
const Player = require('../models/Player');
const Innings = require('../models/Innings');
const { ballsToOvers, calculateRunRate } = require('../utils/nrrCalculator');
const { recalculatePointsTable } = require('../services/pointsTableService');
const scoringService = require('../services/scoringService');
const { emitMatchStatusChanged, emitPointsUpdate } = require('../sockets/scoreSocket');

async function attachInningsToMatches(matches) {
  if (!matches.length) return [];
  const ids = matches.map((m) => m.id);
  const placeholders = ids.map(() => '?').join(',');
  const inningsRows = await query(
    `SELECT i.*,
            bt.name AS batting_team_name, bt.short_code AS batting_team_code,
            bw.name AS bowling_team_name, bw.short_code AS bowling_team_code
     FROM innings i
     INNER JOIN teams bt ON bt.id = i.batting_team_id
     INNER JOIN teams bw ON bw.id = i.bowling_team_id
     WHERE i.match_id IN (${placeholders})
     ORDER BY i.match_id ASC, i.innings_number ASC`,
    ids
  );

  const byMatch = new Map();
  for (const row of inningsRows) {
    if (!byMatch.has(row.match_id)) byMatch.set(row.match_id, []);
    byMatch.get(row.match_id).push({
      ...row,
      overs_display: ballsToOvers(row.legal_balls),
      run_rate: calculateRunRate(row.total_runs, row.legal_balls),
    });
  }

  return matches.map((m) => ({
    ...m,
    innings: byMatch.get(m.id) || [],
  }));
}

async function list(req, res, next) {
  try {
    const tournamentId = req.query.tournamentId ? Number(req.query.tournamentId) : null;
    const status = req.query.status || null;
    const matches = await Match.findAll({ tournamentId, status });
    const enriched = await attachInningsToMatches(matches);
    res.json({ matches: enriched });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }
    const [enriched] = await attachInningsToMatches([match]);
    const playingXI = await Match.getPlayingXI(match.id);
    res.json({ match: enriched, playingXI });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { tournamentId, matchNumber, teamAId, teamBId, matchDate, matchTime, venue, overs, status } = req.body;
    let resolvedTournamentId = tournamentId ? Number(tournamentId) : null;
    let defaultOvers = 20;

    if (!resolvedTournamentId) {
      const active = await Tournament.findActive();
      resolvedTournamentId = active?.id || null;
      if (active) defaultOvers = active.overs_per_innings;
    } else {
      const tr = await Tournament.findById(resolvedTournamentId);
      if (tr) defaultOvers = tr.overs_per_innings;
    }

    if (!resolvedTournamentId) {
      return res.status(400).json({ message: 'Please create a tournament first.' });
    }
    if (!teamAId || !teamBId || !matchDate || !matchTime || !venue) {
      return res.status(400).json({ message: 'Teams, date, time, and venue are required.' });
    }
    if (Number(teamAId) === Number(teamBId)) {
      return res.status(400).json({ message: 'Team A and Team B must be different teams.' });
    }

    const match = await Match.create({
      tournamentId: resolvedTournamentId,
      matchNumber: matchNumber ? Number(matchNumber) : null,
      teamAId: Number(teamAId),
      teamBId: Number(teamBId),
      matchDate,
      matchTime: String(matchTime).trim(),
      venue: String(venue).trim(),
      overs: Number(overs) || defaultOvers,
      status: status || 'Upcoming',
    });

    emitMatchStatusChanged({ matchId: match.id, status: match.status });
    res.status(201).json({ match });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const existing = await Match.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Match not found.' });
    }
    const { tournamentId, matchNumber, teamAId, teamBId, matchDate, matchTime, venue, overs, status } = req.body;
    const nextA = teamAId ? Number(teamAId) : existing.team_a_id;
    const nextB = teamBId ? Number(teamBId) : existing.team_b_id;
    if (nextA === nextB) {
      return res.status(400).json({ message: 'Team A and Team B must be different teams.' });
    }

    const match = await Match.update(req.params.id, {
      tournamentId: tournamentId ? Number(tournamentId) : existing.tournament_id,
      matchNumber: matchNumber ? Number(matchNumber) : existing.match_number,
      teamAId: nextA,
      teamBId: nextB,
      matchDate: matchDate ?? existing.match_date,
      matchTime: matchTime !== undefined ? String(matchTime).trim() : existing.match_time,
      venue: venue !== undefined ? String(venue).trim() : existing.venue,
      overs: overs ? Number(overs) : existing.overs,
      status: status ?? existing.status,
    });

    emitMatchStatusChanged({ matchId: match.id, status: match.status });
    res.json({ match });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const existing = await Match.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Match not found.' });
    }
    await Match.remove(req.params.id);
    const standings = await recalculatePointsTable(existing.tournament_id);
    emitPointsUpdate(existing.tournament_id, standings);
    emitMatchStatusChanged({ matchId: existing.id, deleted: true });
    res.json({ message: 'Fixture deleted.' });
  } catch (err) {
    next(err);
  }
}

async function getTossAndXI(req, res, next) {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }
    const [playingXI, teamAPlayers, teamBPlayers] = await Promise.all([
      Match.getPlayingXI(match.id),
      Player.findAll({ teamId: match.team_a_id }),
      Player.findAll({ teamId: match.team_b_id }),
    ]);
    res.json({
      match,
      playingXI,
      teamAPlayers,
      teamBPlayers,
    });
  } catch (err) {
    next(err);
  }
}

async function saveTossAndXI(req, res, next) {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }
    const { tossWinnerId, tossDecision, teamAPlayerIds = [], teamBPlayerIds = [] } = req.body;

    if (!tossWinnerId || !tossDecision) {
      return res.status(400).json({ message: 'Toss winner and decision are required.' });
    }
    if (teamAPlayerIds.length > 11 || teamBPlayerIds.length > 11) {
      return res.status(400).json({ message: 'You can select up to 11 players per team.' });
    }

    await Match.updateToss(match.id, {
      tossWinnerId: Number(tossWinnerId),
      tossDecision,
    });

    const entries = [
      ...teamAPlayerIds.map((pid, idx) => ({
        teamId: match.team_a_id,
        playerId: Number(pid),
        battingOrder: idx + 1,
      })),
      ...teamBPlayerIds.map((pid, idx) => ({
        teamId: match.team_b_id,
        playerId: Number(pid),
        battingOrder: idx + 1,
      })),
    ];

    const playingXI = await Match.setPlayingXI(match.id, entries);
    const updatedMatch = await Match.findById(match.id);
    emitMatchStatusChanged({ matchId: match.id, status: updatedMatch.status });

    res.json({ match: updatedMatch, playingXI });
  } catch (err) {
    next(err);
  }
}

async function declareResult(req, res, next) {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    const {
      winnerTeamId = null,
      resultMargin = null,
      resultType = 'runs',
      manOfTheMatchPlayerId = null,
      manOfTheMatch = null,
    } = req.body;

    const inningsList = await Innings.findByMatchId(match.id);
    const inn1 = inningsList.find((i) => Number(i.innings_number) === 1);
    const inn2 = inningsList.find((i) => Number(i.innings_number) === 2);

    let status = 'Completed';
    let resolvedWinnerId = winnerTeamId ? Number(winnerTeamId) : null;
    let resolvedMargin = resultMargin !== null && resultMargin !== '' ? Number(resultMargin) : null;
    let resolvedType = resultType;

    // Compulsory chase rule: if 2nd innings fails to chase target (runs2 === runs1), bowling team wins
    if (
      resolvedType === 'tie' &&
      inn1 &&
      inn2 &&
      Number(inn1.total_runs) === Number(inn2.total_runs)
    ) {
      resolvedType = 'runs';
      resolvedWinnerId = Number(inn1.batting_team_id);
      resolvedMargin = 1;
    }

    let summary = '';
    if (resolvedType === 'no_result') {
      status = 'No Result';
      resolvedWinnerId = null;
      resolvedMargin = null;
      summary = 'Match abandoned / No result';
    } else if (resolvedType === 'tie') {
      resolvedWinnerId = null;
      resolvedMargin = null;
      summary = 'Match tied';
    } else {
      if (!resolvedWinnerId) {
        return res.status(400).json({ message: 'Please select the winning team.' });
      }
      const winnerName =
        resolvedWinnerId === Number(match.team_a_id) ? match.team_a_name : match.team_b_name;
      if (resolvedType === 'super_over') {
        summary = `${winnerName} won via Super Over`;
      } else if (
        resolvedType === 'runs' &&
        inn1 &&
        inn2 &&
        Number(inn1.total_runs) === Number(inn2.total_runs) &&
        Number(resolvedWinnerId) === Number(inn1.batting_team_id)
      ) {
        resolvedMargin = 1;
        summary = `${winnerName} won (target ${Number(inn1.total_runs) + 1} not chased · 1 run short)`;
      } else {
        const unit = resolvedType === 'wickets' ? 'wickets' : 'runs';
        summary =
          resolvedMargin !== null
            ? `${winnerName} won by ${resolvedMargin} ${unit}`
            : `${winnerName} won`;
      }
    }

    const autoMotm =
      resolvedType === 'no_result'
        ? null
        : await scoringService.computeMatchMotm(match.id, resolvedWinnerId);

    let resolvedMotm = autoMotm?.name || null;
    let resolvedMotmPlayerId = autoMotm?.player_id || null;

    if (resolvedType !== 'no_result' && manOfTheMatchPlayerId) {
      const selectedPlayer = await Player.findById(manOfTheMatchPlayerId);
      if (selectedPlayer) {
        resolvedMotm = selectedPlayer.name;
        resolvedMotmPlayerId = selectedPlayer.id;
      }
    } else if (resolvedType !== 'no_result' && manOfTheMatch && !resolvedMotm) {
      resolvedMotm = String(manOfTheMatch).trim();
    }

    await query(
      `UPDATE matches
       SET status = ?, winner_team_id = ?, result_margin = ?, result_type = ?,
           result_summary = ?, man_of_the_match = ?, man_of_the_match_player_id = ?
       WHERE id = ?`,
      [
        status,
        resolvedWinnerId,
        resolvedMargin,
        resolvedType,
        summary,
        resolvedMotm,
        resolvedMotmPlayerId,
        match.id,
      ]
    );

    await query('UPDATE innings SET is_completed = TRUE WHERE match_id = ?', [match.id]);

    const standings = await recalculatePointsTable(match.tournament_id);
    const updatedMatch = await Match.findById(match.id);
    emitPointsUpdate(match.tournament_id, standings);
    emitMatchStatusChanged({ matchId: match.id, status });

    res.json({ match: updatedMatch, standings, auto_motm: autoMotm });
  } catch (err) {
    next(err);
  }
}

async function buildSummaryData(tournamentIdParam = null) {
  const activeTournament = tournamentIdParam
    ? await Tournament.findById(tournamentIdParam)
    : await Tournament.findActive();

  const tid = activeTournament?.id || null;
  const [teams, players, allMatches] = await Promise.all([
    Team.findAll({ tournamentId: tid }),
    Player.findAll({ tournamentId: tid }),
    Match.findAll({ tournamentId: tid }),
  ]);

  const enrichedMatches = await attachInningsToMatches(allMatches);

  const liveMatches = enrichedMatches.filter((m) => m.status === 'Live');
  const upcomingMatches = enrichedMatches.filter((m) => m.status === 'Upcoming');
  const completedMatches = enrichedMatches
    .filter((m) => m.status === 'Completed' || m.status === 'No Result')
    .sort((a, b) => b.match_number - a.match_number || b.id - a.id);

  return {
    activeTournament,
    counts: {
      teams: teams.length,
      players: players.length,
      matches: enrichedMatches.length,
      played: completedMatches.length,
      upcoming: upcomingMatches.length,
      live: liveMatches.length,
    },
    liveMatches,
    recentResults: completedMatches.slice(0, 5),
    upcomingMatches: upcomingMatches.slice(0, 8),
  };
}

async function getDashboardSummary(req, res, next) {
  try {
    const tid = req.query.tournamentId ? Number(req.query.tournamentId) : null;
    const summary = await buildSummaryData(tid);
    res.json(summary);
  } catch (err) {
    next(err);
  }
}

async function getPublicSummary(req, res, next) {
  try {
    const tid = req.query.tournamentId ? Number(req.query.tournamentId) : null;
    const summary = await buildSummaryData(tid);
    res.json(summary);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  getTossAndXI,
  saveTossAndXI,
  declareResult,
  getDashboardSummary,
  getPublicSummary,
};
