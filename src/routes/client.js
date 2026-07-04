const express = require('express');
const router = express.Router();
const ClientController = require('../controllers/ClientController');
const AuthMiddleware = require('../middleware/AuthMiddleware');
const upload = require('../middleware/UploadMiddleware');

// Apply auth lock and verify role is Client
router.use(AuthMiddleware.requireAuth);
router.use(AuthMiddleware.requireRole(['Client']));

router.get('/portal', ClientController.portalDashboard);
router.get('/profile', ClientController.clientProfilePage);
router.post('/profile', upload.single('photo'), ClientController.clientUpdateProfile);

module.exports = router;
