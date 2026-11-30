const express = require('express');
const playerController = require('../controllers/playerController');
const { protectAdmin } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', playerController.list);
router.get('/:id', playerController.getById);
router.post('/', protectAdmin, upload.single('photo'), playerController.create);
router.put('/:id', protectAdmin, upload.single('photo'), playerController.update);
router.delete('/:id', protectAdmin, playerController.remove);

module.exports = router;
