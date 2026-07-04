const express = require('express');
const router = express.Router();
const BookingController = require('../controllers/BookingController');
const authRoutes = require('./auth');
const adminRoutes = require('./admin');
const clientRoutes = require('./client');

// Public route redirects
router.get('/', (req, res) => {
  res.redirect('/book');
});

// Public booking engine
router.get('/book', BookingController.showPublicBooking);
router.post('/book', BookingController.processPublicBooking);

// Sub-routes mounting
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/client', clientRoutes);

// Global catch-all 404 handler
router.use((req, res, next) => {
  const err = new Error('Page Not Found');
  err.status = 404;
  next(err);
});

module.exports = router;
