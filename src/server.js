const app = require('./app');
const DbService = require('./services/DbService');
const logger = require('./helpers/logger');

const PORT = process.env.PORT || 3000;

async function startServer() {
  logger.info('====================================================');
  logger.info('   ANTIGRAVITY SYSTEM STARTUP DIAGNOSTICS');
  logger.info('====================================================');
  logger.info(`Node version: ${process.version}`);
  logger.info(`Platform: ${process.platform}`);
  logger.info(`Process ID: ${process.pid}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  
  // Verify mandatory environment variables
  if (!process.env.DATABASE_URL) {
    logger.warn('Warning: DATABASE_URL environment variable is missing. Falling back to default SQLite database file.');
  }

  try {
    // 1. Initialize Database Tables and Seeder programmatically on startup
    await DbService.initializeDatabase();

    // 2. Start listening
    app.listen(PORT, () => {
      logger.info('====================================================');
      logger.info(`   Server is now running on PORT ${PORT}`);
      logger.info(`   Local Access URL: http://localhost:${PORT}`);
      logger.info(`   Public Booking:   http://localhost:${PORT}/book`);
      logger.info(`   Admin Login:      http://localhost:${PORT}/auth/login`);
      logger.info('====================================================');
    });
  } catch (error) {
    logger.error('CRITICAL: Server crashed during initialization:', error);
    process.exit(1);
  }
}

// Global unhandled promise rejection handler
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Promise Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception thrown:', error);
  process.exit(1);
});

startServer();
