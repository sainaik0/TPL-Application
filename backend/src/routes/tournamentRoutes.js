const express = require('express');
const tournamentController = require('../controllers/tournamentController');
const { protectAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', tournamentController.list);
router.get('/:id', tournamentController.getById);
router.post('/', protectAdmin, tournamentController.create);
router.put('/:id', protectAdmin, tournamentController.update);
router.delete('/:id', protectAdmin, tournamentController.remove);

module.exports = router;
