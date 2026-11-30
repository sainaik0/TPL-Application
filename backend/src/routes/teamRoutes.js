const express = require('express');
const teamController = require('../controllers/teamController');
const { protectAdmin } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', teamController.list);
router.get('/:id', teamController.getById);
router.post('/', protectAdmin, upload.single('logo'), teamController.create);
router.put('/:id', protectAdmin, upload.single('logo'), teamController.update);
router.delete('/:id', protectAdmin, teamController.remove);

module.exports = router;
