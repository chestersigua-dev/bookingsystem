const express = require('express');
const router = express.Router();

const DashboardController = require('../controllers/DashboardController');
const UserController = require('../controllers/UserController');
const ClientController = require('../controllers/ClientController');
const ServiceController = require('../controllers/ServiceController');
const BookingController = require('../controllers/BookingController');
const SettingController = require('../controllers/SettingController');
const ReportController = require('../controllers/ReportController');

const AuthMiddleware = require('../middleware/AuthMiddleware');
const upload = require('../middleware/UploadMiddleware');

// Secure all admin routes with authentication
router.use(AuthMiddleware.requireAuth);

// Restrict to admins and employees (role checks)
router.use(AuthMiddleware.requireRole(['Super Admin', 'Administrator', 'Employee']));

// ----------------------------------------------------
// DASHBOARD & ANALYTICS
// ----------------------------------------------------
router.get('/dashboard', DashboardController.index);
router.get('/analytics/clients', AuthMiddleware.requirePermission('manage_reports'), DashboardController.clientAnalytics);
router.get('/analytics/services', AuthMiddleware.requirePermission('manage_reports'), DashboardController.serviceAnalytics);
router.get('/analytics/employees', AuthMiddleware.requirePermission('manage_reports'), DashboardController.employeeAnalytics);
router.get('/analytics/logins', AuthMiddleware.requirePermission('manage_reports'), DashboardController.loginAnalytics);

// ----------------------------------------------------
// USERS CRUD (Super Admin & Administrator only)
// ----------------------------------------------------
router.get('/users', AuthMiddleware.requirePermission('manage_users'), UserController.list);
router.get('/users/create', AuthMiddleware.requirePermission('manage_users'), UserController.showCreate);
router.post('/users/create', AuthMiddleware.requirePermission('manage_users'), upload.single('photo'), UserController.create);
router.get('/users/edit/:id', AuthMiddleware.requirePermission('manage_users'), UserController.showEdit);
router.post('/users/edit/:id', AuthMiddleware.requirePermission('manage_users'), upload.single('photo'), UserController.update);
router.post('/users/toggle/:id', AuthMiddleware.requirePermission('manage_users'), UserController.toggleStatus);
router.post('/users/delete/:id', AuthMiddleware.requirePermission('manage_users'), UserController.delete);

// Personal Profile page
router.get('/profile', UserController.profile);
router.post('/profile', upload.single('photo'), UserController.updateProfile);

// ----------------------------------------------------
// CLIENTS CRUD
// ----------------------------------------------------
router.get('/clients', AuthMiddleware.requirePermission('manage_clients'), ClientController.list);
router.get('/clients/create', AuthMiddleware.requirePermission('manage_clients'), ClientController.showCreate);
router.post('/clients/create', AuthMiddleware.requirePermission('manage_clients'), upload.single('photo'), ClientController.create);
router.get('/clients/edit/:id', AuthMiddleware.requirePermission('manage_clients'), ClientController.showEdit);
router.post('/clients/edit/:id', AuthMiddleware.requirePermission('manage_clients'), upload.single('photo'), ClientController.update);
router.post('/clients/toggle/:id', AuthMiddleware.requirePermission('manage_clients'), ClientController.toggleStatus);
router.post('/clients/delete/:id', AuthMiddleware.requirePermission('manage_clients'), ClientController.delete);
router.get('/clients/profile/:id', AuthMiddleware.requirePermission('manage_clients'), ClientController.profile);

// ----------------------------------------------------
// SERVICES CRUD
// ----------------------------------------------------
router.get('/services', AuthMiddleware.requirePermission('manage_services'), ServiceController.list);
router.get('/services/create', AuthMiddleware.requirePermission('manage_services'), ServiceController.showCreate);
router.post('/services/create', AuthMiddleware.requirePermission('manage_services'), ServiceController.create);
router.get('/services/edit/:id', AuthMiddleware.requirePermission('manage_services'), ServiceController.showEdit);
router.post('/services/edit/:id', AuthMiddleware.requirePermission('manage_services'), ServiceController.update);
router.post('/services/toggle/:id', AuthMiddleware.requirePermission('manage_services'), ServiceController.toggleStatus);
router.post('/services/delete/:id', AuthMiddleware.requirePermission('manage_services'), ServiceController.delete);

// ----------------------------------------------------
// BOOKINGS CRUD
// ----------------------------------------------------
router.get('/bookings', AuthMiddleware.requirePermission('manage_bookings'), BookingController.list);
router.get('/bookings/create', AuthMiddleware.requirePermission('manage_bookings'), BookingController.showCreate);
router.post('/bookings/create', AuthMiddleware.requirePermission('manage_bookings'), BookingController.create);
router.get('/bookings/edit/:id', AuthMiddleware.requirePermission('manage_bookings'), BookingController.showEdit);
router.post('/bookings/edit/:id', AuthMiddleware.requirePermission('manage_bookings'), BookingController.update);
router.post('/bookings/status/:id', AuthMiddleware.requirePermission('manage_bookings'), BookingController.updateStatus);

// ----------------------------------------------------
// SYSTEM SETTINGS & BACKUPS (Super Admin only)
// ----------------------------------------------------
router.get('/settings', AuthMiddleware.requireRole(['Super Admin']), SettingController.index);
router.post('/settings', AuthMiddleware.requireRole(['Super Admin']), upload.fields([
  { name: 'logo', maxCount: 1 },
  { name: 'favicon', maxCount: 1 },
  { name: 'login_bg', maxCount: 1 },
  { name: 'login_logo', maxCount: 1 }
]), SettingController.updateSettings);

router.get('/settings/backup', AuthMiddleware.requireRole(['Super Admin']), SettingController.backupDatabase);
router.post('/settings/restore', AuthMiddleware.requireRole(['Super Admin']), upload.single('backupFile'), SettingController.restoreDatabase);
router.post('/settings/clear-cache', AuthMiddleware.requireRole(['Super Admin']), SettingController.clearCache);
router.post('/settings/factory-reset', AuthMiddleware.requireRole(['Super Admin']), SettingController.factoryReset);
router.post('/settings/clean-install', AuthMiddleware.requireRole(['Super Admin']), SettingController.cleanInstall);


// ----------------------------------------------------
// ANALYTICAL REPORTS & DATA EXPORTS
// ----------------------------------------------------
router.get('/reports', AuthMiddleware.requirePermission('manage_reports'), ReportController.index);
router.get('/reports/generate', AuthMiddleware.requirePermission('manage_reports'), ReportController.generateReport);

module.exports = router;
