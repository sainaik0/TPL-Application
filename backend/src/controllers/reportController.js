const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const pointsTableService = require('../services/pointsTableService');
const statisticsService = require('../services/statisticsService');
const scoringService = require('../services/scoringService');
const { emitPointsUpdate } = require('../sockets/scoreSocket');
const { formatNRR } = require('../utils/nrrCalculator');

async function resolveTournament(tournamentIdParam) {
  if (tournamentIdParam) {
    return Tournament.findById(tournamentIdParam);
  }
  return Tournament.findActive();
}

async function getPointsTable(req, res, next) {
  try {
    const tournament = await resolveTournament(req.query.tournamentId);
    if (!tournament) {
      return res.json({ tournament: null, standings: [], completedMatchesCount: 0 });
    }
    const [standings, matches] = await Promise.all([
      pointsTableService.getPointsTable(tournament.id),
      Match.findAll({ tournamentId: tournament.id }),
    ]);
    const completedMatchesCount = matches.filter(
      (m) => m.status === 'Completed' || m.status === 'No Result'
    ).length;

    res.json({
      tournament,
      standings,
      completedMatchesCount,
    });
  } catch (err) {
    next(err);
  }
}

async function recalculatePoints(req, res, next) {
  try {
    const tournament = await resolveTournament(req.body.tournamentId || req.query.tournamentId);
    if (!tournament) {
      return res.status(400).json({ message: 'No tournament found to recalculate.' });
    }
    const standings = await pointsTableService.recalculatePointsTable(tournament.id);
    emitPointsUpdate(tournament.id, standings);
    res.json({ tournament, standings });
  } catch (err) {
    next(err);
  }
}

async function getStatistics(req, res, next) {
  try {
    const tournament = await resolveTournament(req.query.tournamentId);
    if (!tournament) {
      return res.json({
        tournament: null,
        batting: [],
        bowling: [],
        summary: {
          total_runs: 0,
          total_wickets: 0,
          total_fours: 0,
          total_sixes: 0,
          top_scorer: null,
          top_wicket_taker: null,
        },
      });
    }
    const stats = await statisticsService.getTournamentStatistics(tournament.id);
    res.json({ tournament, ...stats });
  } catch (err) {
    next(err);
  }
}

async function exportMatchScorecardPdf(req, res, next) {
  try {
    const state = await scoringService.getFullMatchState(req.params.matchId);
    if (!state) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    const { match, innings } = state;
    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="tpl-match-${match.match_number}-scorecard.pdf"`
    );
    doc.pipe(res);

    doc.fillColor('#0E3B25').fontSize(18).text('TAL PREMIER LEAGUE - MATCH SCORECARD');
    doc.moveDown(0.3);
    doc
      .fillColor('#333333')
      .fontSize(12)
      .text(
        `Match ${match.match_number}: ${match.team_a_name} vs ${match.team_b_name} (${match.tournament_name} · ${match.tournament_format})`
      );
    doc.fontSize(10).fillColor('#555555').text(`Date: ${match.match_date} | Time: ${match.match_time} | Venue: ${match.venue}`);
    if (match.toss_winner_name) {
      doc.text(`Toss: ${match.toss_winner_name} won the toss and elected to ${match.toss_decision}`);
    }
    if (match.result_summary) {
      doc.moveDown(0.2).fillColor('#0E3B25').fontSize(11).text(`Result: ${match.result_summary}`);
    }
    if (match.man_of_the_match) {
      doc.fillColor('#333333').fontSize(10).text(`Man of the Match: ${match.man_of_the_match}`);
    }

    for (const inn of innings) {
      doc.moveDown(1);
      doc
        .fillColor('#0E3B25')
        .fontSize(13)
        .text(
          `${inn.innings_number === 1 ? '1st' : '2nd'} Innings: ${inn.batting_team_name} — ${inn.total_runs}/${inn.total_wickets} (${inn.overs_display} ov)`
        );
      doc.moveDown(0.3);

      doc.fillColor('#111111').fontSize(9.5).text('BATTER                          R    B   4s   6s    SR     DISMISSAL', {
        continued: false,
      });
      doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor('#CCCCCC').stroke();
      doc.moveDown(0.2);

      for (const b of inn.batting_card) {
        const name = String(b.name).slice(0, 24).padEnd(26, ' ');
        const line = `${name} ${String(b.runs).padStart(4)} ${String(b.balls).padStart(4)} ${String(b.fours).padStart(4)} ${String(b.sixes).padStart(4)} ${String(b.strike_rate).padStart(6)}   ${b.dismissal_text}`;
        doc.font('Courier').fontSize(8.8).fillColor('#222222').text(line);
      }
      doc.font('Helvetica').moveDown(0.3);
      doc
        .fontSize(9.5)
        .fillColor('#444444')
        .text(
          `Extras: ${inn.extras_total} (wd ${inn.wides}, nb ${inn.no_balls}, b ${inn.byes}, lb ${inn.leg_byes})`
        );

      if (inn.fall_of_wickets.length) {
        const fowText = inn.fall_of_wickets
          .map((f) => `${f.wicket_number}-${f.score} (${f.player_name}, ${f.overs} ov)`)
          .join(', ');
        doc.fontSize(9).text(`Fall of Wickets: ${fowText}`);
      }

      doc.moveDown(0.5);
      doc.font('Courier-Bold').fontSize(9.2).fillColor('#111111').text('BOWLER                      O     M     R     W    ECON');
      doc.font('Courier').fontSize(8.8).fillColor('#222222');
      for (const bw of inn.bowling_card) {
        const line = `${String(bw.name).slice(0, 24).padEnd(25)} ${String(bw.overs).padStart(5)} ${String(bw.maidens).padStart(5)} ${String(bw.runs).padStart(5)} ${String(bw.wickets).padStart(5)} ${String(bw.economy).padStart(7)}`;
        doc.text(line);
      }
      doc.font('Helvetica');
    }

    doc.end();
  } catch (err) {
    next(err);
  }
}

async function exportTournamentSummaryPdf(req, res, next) {
  try {
    const tournament = await resolveTournament(req.query.tournamentId);
    if (!tournament) {
      return res.status(400).json({ message: 'No tournament found to export.' });
    }

    const [standings, matches, stats] = await Promise.all([
      pointsTableService.getPointsTable(tournament.id),
      Match.findAll({ tournamentId: tournament.id }),
      statisticsService.getTournamentStatistics(tournament.id),
    ]);

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="tpl-tournament-summary-${tournament.id}.pdf"`
    );
    doc.pipe(res);

    doc.fillColor('#0E3B25').fontSize(18).text(`TAL PREMIER LEAGUE — ${tournament.name.toUpperCase()}`);
    doc.moveDown(0.3);
    doc
      .fillColor('#444444')
      .fontSize(10.5)
      .text(
        `Format: ${tournament.format} (${tournament.overs_per_innings} overs) | Dates: ${tournament.start_date} to ${tournament.end_date} | Status: ${tournament.status}`
      );

    doc.moveDown(1);
    doc.fillColor('#0E3B25').fontSize(13).text('POINTS TABLE');
    doc.moveDown(0.3);
    doc.font('Courier-Bold').fontSize(9).fillColor('#111111').text('#  TEAM                        P    W    L   NR   PTS     NRR');
    doc.font('Courier').fontSize(9).fillColor('#222222');
    standings.forEach((row, idx) => {
      const line = `${String(idx + 1).padEnd(2)} ${String(row.team_name).slice(0, 24).padEnd(26)} ${String(row.played).padStart(2)}   ${String(row.won).padStart(2)}   ${String(row.lost).padStart(2)}   ${String(row.no_result).padStart(2)}    ${String(row.points).padStart(3)}   ${formatNRR(row.nrr).padStart(7)}`;
      doc.text(line);
    });
    doc.font('Helvetica');

    doc.moveDown(1);
    doc.fillColor('#0E3B25').fontSize(13).text('TOP PERFORMERS');
    doc.moveDown(0.3);
    doc.fillColor('#222222').fontSize(10);
    if (stats.summary.top_scorer) {
      const ts = stats.summary.top_scorer;
      doc.text(`Top Run Scorer: ${ts.name} (${ts.team_name}) — ${ts.runs} runs (${ts.balls} balls, SR ${ts.strike_rate})`);
    } else {
      doc.text('Top Run Scorer: No batting data recorded yet');
    }
    if (stats.summary.top_wicket_taker) {
      const tw = stats.summary.top_wicket_taker;
      doc.text(`Top Wicket Taker: ${tw.name} (${tw.team_name}) — ${tw.wickets} wickets (Econ ${tw.economy})`);
    } else {
      doc.text('Top Wicket Taker: No bowling data recorded yet');
    }

    const completed = matches.filter((m) => m.status === 'Completed' || m.status === 'No Result');
    doc.moveDown(1);
    doc.fillColor('#0E3B25').fontSize(13).text(`MATCH RESULTS (${completed.length})`);
    doc.moveDown(0.3);
    doc.fillColor('#222222').fontSize(9.5);
    if (!completed.length) {
      doc.text('No completed matches yet.');
    } else {
      completed.forEach((m) => {
        doc.text(
          `Match ${m.match_number}: ${m.team_a_name} vs ${m.team_b_name} — ${m.result_summary || m.status}${
            m.man_of_the_match ? ` (MotM: ${m.man_of_the_match})` : ''
          }`
        );
      });
    }

    doc.end();
  } catch (err) {
    next(err);
  }
}

async function exportPointsTableExcel(req, res, next) {
  try {
    const tournament = await resolveTournament(req.query.tournamentId);
    if (!tournament) {
      return res.status(400).json({ message: 'No tournament found to export.' });
    }
    const standings = await pointsTableService.getPointsTable(tournament.id);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Points Table');

    sheet.columns = [
      { header: 'Pos', key: 'pos', width: 6 },
      { header: 'Team', key: 'team', width: 28 },
      { header: 'Played', key: 'played', width: 10 },
      { header: 'Won', key: 'won', width: 10 },
      { header: 'Lost', key: 'lost', width: 10 },
      { header: 'No Result', key: 'no_result', width: 12 },
      { header: 'Points', key: 'points', width: 10 },
      { header: 'NRR', key: 'nrr', width: 12 },
    ];

    sheet.getRow(1).font = { bold: true };
    standings.forEach((row, index) => {
      sheet.addRow({
        pos: index + 1,
        team: row.team_name,
        played: row.played,
        won: row.won,
        lost: row.lost,
        no_result: row.no_result,
        points: row.points,
        nrr: formatNRR(row.nrr),
      });
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="tpl-points-table-${tournament.id}.xlsx"`
    );
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
}

async function exportPlayerStatsExcel(req, res, next) {
  try {
    const tournament = await resolveTournament(req.query.tournamentId);
    if (!tournament) {
      return res.status(400).json({ message: 'No tournament found to export.' });
    }
    const stats = await statisticsService.getTournamentStatistics(tournament.id);

    const workbook = new ExcelJS.Workbook();
    const batSheet = workbook.addWorksheet('Batting Statistics');
    batSheet.columns = [
      { header: 'Player', key: 'name', width: 24 },
      { header: 'Team', key: 'team_name', width: 22 },
      { header: 'Role', key: 'role', width: 14 },
      { header: 'Innings', key: 'innings', width: 10 },
      { header: 'Runs', key: 'runs', width: 10 },
      { header: 'Balls', key: 'balls', width: 10 },
      { header: '4s', key: 'fours', width: 8 },
      { header: '6s', key: 'sixes', width: 8 },
      { header: 'HS', key: 'high_score', width: 8 },
      { header: 'Avg', key: 'average', width: 10 },
      { header: 'SR', key: 'strike_rate', width: 10 },
    ];
    batSheet.getRow(1).font = { bold: true };
    stats.batting.forEach((b) => batSheet.addRow(b));

    const bowlSheet = workbook.addWorksheet('Bowling Statistics');
    bowlSheet.columns = [
      { header: 'Player', key: 'name', width: 24 },
      { header: 'Team', key: 'team_name', width: 22 },
      { header: 'Innings', key: 'innings', width: 10 },
      { header: 'Overs', key: 'overs', width: 10 },
      { header: 'Runs', key: 'runs_conceded', width: 10 },
      { header: 'Wickets', key: 'wickets', width: 10 },
      { header: 'Best', key: 'best_bowling', width: 10 },
      { header: 'Econ', key: 'economy', width: 10 },
    ];
    bowlSheet.getRow(1).font = { bold: true };
    stats.bowling.forEach((bw) => bowlSheet.addRow(bw));

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="tpl-player-statistics-${tournament.id}.xlsx"`
    );
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPointsTable,
  recalculatePoints,
  getStatistics,
  exportMatchScorecardPdf,
  exportTournamentSummaryPdf,
  exportPointsTableExcel,
  exportPlayerStatsExcel,
};
