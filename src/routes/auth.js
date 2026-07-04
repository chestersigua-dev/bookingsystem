const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/AuthController');
const AuthMiddleware = require('../middleware/AuthMiddleware');
const SecurityMiddleware = require('../middleware/SecurityMiddleware');

router.get('/login', AuthController.showLogin);
router.post('/login', SecurityMiddleware.authLimiter, AuthController.login);
router.get('/logout', AuthController.logout);

router.get('/forgot-password', AuthController.showForgotPassword);
router.post('/forgot-password', SecurityMiddleware.authLimiter, AuthController.forgotPassword);

router.get('/reset-password', AuthController.showResetPassword);
router.post('/reset-password', AuthController.resetPassword);

// Password change for forced change or user settings
router.get('/change-password', AuthMiddleware.requireAuth, AuthController.showChangePassword);
router.post('/change-password', AuthMiddleware.requireAuth, AuthController.changePassword);

module.exports = router;
