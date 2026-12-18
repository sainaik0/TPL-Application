import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyStartInningsOffline,
  applyRecordBallOffline,
  applyUndoBallOffline,
  applyTossAndXIOffline,
} from '../src/utils/offlineScoringEngine.js';

function createSampleMatchState() {
  return {
    match: {
      id: 1,
      match_number: 1,
      team_a_id: 10,
      team_a_name: 'Tal Titans',
      team_a_code: 'TT',
      team_b_id: 20,
      team_b_name: 'Hill Hawks',
      team_b_code: 'HH',
      overs: 20,
      status: 'Upcoming',
    },
    playing_xi: {
      team_a: [
        { player_id: 101, name: 'Aarav Patil', role: 'Batsman' },
        { player_id: 102, name: 'Rohan More', role: 'Wicketkeeper' },
        { player_id: 103, name: 'Karan Joshi', role: 'All-rounder' },
      ],
      team_b: [
        { player_id: 201, name: 'Omkar Gaikwad', role: 'Bowler' },
        { player_id: 202, name: 'Suraj Chavan', role: 'All-rounder' },
      ],
    },
    squads: { team_a: [], team_b: [] },
    innings: [],
    active_innings: null,
  };
}

test('offline scoring engine handles start innings, runs, wicket, and undo accurately', () => {
  let state = createSampleMatchState();
  state = applyStartInningsOffline(state, {
    inningsNumber: 1,
    battingTeamId: 10,
    strikerId: 101,
    nonStrikerId: 102,
    bowlerId: 201,
  });

  assert.equal(state.match.status, 'Live');
  assert.equal(state.active_innings.striker_id, 101);

  // Record 4 runs
  state = applyRecordBallOffline(state, { runsOffBat: 4, extraType: 'none' });
  assert.equal(state.active_innings.total_runs, 4);
  assert.equal(state.active_innings.overs_display, '0.1');
  assert.equal(state.active_innings.striker_id, 101);

  // Record 1 run (rotates strike)
  state = applyRecordBallOffline(state, { runsOffBat: 1, extraType: 'none' });
  assert.equal(state.active_innings.total_runs, 5);
  assert.equal(state.active_innings.overs_display, '0.2');
  assert.equal(state.active_innings.striker_id, 102);

  // Record wide (does not increment legal balls)
  state = applyRecordBallOffline(state, { runsOffBat: 0, extraType: 'wide', extraRuns: 0 });
  assert.equal(state.active_innings.total_runs, 6);
  assert.equal(state.active_innings.legal_balls, 2);

  // Record wicket with incoming batter 103
  state = applyRecordBallOffline(state, {
    runsOffBat: 0,
    extraType: 'none',
    isWicket: true,
    wicketType: 'bowled',
    nextBatterId: 103,
  });
  assert.equal(state.active_innings.total_wickets, 1);
  assert.equal(state.active_innings.striker_id, 103);

  // Undo wicket restores previous striker 102 and 0 wickets
  state = applyUndoBallOffline(state);
  assert.equal(state.active_innings.total_wickets, 0);
  assert.equal(state.active_innings.striker_id, 102);
  assert.equal(state.active_innings.legal_balls, 2);
});

test('applyTossAndXIOffline updates toss and playing XI locally', () => {
  const cachedToss = {
    match: {
      id: 1,
      team_a_id: 10,
      team_a_name: 'Tal Titans',
      team_b_id: 20,
      team_b_name: 'Hill Hawks',
    },
    teamAPlayers: [{ id: 101, name: 'Aarav Patil', jersey_number: 7, role: 'Batsman' }],
    teamBPlayers: [{ id: 201, name: 'Omkar Gaikwad', jersey_number: 11, role: 'Bowler' }],
    playingXI: [],
  };

  const updated = applyTossAndXIOffline(cachedToss, {
    tossWinnerId: 10,
    tossDecision: 'bat',
    teamAPlayerIds: [101],
    teamBPlayerIds: [201],
  });

  assert.equal(updated.match.toss_winner_name, 'Tal Titans');
  assert.equal(updated.match.toss_decision, 'bat');
  assert.equal(updated.playingXI.length, 2);
});

test('compulsory chase rule awards win to bowling team when 2nd innings finishes 1 run short of target', () => {
  let state = {
    match: {
      id: 99,
      overs: 1,
      status: 'Upcoming',
      team_a_id: 10,
      team_a_name: 'Tal Titans',
      team_a_code: 'TT',
      team_b_id: 20,
      team_b_name: 'Konkan Kings',
      team_b_code: 'KK',
    },
    playing_xi: {
      team_a: [
        { player_id: 101, name: 'A Batter 1' },
        { player_id: 102, name: 'A Batter 2' },
        { player_id: 103, name: 'A Bowler 1' },
      ],
      team_b: [
        { player_id: 201, name: 'B Batter 1' },
        { player_id: 202, name: 'B Batter 2' },
        { player_id: 203, name: 'B Bowler 1' },
      ],
    },
    squads: { team_a: [], team_b: [] },
    innings: [],
  };

  state = applyStartInningsOffline(state, {
    inningsNumber: 1,
    battingTeamId: 10,
    strikerId: 101,
    nonStrikerId: 102,
    bowlerId: 203,
  });

  for (let i = 0; i < 6; i += 1) {
    state = applyRecordBallOffline(state, { runsOffBat: 1, extraType: 'none' });
  }
  assert.equal(state.innings[0].total_runs, 6);

  state = applyStartInningsOffline(state, {
    inningsNumber: 2,
    battingTeamId: 20,
    strikerId: 201,
    nonStrikerId: 202,
    bowlerId: 103,
  });

  for (let i = 0; i < 6; i += 1) {
    state = applyRecordBallOffline(state, { runsOffBat: 1, extraType: 'none' });
  }

  assert.equal(state.innings[1].total_runs, 6);
  assert.equal(state.match.status, 'Completed');
  assert.equal(state.match.winner_team_id, 10);
  assert.equal(state.match.result_type, 'runs');
  assert.equal(state.match.result_margin, 1);
  assert.match(state.match.result_summary, /not chased/i);
});
