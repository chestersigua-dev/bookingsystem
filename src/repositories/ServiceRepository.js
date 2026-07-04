const prisma = require('../config/prisma');

class ServiceRepository {
  async findById(id) {
    return prisma.service.findUnique({
      where: { id },
      include: { employee: true }
    });
  }

  async create(data) {
    return prisma.service.create({
      data
    });
  }

  async update(id, data) {
    return prisma.service.update({
      where: { id },
      data
    });
  }

  async delete(id) {
    return prisma.service.delete({
      where: { id }
    });
  }

  async findMany({ search = '', employeeId = '', isActive, page = 1, limit = 10, sortBy = 'serviceName', sortOrder = 'asc' } = {}) {
    const where = {};

    if (search) {
      where.OR = [
        { serviceName: { contains: search } },
        { description: { contains: search } }
      ];
    }

    if (employeeId) {
      where.employeeId = employeeId;
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const skip = (page - 1) * limit;

    const [services, total] = await Promise.all([
      prisma.service.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: { employee: true }
      }),
      prisma.service.count({ where })
    ]);

    return {
      services,
      total,
      pages: Math.ceil(total / limit)
    };
  }

  async listAllActive() {
    return prisma.service.findMany({
      where: { isActive: true },
      orderBy: { serviceName: 'asc' },
      include: { employee: true }
    });
  }

  async countTotal() {
    return prisma.service.count();
  }
}

module.exports = new ServiceRepository();
