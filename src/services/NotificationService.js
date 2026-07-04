const prisma = require('../config/prisma');
const logger = require('../helpers/logger');

class NotificationService {
  async logActivity(action, details, userId = null, userType = 'Public') {
    try {
      // Avoid foreign key violations for client or public actions since they are not in the User table
      const cleanUserId = userType === 'Client' || userType === 'Public' ? null : userId;
      
      const activity = await prisma.activityLog.create({
        data: {
          action,
          details,
          userId: cleanUserId,
          userType
        }
      });
      logger.info(`Activity Logged: ${action} - ${details}`);
      return activity;
    } catch (e) {
      logger.error('Failed to log activity:', e);
    }
  }

  async triggerNotification(message, type = 'info') {
    try {
      const notification = await prisma.notification.create({
        data: {
          message,
          type,
          read: false
        }
      });
      logger.info(`Notification Triggered: [${type.toUpperCase()}] ${message}`);
      return notification;
    } catch (e) {
      logger.error('Failed to trigger notification:', e);
    }
  }

  async getRecentActivities(limit = 10) {
    return prisma.activityLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { firstName: true, lastName: true, role: true }
        }
      }
    });
  }

  async getUnreadNotifications(limit = 5) {
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        orderBy: { createdAt: 'desc' },
        take: limit
      }),
      prisma.notification.count({
        where: { read: false }
      })
    ]);

    return {
      notifications,
      unreadCount
    };
  }

  async markAllAsRead() {
    return prisma.notification.updateMany({
      where: { read: false },
      data: { read: true }
    });
  }

  async markAsRead(id) {
    return prisma.notification.update({
      where: { id },
      data: { read: true }
    });
  }
}

module.exports = new NotificationService();
