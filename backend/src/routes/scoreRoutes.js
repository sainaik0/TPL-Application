const express = require('express');
const scoreController = require('../controllers/scoreController');
const { protectAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/:matchId', scoreController.getMatchState);

router.post('/:matchId/start-innings', protectAdmin, scoreController.startInnings);
router.post('/:matchId/ball', protectAdmin, scoreController.recordBall);
router.post('/:matchId/undo', protectAdmin, scoreController.undoBall);
router.put('/:matchId/bowler', protectAdmin, scoreController.changeBowler);
router.put('/:matchId/batters', protectAdmin, scoreController.setBatters);
router.post('/:matchId/swap-strike', protectAdmin, scoreController.swapStrike);
router.post('/:matchId/end-innings', protectAdmin, scoreController.endInnings);

module.exports = router;
