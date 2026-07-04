const prisma = require('../config/prisma');

class UserRepository {
  async findById(id) {
    return prisma.user.findUnique({
      where: { id }
    });
  }

  async findByEmail(email) {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() }
    });
  }

  async create(data) {
    return prisma.user.create({
      data: {
        ...data,
        email: data.email.toLowerCase().trim()
      }
    });
  }

  async update(id, data) {
    return prisma.user.update({
      where: { id },
      data: {
        ...data,
        email: data.email ? data.email.toLowerCase().trim() : undefined
      }
    });
  }

  async delete(id) {
    return prisma.user.delete({
      where: { id }
    });
  }

  async findMany({ search = '', role = '', isActive, page = 1, limit = 10 } = {}) {
    const where = {};

    if (search) {
      where.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } }
      ];
    }

    if (role) {
      where.role = role;
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.user.count({ where })
    ]);

    return {
      users,
      total,
      pages: Math.ceil(total / limit)
    };
  }

  async countTotal() {
    return prisma.user.count();
  }

  async countActive() {
    return prisma.user.count({
      where: { isActive: true }
    });
  }

  async countEmployees() {
    return prisma.user.count({
      where: { role: 'Employee', isActive: true }
    });
  }
}

module.exports = new UserRepository();
