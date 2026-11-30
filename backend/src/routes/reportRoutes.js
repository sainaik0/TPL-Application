const express = require('express');
const reportController = require('../controllers/reportController');
const { protectAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/points-table', reportController.getPointsTable);
router.post('/points-table/recalculate', protectAdmin, reportController.recalculatePoints);
router.get('/statistics', reportController.getStatistics);

router.get('/export/scorecard/:matchId', protectAdmin, reportController.exportMatchScorecardPdf);
router.get('/export/tournament-summary', protectAdmin, reportController.exportTournamentSummaryPdf);
router.get('/export/points-table', protectAdmin, reportController.exportPointsTableExcel);
router.get('/export/player-stats', protectAdmin, reportController.exportPlayerStatsExcel);

module.exports = router;
