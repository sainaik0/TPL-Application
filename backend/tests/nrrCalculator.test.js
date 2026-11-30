const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ballsToOvers,
  effectiveBallsForNRR,
  calculateRunRate,
  calculateNRR,
  formatNRR,
  computeTeamStandings,
} = require('../src/utils/nrrCalculator');

test('ballsToOvers formats legal deliveries accurately', () => {
  assert.equal(ballsToOvers(0), '0.0');
  assert.equal(ballsToOvers(4), '0.4');
  assert.equal(ballsToOvers(6), '1.0');
  assert.equal(ballsToOvers(28), '4.4');
  assert.equal(ballsToOvers(120), '20.0');
});

test('effectiveBallsForNRR uses full allotted overs when team is all out', () => {
  assert.equal(effectiveBallsForNRR(92, 20, true), 120);
  assert.equal(effectiveBallsForNRR(92, 20, false), 92);
});

test('calculateRunRate and NRR calculate cricket rates accurately', () => {
  assert.equal(calculateRunRate(43, 28), '9.21');
  const nrr = calculateNRR(184, 120, 160, 120);
  assert.equal(nrr, 1.2);
  assert.equal(formatNRR(nrr), '+1.200');
  assert.equal(formatNRR(-0.093), '-0.093');
});

test('computeTeamStandings ranks teams by points then NRR', () => {
  const teams = [
    { id: 1, name: 'Tal Titans', short_code: 'TT', logo_url: null, badge_color: '#1E4E8C' },
    { id: 2, name: 'Riverside Royals', short_code: 'RR', logo_url: null, badge_color: '#B82828' },
  ];
  const matches = [
    {
      id: 10,
      team_a_id: 1,
      team_b_id: 2,
      overs: 20,
      status: 'Completed',
      winner_team_id: 1,
      result_type: 'runs',
    },
  ];
  const innings = [
    { match_id: 10, batting_team_id: 1, bowling_team_id: 2, total_runs: 184, legal_balls: 120, all_out: 0 },
    { match_id: 10, batting_team_id: 2, bowling_team_id: 1, total_runs: 160, legal_balls: 120, all_out: 0 },
  ];

  const standings = computeTeamStandings(teams, matches, innings);
  assert.equal(standings.length, 2);
  assert.equal(standings[0].team_id, 1);
  assert.equal(standings[0].points, 2);
  assert.equal(standings[0].nrr, 1.2);
  assert.equal(standings[1].team_id, 2);
  assert.equal(standings[1].points, 0);
  assert.equal(standings[1].nrr, -1.2);
});
