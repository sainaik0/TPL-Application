const scoringService = require('../services/scoringService');
const {
  emitMatchUpdate,
  emitMatchStatusChanged,
  emitPointsUpdate,
} = require('../sockets/scoreSocket');

function emitCompletionEventsIfNeeded(matchId, state) {
  const meta = state?.event_meta;
  if (meta?.matchCompleted || meta?.matchReopened) {
    emitMatchStatusChanged({ matchId: Number(matchId), status: state.match.status });
    if (meta.tournamentId && meta.standings) {
      emitPointsUpdate(meta.tournamentId, meta.standings);
    }
  }
}

async function getMatchState(req, res, next) {
  try {
    const state = await scoringService.getFullMatchState(req.params.matchId);
    if (!state) {
      return res.status(404).json({ message: 'Match not found.' });
    }
    res.json(state);
  } catch (err) {
    next(err);
  }
}

async function startInnings(req, res, next) {
  try {
    const state = await scoringService.startInnings(req.params.matchId, req.body);
    emitMatchUpdate(req.params.matchId, state);
    emitMatchStatusChanged({ matchId: Number(req.params.matchId), status: 'Live' });
    res.json(state);
  } catch (err) {
    next(err);
  }
}

async function recordBall(req, res, next) {
  try {
    const state = await scoringService.recordBall(req.params.matchId, req.body);
    emitMatchUpdate(req.params.matchId, state);
    emitCompletionEventsIfNeeded(req.params.matchId, state);
    res.json(state);
  } catch (err) {
    next(err);
  }
}

async function undoBall(req, res, next) {
  try {
    const state = await scoringService.undoLastBall(req.params.matchId);
    emitMatchUpdate(req.params.matchId, state);
    emitCompletionEventsIfNeeded(req.params.matchId, state);
    res.json(state);
  } catch (err) {
    next(err);
  }
}

async function changeBowler(req, res, next) {
  try {
    const { bowlerId } = req.body;
    if (!bowlerId) {
      return res.status(400).json({ message: 'Please select a bowler.' });
    }
    const state = await scoringService.changeBowler(req.params.matchId, Number(bowlerId));
    emitMatchUpdate(req.params.matchId, state);
    res.json(state);
  } catch (err) {
    next(err);
  }
}

async function setBatters(req, res, next) {
  try {
    const state = await scoringService.setBatters(req.params.matchId, req.body);
    emitMatchUpdate(req.params.matchId, state);
    res.json(state);
  } catch (err) {
    next(err);
  }
}

async function swapStrike(req, res, next) {
  try {
    const state = await scoringService.swapStrike(req.params.matchId);
    emitMatchUpdate(req.params.matchId, state);
    res.json(state);
  } catch (err) {
    next(err);
  }
}

async function endInnings(req, res, next) {
  try {
    const state = await scoringService.endInnings(req.params.matchId);
    emitMatchUpdate(req.params.matchId, state);
    emitCompletionEventsIfNeeded(req.params.matchId, state);
    res.json(state);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMatchState,
  startInnings,
  recordBall,
  undoBall,
  changeBowler,
  setBatters,
  swapStrike,
  endInnings,
};
