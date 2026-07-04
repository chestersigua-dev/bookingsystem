const logger = require('../helpers/logger');

const errorHandler = (err, req, res, next) => {
  logger.error('App Error Handler Catched:', err);

  const statusCode = err.status || 500;
  const message = err.message || 'An unexpected error occurred';

  if (req.xhr || req.headers.accept.indexOf('json') > -1) {
    return res.status(statusCode).json({
      error: message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }

  // Render EJS error page
  res.status(statusCode).render('error', {
    layout: 'layouts/auth', // simple clean template for errors
    title: `Error ${statusCode}`,
    error: message,
    settings: res.locals.settings || { system_name: 'Booking System', primary_color: '#6f42c1', font_family: 'Inter', button_style: 'default', card_radius: '8px' }
  });
};

module.exports = errorHandler;
