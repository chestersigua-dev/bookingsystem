const prisma = require('../config/prisma');
const UserRepository = require('../repositories/UserRepository');
const ClientRepository = require('../repositories/ClientRepository');
const BookingRepository = require('../repositories/BookingRepository');
const AuditLogRepository = require('../repositories/AuditLogRepository');

class AnalyticsService {
  async getDashboardOverview() {
    const [
      totalUsers,
      activeUsers,
      totalClients,
      newClientsThisMonth,
      activeEmployees,
      totalServices,
      bookingsToday,
      upcomingBookings,
      completedBookingsCount,
      cancelledBookingsCount,
      revenue
    ] = await Promise.all([
      UserRepository.countTotal(),
      UserRepository.countActive(),
      ClientRepository.countTotal(),
      ClientRepository.countNewThisMonth(),
      UserRepository.countEmployees(),
      prisma.service.count({ where: { isActive: true } }),
      BookingRepository.countToday(),
      BookingRepository.countUpcoming(),
      BookingRepository.countByStatus('Completed'),
      BookingRepository.countByStatus('Cancelled'),
      BookingRepository.getRevenueStats()
    ]);

    return {
      totalUsers,
      activeUsers,
      totalClients,
      newClientsThisMonth,
      activeEmployees,
      totalServices,
      bookingsToday,
      upcomingBookings,
      completedBookingsCount,
      cancelledBookingsCount,
      revenueToday: revenue.today,
      revenueThisWeek: revenue.week,
      revenueThisMonth: revenue.month,
      revenueThisYear: revenue.year
    };
  }

  async getChartData() {
    const [
      bookingsOverTime,
      popularServices,
      bookingStatusGroup,
      membershipGroup,
      revenueOverTime,
      employeeRankings
    ] = await Promise.all([
      BookingRepository.getBookingsOverTime(),
      BookingRepository.getPopularServices(),
      prisma.booking.groupBy({
        by: ['status'],
        _count: { id: true }
      }),
      ClientRepository.getMembershipDistribution(),
      BookingRepository.getRevenueOverTime(),
      BookingRepository.getEmployeeStats()
    ]);

    const bookingStatusLabels = bookingStatusGroup.map(g => g.status);
    const bookingStatusCounts = bookingStatusGroup.map(g => g._count.id);

    return {
      bookingsOverTime,
      popularServices,
      bookingStatus: {
        labels: bookingStatusLabels,
        data: bookingStatusCounts
      },
      membership: {
        labels: membershipGroup.map(m => m.membership),
        data: membershipGroup.map(m => m.count)
      },
      revenueOverTime,
      employeeRankings
    };
  }

  async getClientAnalytics() {
    const clients = await prisma.client.findMany({
      include: {
        bookings: {
          include: { service: true }
        }
      }
    });

    const totalClients = clients.length;
    if (totalClients === 0) {
      return {
        returningClientsPercent: 0,
        newClientsPercent: 0,
        averageVisits: 0,
        averageSpending: 0,
        topClients: []
      };
    }

    let returningCount = 0;
    let totalVisits = 0;
    let totalSpending = 0;
    const clientSpendList = [];

    clients.forEach(c => {
      const completedBookings = c.bookings.filter(b => b.status === 'Completed');
      const visitCount = completedBookings.length;
      totalVisits += visitCount;

      if (visitCount > 1) {
        returningCount++;
      }

      const clientSpent = completedBookings.reduce((sum, b) => sum + (b.service.price || 0), 0);
      totalSpending += clientSpent;

      clientSpendList.push({
        id: c.id,
        name: `${c.firstName} ${c.lastName}`,
        email: c.email,
        visits: visitCount,
        spent: clientSpent
      });
    });

    const returningClientsPercent = Math.round((returningCount / totalClients) * 100);
    const newClientsPercent = 100 - returningClientsPercent;
    const averageVisits = Math.round((totalVisits / totalClients) * 10) / 10;
    const averageSpending = Math.round((totalSpending / totalClients) * 100) / 100;

    const topClients = clientSpendList
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 10);

    return {
      returningClientsPercent,
      newClientsPercent,
      averageVisits,
      averageSpending,
      topClients
    };
  }

  async getServiceAnalytics() {
    const services = await prisma.service.findMany({
      include: {
        bookings: {
          where: { status: 'Completed' }
        }
      }
    });

    const totalServices = services.length;
    if (totalServices === 0) {
      return {
        mostBooked: [],
        leastBooked: [],
        averageDuration: 0,
        totalRevenue: 0
      };
    }

    let totalDuration = 0;
    let serviceDurationCount = 0;
    const serviceList = [];

    services.forEach(s => {
      totalDuration += s.durationMinutes;
      serviceDurationCount++;

      const completedCount = s.bookings.length;
      const revenue = completedCount * s.price;

      serviceList.push({
        id: s.id,
        name: s.serviceName,
        price: s.price,
        completedCount,
        revenue
      });
    });

    const averageDuration = Math.round(totalDuration / serviceDurationCount);
    const sortedServices = [...serviceList].sort((a, b) => b.completedCount - a.completedCount);

    return {
      mostBooked: sortedServices.slice(0, 5),
      leastBooked: [...sortedServices].reverse().slice(0, 5),
      averageDuration,
      serviceList: sortedServices
    };
  }

  async getEmployeeAnalytics() {
    const employees = await prisma.user.findMany({
      where: { role: 'Employee' },
      include: {
        bookings: {
          include: { service: true }
        }
      }
    });

    const employeeList = employees.map(emp => {
      const bookings = emp.bookings;
      const total = bookings.length;
      const completed = bookings.filter(b => b.status === 'Completed').length;
      const cancelled = bookings.filter(b => b.status === 'Cancelled').length;

      const revenue = bookings
        .filter(b => b.status === 'Completed')
        .reduce((sum, b) => sum + (b.service.price || 0), 0);

      const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
      const cancellationRate = total > 0 ? Math.round((cancelled / total) * 100) : 0;

      return {
        id: emp.id,
        name: `${emp.firstName} ${emp.lastName}`,
        email: emp.email,
        totalBookings: total,
        completedBookings: completed,
        cancelledBookings: cancelled,
        completionRate,
        cancellationRate,
        revenue
      };
    });

    return employeeList.sort((a, b) => b.revenue - a.revenue);
  }
}

module.exports = new AnalyticsService();
