const fs = require('fs');
const path = require('path');
const prisma = require('../config/prisma');
const logger = require('../helpers/logger');

const UPLOADS_DIR = path.join(__dirname, '../../uploads');

class BackupService {
  constructor() {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  }

  async createBackup() {
    try {
      // 1. Gather all database records
      const users = await prisma.user.findMany();
      const clients = await prisma.client.findMany();
      const services = await prisma.service.findMany();
      const bookings = await prisma.booking.findMany();
      const settings = await prisma.setting.findMany();
      const auditLogs = await prisma.auditLog.findMany();
      const notifications = await prisma.notification.findMany();
      const activityLogs = await prisma.activityLog.findMany();

      const database = {
        users,
        clients,
        services,
        bookings,
        settings,
        auditLogs,
        notifications,
        activityLogs
      };

      // 2. Gather all uploaded files (logo, favicons, avatar pictures)
      const uploads = {};
      
      const getFilesRecursively = (dir) => {
        let results = [];
        if (!fs.existsSync(dir)) return results;
        const list = fs.readdirSync(dir);
        list.forEach((file) => {
          const filePath = path.join(dir, file);
          const stat = fs.statSync(filePath);
          if (stat && stat.isDirectory()) {
            results = results.concat(getFilesRecursively(filePath));
          } else {
            results.push(filePath);
          }
        });
        return results;
      };

      const files = getFilesRecursively(UPLOADS_DIR);
      files.forEach((file) => {
        const relativePath = path.relative(UPLOADS_DIR, file);
        const fileContent = fs.readFileSync(file);
        uploads[relativePath] = fileContent.toString('base64');
      });

      // 3. Assemble complete backup package
      const backupData = {
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        database,
        uploads
      };

      return JSON.stringify(backupData, null, 2);
    } catch (error) {
      logger.error('Failed to create backup:', error);
      throw new Error('Backup creation failed: ' + error.message);
    }
  }

  async restoreBackup(backupJsonString) {
    try {
      const backupData = JSON.parse(backupJsonString);

      if (backupData.version !== '1.0.0' || !backupData.database || !backupData.uploads) {
        throw new Error('Invalid backup file format');
      }

      const { database, uploads } = backupData;

      // 1. Restore database records in proper order (dependencies first)
      await prisma.$transaction(async (tx) => {
        // Clear existing tables in reverse order of foreign keys
        await tx.activityLog.deleteMany();
        await tx.auditLog.deleteMany();
        await tx.booking.deleteMany();
        await tx.service.deleteMany();
        await tx.user.deleteMany();
        await tx.client.deleteMany();
        await tx.setting.deleteMany();
        await tx.notification.deleteMany();

        // Restore settings
        if (database.settings && database.settings.length > 0) {
          await tx.setting.createMany({ data: database.settings });
        }

        // Restore users
        if (database.users && database.users.length > 0) {
          // In prisma createMany doesn't always support relations cleanly, but plain model arrays work perfectly
          await tx.user.createMany({ data: database.users });
        }

        // Restore clients
        if (database.clients && database.clients.length > 0) {
          await tx.client.createMany({ data: database.clients });
        }

        // Restore services
        if (database.services && database.services.length > 0) {
          await tx.service.createMany({ data: database.services });
        }

        // Restore bookings
        if (database.bookings && database.bookings.length > 0) {
          // Re-convert dates from string back to Date object if needed
          const formattedBookings = database.bookings.map(b => ({
            ...b,
            bookingDate: new Date(b.bookingDate),
            createdAt: new Date(b.createdAt),
            updatedAt: new Date(b.updatedAt)
          }));
          await tx.booking.createMany({ data: formattedBookings });
        }

        // Restore audit logs
        if (database.auditLogs && database.auditLogs.length > 0) {
          const formattedAuditLogs = database.auditLogs.map(l => ({
            ...l,
            createdAt: new Date(l.createdAt)
          }));
          await tx.auditLog.createMany({ data: formattedAuditLogs });
        }

        // Restore notifications
        if (database.notifications && database.notifications.length > 0) {
          const formattedNotifications = database.notifications.map(n => ({
            ...n,
            createdAt: new Date(n.createdAt)
          }));
          await tx.notification.createMany({ data: formattedNotifications });
        }

        // Restore activities
        if (database.activityLogs && database.activityLogs.length > 0) {
          const formattedActivityLogs = database.activityLogs.map(a => ({
            ...a,
            createdAt: new Date(a.createdAt)
          }));
          await tx.activityLog.createMany({ data: formattedActivityLogs });
        }
      });

      // 2. Restore files to uploads/ directory
      // Clean uploads directory first
      const deleteFolderRecursive = (dir) => {
        if (fs.existsSync(dir)) {
          fs.readdirSync(dir).forEach((file) => {
            const curPath = path.join(dir, file);
            if (fs.lstatSync(curPath).isDirectory()) {
              deleteFolderRecursive(curPath);
            } else {
              fs.unlinkSync(curPath);
            }
          });
        }
      };
      
      deleteFolderRecursive(UPLOADS_DIR);

      // Write files back
      Object.entries(uploads).forEach(([relativePath, base64Content]) => {
        const fullPath = path.join(UPLOADS_DIR, relativePath);
        const folder = path.dirname(fullPath);
        
        if (!fs.existsSync(folder)) {
          fs.mkdirSync(folder, { recursive: true });
        }
        
        fs.writeFileSync(fullPath, Buffer.from(base64Content, 'base64'));
      });

      logger.info('Backup restored successfully.');
      return true;
    } catch (error) {
      logger.error('Failed to restore backup:', error);
      throw new Error('Restore failed: ' + error.message);
    }
  }
}

module.exports = new BackupService();
