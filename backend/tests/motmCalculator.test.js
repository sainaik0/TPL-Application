const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateManOfTheMatch } = require('../src/utils/motmCalculator');

test('calculateManOfTheMatch returns null when no player performance exists', () => {
  const result = calculateManOfTheMatch({ inningsDetails: [], balls: [], winnerTeamId: 1 });
  assert.equal(result, null);
});

test('calculateManOfTheMatch selects best performer across batting and bowling', () => {
  const inningsDetails = [
    {
      batting_team_id: 1,
      bowling_team_id: 2,
      batting_card: [
        { player_id: 101, name: 'Aarav Patil', runs: 64, balls: 36, fours: 6, sixes: 3, strike_rate: '177.8', is_out: false },
        { player_id: 102, name: 'Rohan More', runs: 22, balls: 18, fours: 2, sixes: 0, strike_rate: '122.2', is_out: true },
      ],
      bowling_card: [
        { player_id: 201, name: 'Omkar Gaikwad', wickets: 1, maidens: 0, legal_balls: 24, runs: 32, economy: '8.00' },
      ],
    },
    {
      batting_team_id: 2,
      bowling_team_id: 1,
      batting_card: [
        { player_id: 202, name: 'Suraj Chavan', runs: 45, balls: 34, fours: 4, sixes: 1, strike_rate: '132.4', is_out: true },
      ],
      bowling_card: [
        { player_id: 103, name: 'Karan Joshi', wickets: 2, maidens: 0, legal_balls: 24, runs: 20, economy: '5.00' },
      ],
    },
  ];

  const motm = calculateManOfTheMatch({
    inningsDetails,
    balls: [],
    winnerTeamId: 1,
  });

  assert.equal(motm.player_id, 101);
  assert.equal(motm.name, 'Aarav Patil');
  assert.ok(motm.summary.includes('64* (36b)'));
});

test('calculateManOfTheMatch skips player who already won MotM in an earlier match', () => {
  const inningsDetails = [
    {
      batting_team_id: 1,
      bowling_team_id: 2,
      batting_card: [
        { player_id: 101, name: 'Aarav Patil', runs: 72, balls: 40, fours: 7, sixes: 3, strike_rate: '180.0', is_out: false },
        { player_id: 102, name: 'Rohan More', runs: 38, balls: 24, fours: 4, sixes: 1, strike_rate: '158.3', is_out: true },
      ],
      bowling_card: [
        { player_id: 201, name: 'Omkar Gaikwad', wickets: 1, maidens: 0, legal_balls: 24, runs: 35, economy: '8.75' },
      ],
    },
  ];

  const motm = calculateManOfTheMatch({
    inningsDetails,
    balls: [],
    winnerTeamId: 1,
    previousMotmWinners: [{ player_id: 101, name: 'Aarav Patil' }],
  });

  assert.equal(motm.player_id, 102);
  assert.equal(motm.name, 'Rohan More');
  assert.equal(motm.is_repeat, false);
  assert.equal(motm.skipped_previous_winner, 'Aarav Patil');
});

test('calculateManOfTheMatch rewards dominant all-round or bowling spells', () => {
  const inningsDetails = [
    {
      batting_team_id: 1,
      bowling_team_id: 2,
      batting_card: [
        { player_id: 101, name: 'Batter A', runs: 32, balls: 25, fours: 3, sixes: 0, strike_rate: '128.0', is_out: true },
      ],
      bowling_card: [
        { player_id: 205, name: 'Bowler B', wickets: 4, maidens: 1, legal_balls: 24, runs: 14, economy: '3.50' },
      ],
    },
  ];

  const motm = calculateManOfTheMatch({
    inningsDetails,
    balls: [],
    winnerTeamId: 2,
  });

  assert.equal(motm.player_id, 205);
  assert.equal(motm.name, 'Bowler B');
  assert.equal(motm.summary, '4/14');
});
