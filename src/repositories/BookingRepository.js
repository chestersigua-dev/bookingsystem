const prisma = require('../config/prisma');

class BookingRepository {
  async findById(id) {
    return prisma.booking.findUnique({
      where: { id },
      include: {
        client: true,
        service: true,
        employee: true
      }
    });
  }

  async create(data) {
    return prisma.booking.create({
      data
    });
  }

  async update(id, data) {
    return prisma.booking.update({
      where: { id },
      data,
      include: {
        client: true,
        service: true,
        employee: true
      }
    });
  }

  async findMany({ search = '', status = '', employeeId = '', clientId = '', dateFrom, dateTo, page = 1, limit = 10 } = {}) {
    const where = {};

    if (search) {
      where.OR = [
        { client: { firstName: { contains: search } } },
        { client: { lastName: { contains: search } } },
        { client: { email: { contains: search } } },
        { service: { serviceName: { contains: search } } }
      ];
    }

    if (status) {
      where.status = status;
    }

    if (employeeId) {
      where.employeeId = employeeId;
    }

    if (clientId) {
      where.clientId = clientId;
    }

    if (dateFrom || dateTo) {
      where.bookingDate = {};
      if (dateFrom) {
        where.bookingDate.gte = new Date(dateFrom);
      }
      if (dateTo) {
        where.bookingDate.lte = new Date(dateTo);
      }
    }

    const skip = (page - 1) * limit;

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        skip,
        take: limit,
        orderBy: { bookingDate: 'desc' },
        include: {
          client: true,
          service: true,
          employee: true
        }
      }),
      prisma.booking.count({ where })
    ]);

    return {
      bookings,
      total,
      pages: Math.ceil(total / limit)
    };
  }

  async countTotal() {
    return prisma.booking.count();
  }

  async countToday() {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    return prisma.booking.count({
      where: {
        bookingDate: {
          gte: startOfToday,
          lte: endOfToday
        }
      }
    });
  }

  async countUpcoming() {
    const now = new Date();
    return prisma.booking.count({
      where: {
        bookingDate: {
          gte: now
        },
        status: {
          in: ['Pending', 'Confirmed']
        }
      }
    });
  }

  async countByStatus(status) {
    return prisma.booking.count({
      where: { status }
    });
  }

  async getRevenueStats() {
    // We get all completed bookings to calculate revenue since sqlite doesn't support sum aggregate easily on relations with nested filters, we do it in code
    const completedBookings = await prisma.booking.findMany({
      where: { status: 'Completed' },
      include: { service: true }
    });

    const now = new Date();
    const startOfToday = new Date(now.setHours(0,0,0,0));
    
    // reset date helper
    const getWeekRange = () => {
      const d = new Date();
      const day = d.getDay();
      const diff = d.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
      const start = new Date(d.setDate(diff));
      start.setHours(0,0,0,0);
      return start;
    };
    
    const startOfWeek = getWeekRange();
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const startOfYear = new Date(new Date().getFullYear(), 0, 1);

    let today = 0;
    let week = 0;
    let month = 0;
    let year = 0;
    let total = 0;

    completedBookings.forEach(booking => {
      const price = booking.service.price || 0;
      const bDate = new Date(booking.bookingDate);
      
      total += price;
      if (bDate >= startOfToday) today += price;
      if (bDate >= startOfWeek) week += price;
      if (bDate >= startOfMonth) month += price;
      if (bDate >= startOfYear) year += price;
    });

    return { today, week, month, year, total };
  }

  async getPopularServices() {
    const bookings = await prisma.booking.findMany({
      include: { service: true }
    });

    const counts = {};
    bookings.forEach(b => {
      const name = b.service.serviceName;
      counts[name] = (counts[name] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  async getEmployeeStats() {
    const bookings = await prisma.booking.findMany({
      where: { status: 'Completed' },
      include: { employee: true }
    });

    const counts = {};
    bookings.forEach(b => {
      if (!b.employee) return;
      const name = `${b.employee.firstName} ${b.employee.lastName}`;
      counts[name] = (counts[name] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }

  async getBookingsOverTime() {
    const bookings = await prisma.booking.findMany({
      orderBy: { bookingDate: 'asc' }
    });

    // Group by month YYYY-MM
    const groups = {};
    bookings.forEach(b => {
      const date = new Date(b.bookingDate);
      const label = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      groups[label] = (groups[label] || 0) + 1;
    });

    return Object.entries(groups).map(([label, count]) => ({ label, count }));
  }

  async getRevenueOverTime() {
    const bookings = await prisma.booking.findMany({
      where: { status: 'Completed' },
      include: { service: true },
      orderBy: { bookingDate: 'asc' }
    });

    const groups = {};
    bookings.forEach(b => {
      const date = new Date(b.bookingDate);
      const label = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      groups[label] = (groups[label] || 0) + (b.service.price || 0);
    });

    return Object.entries(groups).map(([label, amount]) => ({ label, amount }));
  }
}

module.exports = new BookingRepository();
