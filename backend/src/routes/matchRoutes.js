const express = require('express');
const matchController = require('../controllers/matchController');
const { protectAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/public/summary', matchController.getPublicSummary);
router.get('/admin/dashboard', protectAdmin, matchController.getDashboardSummary);

router.get('/', matchController.list);
router.get('/:id', matchController.getById);
router.get('/:id/toss-xi', protectAdmin, matchController.getTossAndXI);

router.post('/', protectAdmin, matchController.create);
router.put('/:id', protectAdmin, matchController.update);
router.put('/:id/toss-xi', protectAdmin, matchController.saveTossAndXI);
router.post('/:id/result', protectAdmin, matchController.declareResult);
router.delete('/:id', protectAdmin, matchController.remove);

module.exports = router;
