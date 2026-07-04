const prisma = require('../config/prisma');

class ClientRepository {
  async findById(id) {
    return prisma.client.findUnique({
      where: { id },
      include: {
        bookings: {
          include: {
            service: true,
            employee: true
          },
          orderBy: { bookingDate: 'desc' }
        }
      }
    });
  }

  async findByEmail(email) {
    return prisma.client.findUnique({
      where: { email: email.toLowerCase().trim() }
    });
  }

  async create(data) {
    return prisma.client.create({
      data: {
        ...data,
        email: data.email.toLowerCase().trim()
      }
    });
  }

  async update(id, data) {
    return prisma.client.update({
      where: { id },
      data: {
        ...data,
        email: data.email ? data.email.toLowerCase().trim() : undefined
      }
    });
  }

  async delete(id) {
    return prisma.client.delete({
      where: { id }
    });
  }

  async findMany({ search = '', membership = '', isActive, page = 1, limit = 10 } = {}) {
    const where = {};

    if (search) {
      where.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } }
      ];
    }

    if (membership) {
      where.membership = membership;
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const skip = (page - 1) * limit;

    const [clients, total] = await Promise.all([
      prisma.client.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.client.count({ where })
    ]);

    return {
      clients,
      total,
      pages: Math.ceil(total / limit)
    };
  }

  async countTotal() {
    return prisma.client.count();
  }

  async countNewThisMonth() {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    return prisma.client.count({
      where: {
        createdAt: {
          gte: startOfMonth
        }
      }
    });
  }

  async getMembershipDistribution() {
    const clients = await prisma.client.groupBy({
      by: ['membership'],
      _count: {
        id: true
      }
    });
    return clients.map(c => ({
      membership: c.membership,
      count: c._count.id
    }));
  }
}

module.exports = new ClientRepository();
