const { execSync } = require('child_process');
const prisma = require('../config/prisma');
const logger = require('../helpers/logger');

class DbService {
  async initializeDatabase() {
    logger.info('Checking database status...');

    try {
      // 1. Attempt connection
      await prisma.$connect();
      logger.info('Database connected successfully.');

      // 2. Check if tables are defined. If User count query fails, database tables don't exist yet!
      let needSeeding = false;
      try {
        const count = await prisma.user.count();
        if (count === 0) {
          needSeeding = true;
        }
      } catch (dbError) {
        logger.warn('Database tables not found. Automatically creating tables via Prisma db push...');
        
        // Run db push to sync schema.prisma with the database file
        execSync('npx prisma db push --accept-data-loss', { stdio: 'inherit' });
        logger.info('Database tables created successfully.');
        needSeeding = true;
      }

      // 3. Run seeder programmatically if database is empty
      if (needSeeding) {
        logger.info('Database is empty. Initiating self-configuration and seeder...');
        const { seedDatabase } = require('../../prisma/seed');
        await seedDatabase();
        logger.info('Self-configuring setup completed successfully!');
      } else {
        logger.info('Database tables exist and contain records. Proceeding with standard boot.');
        
        // Auto-migrate branding settings for existing database
        const SettingRepository = require('../repositories/SettingRepository');
        const currentName = await SettingRepository.get('system_name');
        if (currentName === 'Antigravity Booking') {
          logger.info('Migrating existing settings branding to Bookify and Chester Sigua copyright...');
          await SettingRepository.set('system_name', 'Bookify');
          await SettingRepository.set('system_short_name', 'Bookify');
          await SettingRepository.set('footer_text', '© 2026 Chester Sigua, Software Engineer.');
          logger.info('Branding migration complete.');
        }
      }
    } catch (error) {
      logger.error('Database connection or migration failed on startup:', error);
      throw error;
    }
  }
}

module.exports = new DbService();
