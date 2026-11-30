const express = require('express');
const authController = require('../controllers/authController');
const { protectAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/setup-status', authController.setupStatus);
router.post('/setup', authController.registerInitialAdmin);
router.post('/login', authController.login);
router.get('/me', protectAdmin, authController.me);
router.post('/change-password', protectAdmin, authController.changePassword);

module.exports = router;
