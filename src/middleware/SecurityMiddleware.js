const rateLimit = require('express-rate-limit');
const crypto = require('crypto');

// Basic rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 login attempts per windowMs
  message: 'Too many login attempts, please try again after 15 minutes',
  standardHeaders: true,
  legacyHeaders: false
});

const generalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 300, // Limit each IP to 300 requests per minute
  message: 'Too many requests, please slow down',
  standardHeaders: true,
  legacyHeaders: false
});

// Custom Double-Submit Cookie CSRF Middleware
const csrfProtection = (req, res, next) => {
  // Exclude GET, HEAD, OPTIONS from token validation
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    let token = req.cookies.csrfToken;
    if (!token) {
      token = crypto.randomBytes(24).toString('hex');
      res.cookie('csrfToken', token, {
        httpOnly: false, // Must be accessible if frontend scripts need to read it, but EJS form reads from res.locals.csrfToken
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
      });
    }
    req.csrfToken = () => token;
    res.locals.csrfToken = token;
    return next();
  }

  // Validate state-changing requests
  const cookieToken = req.cookies.csrfToken;
  const bodyToken = req.body._csrf || req.query._csrf || (req.headers['x-csrf-token'] || req.headers['x-xsrf-token']);

  if (!cookieToken || !bodyToken || cookieToken !== bodyToken) {
    return res.status(403).render('error', {
      layout: 'layouts/auth',
      title: 'Action Forbidden',
      error: 'Security token mismatch. Please try again.',
      settings: res.locals.settings || { system_name: 'Booking System', primary_color: '#6f42c1', font_family: 'Inter', button_style: 'default', card_radius: '8px' }
    });
  }

  next();
};

module.exports = {
  authLimiter,
  generalLimiter,
  csrfProtection
};
