const AnalyticsService = require('../services/AnalyticsService');
const NotificationService = require('../services/NotificationService');
const BookingRepository = require('../repositories/BookingRepository');
const AuditLogRepository = require('../repositories/AuditLogRepository');

class DashboardController {
  async index(req, res, next) {
    try {
      const overview = await AnalyticsService.getDashboardOverview();
      const chartData = await AnalyticsService.getChartData();
      const recentActivities = await NotificationService.getRecentActivities(10);
      const recentLogins = await AuditLogRepository.getRecentLogins(5);
      
      const recentBookingsResult = await BookingRepository.findMany({ page: 1, limit: 5 });
      const recentBookings = recentBookingsResult.bookings;

      res.render('admin/dashboard', {
        title: 'Executive Dashboard',
        overview,
        chartData,
        recentActivities,
        recentLogins,
        recentBookings,
        success_msg: req.flash('success_msg'),
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async clientAnalytics(req, res, next) {
    try {
      const analytics = await AnalyticsService.getClientAnalytics();
      res.render('admin/analytics/clients', {
        title: 'Client Insights & Analytics',
        analytics
      });
    } catch (err) {
      next(err);
    }
  }

  async serviceAnalytics(req, res, next) {
    try {
      const analytics = await AnalyticsService.getServiceAnalytics();
      res.render('admin/analytics/services', {
        title: 'Service Metrics & Performance',
        analytics
      });
    } catch (err) {
      next(err);
    }
  }

  async employeeAnalytics(req, res, next) {
    try {
      const employees = await AnalyticsService.getEmployeeAnalytics();
      res.render('admin/analytics/employees', {
        title: 'Employee Performance Metrics',
        employees
      });
    } catch (err) {
      next(err);
    }
  }

  async loginAnalytics(req, res, next) {
    try {
      const heatmap = await AuditLogRepository.getHourlyHeatmap();
      const recentLogins = await AuditLogRepository.getRecentLogins(30);
      const failedCount = await AuditLogRepository.getFailedCount();

      res.render('admin/analytics/logins', {
        title: 'Login Audits & Heatmaps',
        heatmap,
        recentLogins,
        failedCount
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new DashboardController();
