const prisma = require('../config/prisma');

class AuditLogRepository {
  async create(data) {
    const now = new Date();
    const loginDate = now.toISOString().split('T')[0];
    const loginTime = now.toTimeString().split(' ')[0];

    // Avoid foreign key violations for client accounts since they are not in the User table
    const userId = data.role === 'Client' ? null : (data.userId || null);

    return prisma.auditLog.create({
      data: {
        userId,
        email: data.email,
        role: data.role || 'Guest',
        ipAddress: data.ipAddress || '',
        browser: data.browser || '',
        operatingSystem: data.operatingSystem || '',
        device: data.device || '',
        loginDate,
        loginTime,
        status: data.status || 'Success',
        logoutTime: null
      }
    });
  }

  async recordLogout(userId, email) {
    // Record logout time for the latest login of this user or client
    const latestLog = await prisma.auditLog.findFirst({
      where: {
        OR: [
          { userId: userId || undefined },
          { email: email || undefined }
        ]
      },
      orderBy: { createdAt: 'desc' }
    });

    if (latestLog) {
      const now = new Date();
      const logoutTime = now.toTimeString().split(' ')[0];
      return prisma.auditLog.update({
        where: { id: latestLog.id },
        data: { logoutTime }
      });
    }
  }

  async findMany({ search = '', status = '', page = 1, limit = 10 } = {}) {
    const where = {};

    if (search) {
      where.OR = [
        { email: { contains: search } },
        { role: { contains: search } },
        { ipAddress: { contains: search } },
        { browser: { contains: search } },
        { operatingSystem: { contains: search } },
        { device: { contains: search } }
      ];
    }

    if (status) {
      where.status = status;
    }

    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { user: true }
      }),
      prisma.auditLog.count({ where })
    ]);

    return {
      logs,
      total,
      pages: Math.ceil(total / limit)
    };
  }

  async getRecentLogins(limit = 10) {
    return prisma.auditLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { user: true }
    });
  }

  async getFailedCount() {
    return prisma.auditLog.count({
      where: { status: 'Failed' }
    });
  }

  async getHourlyHeatmap() {
    const logs = await prisma.auditLog.findMany({
      where: { status: 'Success' },
      select: { loginTime: true }
    });

    const hours = Array(24).fill(0);
    logs.forEach(log => {
      if (!log.loginTime) return;
      const hour = parseInt(log.loginTime.split(':')[0], 10);
      if (!isNaN(hour) && hour >= 0 && hour < 24) {
        hours[hour]++;
      }
    });

    return hours;
  }
}

module.exports = new AuditLogRepository();
