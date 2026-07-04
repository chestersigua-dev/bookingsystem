const prisma = require('../config/prisma');
const BookingRepository = require('../repositories/BookingRepository');
const ClientRepository = require('../repositories/ClientRepository');
const UserRepository = require('../repositories/UserRepository');
const AuditLogRepository = require('../repositories/AuditLogRepository');

class ReportController {
  async index(req, res, next) {
    try {
      res.render('admin/reports/index', {
        title: 'Analytical Reports & Data Exports'
      });
    } catch (err) {
      next(err);
    }
  }

  async generateReport(req, res, next) {
    const { type, format } = req.query;

    try {
      let data = [];
      let headers = [];
      let filename = `report-${type}-${Date.now()}`;

      if (type === 'bookings') {
        const bookings = await prisma.booking.findMany({
          include: { client: true, service: true, employee: true },
          orderBy: { bookingDate: 'desc' }
        });
        headers = ['ID', 'Client Name', 'Client Email', 'Service Name', 'Employee', 'Date', 'Time Start', 'Time End', 'Status', 'Price'];
        data = bookings.map(b => [
          b.id,
          `${b.client.firstName} ${b.client.lastName}`,
          b.client.email,
          b.service.serviceName,
          b.employee ? `${b.employee.firstName} ${b.employee.lastName}` : 'N/A',
          b.bookingDate.toISOString().slice(0, 10),
          b.timeStart,
          b.timeEnd,
          b.status,
          b.service.price
        ]);
      } else if (type === 'revenue') {
        const bookings = await prisma.booking.findMany({
          where: { status: 'Completed' },
          include: { client: true, service: true },
          orderBy: { bookingDate: 'desc' }
        });
        headers = ['Booking ID', 'Client Name', 'Service Name', 'Date', 'Amount Paid'];
        data = bookings.map(b => [
          b.id,
          `${b.client.firstName} ${b.client.lastName}`,
          b.service.serviceName,
          b.bookingDate.toISOString().slice(0, 10),
          b.service.price
        ]);
      } else if (type === 'clients') {
        const clients = await prisma.client.findMany({
          include: { bookings: true },
          orderBy: { createdAt: 'desc' }
        });
        headers = ['Client ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Address', 'Membership', 'Total Appointments', 'Active'];
        data = clients.map(c => [
          c.id,
          c.firstName,
          c.lastName,
          c.email,
          c.phone || '',
          c.address || '',
          c.membership,
          c.bookings.length,
          c.isActive ? 'Yes' : 'No'
        ]);
      } else if (type === 'services') {
        const services = await prisma.service.findMany({
          include: { employee: true },
          orderBy: { serviceName: 'asc' }
        });
        headers = ['Service ID', 'Service Name', 'Description', 'Price', 'Duration (Mins)', 'Employee Assigned', 'Active'];
        data = services.map(s => [
          s.id,
          s.serviceName,
          s.description || '',
          s.price,
          s.durationMinutes,
          s.employee ? `${s.employee.firstName} ${s.employee.lastName}` : 'N/A',
          s.isActive ? 'Yes' : 'No'
        ]);
      } else if (type === 'users') {
        const users = await prisma.user.findMany({
          orderBy: { role: 'asc' }
        });
        headers = ['User ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Role', 'Active'];
        data = users.map(u => [
          u.id,
          u.firstName,
          u.lastName,
          u.email,
          u.phone || '',
          u.role,
          u.isActive ? 'Yes' : 'No'
        ]);
      } else if (type === 'audit') {
        const logs = await prisma.auditLog.findMany({
          include: { user: true },
          orderBy: { createdAt: 'desc' }
        });
        headers = ['Log ID', 'Email', 'Role', 'IP Address', 'Browser', 'OS', 'Device', 'Login Date', 'Login Time', 'Logout Time', 'Status'];
        data = logs.map(l => [
          l.id,
          l.email,
          l.role,
          l.ipAddress || '',
          l.browser || '',
          l.operatingSystem || '',
          l.device || '',
          l.loginDate,
          l.loginTime,
          l.logoutTime || '',
          l.status
        ]);
      }

      // Handle Exports
      if (format === 'csv') {
        let csvContent = headers.join(',') + '\n';
        data.forEach(row => {
          const escapedRow = row.map(val => {
            const str = String(val).replace(/"/g, '""');
            return str.includes(',') || str.includes('\n') ? `"${str}"` : str;
          });
          csvContent += escapedRow.join(',') + '\n';
        });

        res.setHeader('Content-disposition', `attachment; filename=${filename}.csv`);
        res.setHeader('Content-type', 'text/csv');
        return res.send(csvContent);
      }

      if (format === 'excel') {
        // Tab separated values (TSV) which Excel natively reads as a spreadsheet
        let tsvContent = headers.join('\t') + '\n';
        data.forEach(row => {
          const escapedRow = row.map(val => String(val).replace(/\t/g, ' '));
          tsvContent += escapedRow.join('\t') + '\n';
        });

        res.setHeader('Content-disposition', `attachment; filename=${filename}.xls`);
        res.setHeader('Content-type', 'application/vnd.ms-excel');
        return res.send(tsvContent);
      }

      if (format === 'pdf' || format === 'print') {
        // Render a clean printable HTML table view
        return res.render('admin/reports/print', {
          layout: false, // No layout wrapper, standalone print view
          title: `Report: ${type.toUpperCase()}`,
          headers,
          data,
          reportType: type,
          generatedAt: new Date().toLocaleString()
        });
      }

      req.flash('error_msg', 'Invalid report format');
      res.redirect('/admin/reports');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ReportController();
