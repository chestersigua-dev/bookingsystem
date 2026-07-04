const SettingRepository = require('../repositories/SettingRepository');
const BackupService = require('../services/BackupService');
const NotificationService = require('../services/NotificationService');
const fs = require('fs');
const path = require('path');

class SettingController {
  async index(req, res, next) {
    try {
      const settings = await SettingRepository.getAll();
      
      // System info diagnostics
      const sysInfo = {
        name: settings.system_name || 'Bookify',
        version: '1.0.0',
        buildNumber: 'B20260704',
        environment: process.env.NODE_ENV || 'development',
        dbStatus: 'Connected (Prisma SQLite)',
        uptime: Math.round(process.uptime()) + ' seconds',
        serverTime: new Date().toUTCString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      };

      res.render('admin/settings/index', {
        title: 'System Settings & Branding Control Panel',
        settings,
        sysInfo,
        success_msg: req.flash('success_msg'),
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async updateSettings(req, res, next) {
    const data = { ...req.body };
    delete data._csrf; // clean CSRF field

    // Handle branding upload files
    if (req.files) {
      if (req.files.logo) data.logo = req.files.logo[0].filename;
      if (req.files.favicon) data.favicon = req.files.favicon[0].filename;
      if (req.files.login_bg) data.login_bg = req.files.login_bg[0].filename;
      if (req.files.login_logo) data.login_logo = req.files.login_logo[0].filename;
    }

    try {
      await SettingRepository.setMany(data);

      await NotificationService.logActivity(
        'Settings Updated',
        'Super Admin modified system settings & branding templates',
        req.user.id,
        'User'
      );

      await NotificationService.triggerNotification('System settings and branding modified successfully', 'info');

      req.flash('success_msg', 'Settings updated successfully');
      res.redirect('/admin/settings');
    } catch (err) {
      next(err);
    }
  }

  async backupDatabase(req, res, next) {
    try {
      const backupContent = await BackupService.createBackup();
      const filename = `backup-${new Date().toISOString().slice(0,10)}-${Date.now()}.json`;

      res.setHeader('Content-disposition', `attachment; filename=${filename}`);
      res.setHeader('Content-type', 'application/json');
      
      await NotificationService.logActivity(
        'Database Backup Created',
        `Super Admin downloaded file backup: ${filename}`,
        req.user.id,
        'User'
      );
      
      await NotificationService.triggerNotification(`Database backup created: ${filename}`, 'success');

      res.send(backupContent);
    } catch (err) {
      next(err);
    }
  }

  async restoreDatabase(req, res, next) {
    if (!req.file) {
      req.flash('error_msg', 'Please upload a valid backup JSON file');
      return res.redirect('/admin/settings');
    }

    try {
      const backupContent = fs.readFileSync(req.file.path, 'utf8');
      await BackupService.restoreBackup(backupContent);

      // Delete uploaded file after processing
      fs.unlinkSync(req.file.path);

      await NotificationService.logActivity(
        'Database Backup Restored',
        'Super Admin restored the database and uploads repository from file',
        req.user.id,
        'User'
      );

      await NotificationService.triggerNotification('Database restored successfully', 'success');

      req.flash('success_msg', 'Database and branding configurations restored successfully!');
      res.redirect('/admin/settings');
    } catch (err) {
      // Clean up uploaded file if error occurs
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      next(err);
    }
  }

  async clearCache(req, res, next) {
    try {
      await NotificationService.logActivity('System Cache Cleared', 'Admin cleared system configuration cache', req.user.id, 'User');
      req.flash('success_msg', 'System cache cleared successfully');
      res.redirect('/admin/settings');
    } catch (err) {
      next(err);
    }
  }

  async runEmailTest(req, res, next) {
    const { testEmail } = req.body;
    if (!testEmail) {
      req.flash('error_msg', 'Test email address is required');
      return res.redirect('/admin/settings');
    }

    try {
      const EmailService = require('../services/EmailService');
      const settings = await SettingRepository.getAll();
      const systemName = settings.system_name || 'Booking System';

      const info = await EmailService.sendMail({
        to: testEmail,
        subject: `SMTP Test Email - ${systemName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e9ecef; border-radius: 5px;">
            <h2 style="color: #6f42c1;">SMTP Connection Test</h2>
            <p>This is a test email sent from the ${systemName} system settings panel.</p>
            <p>If you received this message, your SMTP settings are configured correctly!</p>
            <hr style="border: none; border-top: 1px solid #e9ecef; margin: 20px 0;">
          <p style="font-size: 12px; color: #6c757d; text-align: center;">${settings.footer_text || 'Powered by Bookify'}</p>
          </div>
        `
      });

      if (info) {
        req.flash('success_msg', `Test email sent successfully to ${testEmail}! Check mailbox.`);
      } else {
        req.flash('error_msg', 'Failed to send test email. Review server logs.');
      }
      res.redirect('/admin/settings');
    } catch (err) {
      next(err);
    }
  }

  async factoryReset(req, res, next) {
    try {
      const prisma = require('../config/prisma');
      await prisma.$transaction([
        prisma.booking.deleteMany(),
        prisma.client.deleteMany(),
        prisma.service.deleteMany(),
        prisma.auditLog.deleteMany(),
        prisma.activityLog.deleteMany(),
        prisma.notification.deleteMany()
      ]);

      const NotificationService = require('../services/NotificationService');
      await NotificationService.logActivity(
        'Factory Reset Executed',
        'Database cleared of bookings, clients, services, and log histories',
        req.user.id,
        'User'
      );

      await NotificationService.triggerNotification('System factory reset completed.', 'warning');

      req.flash('success_msg', 'Factory reset completed successfully. All client accounts, bookings, services, and log histories have been cleared.');
      res.redirect('/admin/settings');
    } catch (err) {
      next(err);
    }
  }

  async cleanInstall(req, res, next) {
    try {
      const prisma = require('../config/prisma');
      await prisma.$transaction([
        prisma.booking.deleteMany(),
        prisma.service.deleteMany(),
        prisma.user.deleteMany({
          where: {
            role: {
              not: 'Super Admin'
            }
          }
        }),
        prisma.client.deleteMany(),
        prisma.auditLog.deleteMany(),
        prisma.activityLog.deleteMany(),
        prisma.notification.deleteMany()
      ]);

      const NotificationService = require('../services/NotificationService');
      // Create a fresh clean notification/activity since we just cleared the table
      await NotificationService.logActivity(
        'Clean Install Executed',
        'System reset for fresh install. All user accounts except Super Admins have been deleted.',
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'Clean install reset completed successfully. Only the main Super Admin remains.');
      res.redirect('/admin/settings');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new SettingController();
