const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const flash = require('connect-flash');
const morgan = require('morgan');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const SecurityMiddleware = require('./middleware/SecurityMiddleware');
const AuthMiddleware = require('./middleware/AuthMiddleware');
const errorHandler = require('./middleware/ErrorHandler');
const routes = require('./routes');
const prisma = require('./config/prisma');
const SettingRepository = require('./repositories/SettingRepository');
const NotificationService = require('./services/NotificationService');

const app = express();

// ----------------------------------------------------
// GLOBAL SECURITY MIDDLEWARES
// ----------------------------------------------------
app.use(cors());

// Configure Helmet (Disable CSP to allow CDN fonts/scripts and EJS inline ChartJS scripts without hashes)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  })
);

app.use(SecurityMiddleware.generalLimiter);

// ----------------------------------------------------
// BODY PARSERS & SESSIONS
// ----------------------------------------------------
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan('dev'));

// Static Folders
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use(express.static(path.join(__dirname, 'public')));

// Configure Express Session (used for Flash alerts)
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'secret-key-change-this',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 30 * 60 * 1000 // 30 minutes
    }
  })
);

app.use(flash());

// ----------------------------------------------------
// EJS VIEW ENGINE CONFIGURATION
// ----------------------------------------------------
const expressLayouts = require('express-ejs-layouts');
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(expressLayouts);
app.set('layout', 'layouts/admin'); // Default layout is admin layout

// ----------------------------------------------------
// DYNAMIC SYSTEMS SETTINGS MIDDLEWARE
// ----------------------------------------------------
app.use(async (req, res, next) => {
  try {
    const settings = await SettingRepository.getAll();
    res.locals.settings = settings;
    res.locals.success_msg = req.flash('success_msg');
    res.locals.error_msg = req.flash('error_msg');
    res.locals.currentPath = req.path;
    next();
  } catch (error) {
    next(error);
  }
});

// CSRF Protection & Token injection
app.use(SecurityMiddleware.csrfProtection);

// Deserialize User from JWT cookies (req.user & res.locals.user)
app.use(AuthMiddleware.deserializeUser);

// ----------------------------------------------------
// INTERNAL NOTIFICATION FEED ENDPOINTS
// ----------------------------------------------------
app.get('/admin/notifications', AuthMiddleware.requireAuth, async (req, res, next) => {
  try {
    const data = await NotificationService.getUnreadNotifications(5);
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

app.post('/admin/notifications/read-all', AuthMiddleware.requireAuth, async (req, res, next) => {
  try {
    await NotificationService.markAllAsRead();
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update' });
  }
});

// ----------------------------------------------------
// MOUNT APPLICATION ROUTES
// ----------------------------------------------------
app.use(routes);

// Central error handler
app.use(errorHandler);

module.exports = app;
