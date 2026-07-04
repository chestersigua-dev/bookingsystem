const ServiceRepository = require('../repositories/ServiceRepository');
const UserRepository = require('../repositories/UserRepository');
const NotificationService = require('../services/NotificationService');
const prisma = require('../config/prisma');

class ServiceController {
  async list(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const search = req.query.search || '';
      const employeeId = req.query.employeeId || '';
      const isActive = req.query.isActive === 'true' ? true : req.query.isActive === 'false' ? false : undefined;
      const sortBy = req.query.sortBy || 'serviceName';
      const sortOrder = req.query.sortOrder || 'asc';

      const result = await ServiceRepository.findMany({
        search,
        employeeId,
        isActive,
        page,
        limit,
        sortBy,
        sortOrder
      });

      // Get employees list for filters
      const employees = await prisma.user.findMany({
        where: { role: 'Employee', isActive: true }
      });

      res.render('admin/services/list', {
        title: 'Services Management',
        services: result.services,
        total: result.total,
        pages: result.pages,
        currentPage: page,
        limit,
        search,
        employeeId,
        isActiveQuery: req.query.isActive || '',
        sortBy,
        sortOrder,
        employees,
        success_msg: req.flash('success_msg'),
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async showCreate(req, res, next) {
    try {
      const employees = await prisma.user.findMany({
        where: { role: 'Employee', isActive: true }
      });

      res.render('admin/services/create', {
        title: 'Create Service Offer',
        employees,
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async create(req, res, next) {
    const { serviceName, description, price, durationMinutes, employeeId, dateAvailable, timeStart, timeEnd } = req.body;

    try {
      let daysString = '';
      if (dateAvailable) {
        daysString = Array.isArray(dateAvailable) ? dateAvailable.join(',') : dateAvailable;
      }

      await ServiceRepository.create({
        serviceName,
        description,
        price: parseFloat(price),
        durationMinutes: parseInt(durationMinutes),
        employeeId: employeeId || null,
        dateAvailable: daysString,
        timeStart,
        timeEnd
      });

      await NotificationService.logActivity(
        'Service Created',
        `Admin created new service: ${serviceName}`,
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'Service created successfully');
      res.redirect('/admin/services');
    } catch (err) {
      next(err);
    }
  }

  async showEdit(req, res, next) {
    const { id } = req.params;
    try {
      const service = await ServiceRepository.findById(id);
      if (!service) {
        req.flash('error_msg', 'Service not found');
        return res.redirect('/admin/services');
      }

      const employees = await prisma.user.findMany({
        where: { role: 'Employee', isActive: true }
      });

      res.render('admin/services/edit', {
        title: `Edit Service: ${service.serviceName}`,
        service,
        employees,
        availableDays: service.dateAvailable ? service.dateAvailable.split(',') : [],
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async update(req, res, next) {
    const { id } = req.params;
    const { serviceName, description, price, durationMinutes, employeeId, dateAvailable, timeStart, timeEnd } = req.body;

    try {
      const service = await ServiceRepository.findById(id);
      if (!service) {
        req.flash('error_msg', 'Service not found');
        return res.redirect('/admin/services');
      }

      let daysString = '';
      if (dateAvailable) {
        daysString = Array.isArray(dateAvailable) ? dateAvailable.join(',') : dateAvailable;
      }

      await ServiceRepository.update(id, {
        serviceName,
        description,
        price: parseFloat(price),
        durationMinutes: parseInt(durationMinutes),
        employeeId: employeeId || null,
        dateAvailable: daysString,
        timeStart,
        timeEnd
      });

      await NotificationService.logActivity(
        'Service Updated',
        `Admin updated service details: ${serviceName}`,
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'Service updated successfully');
      res.redirect('/admin/services');
    } catch (err) {
      next(err);
    }
  }

  async toggleStatus(req, res, next) {
    const { id } = req.params;
    try {
      const service = await ServiceRepository.findById(id);
      if (!service) {
        return res.status(404).json({ error: 'Service not found' });
      }

      const updated = await ServiceRepository.update(id, { isActive: !service.isActive });

      await NotificationService.logActivity(
        'Service Status Toggled',
        `Service ${service.serviceName} toggled to active=${updated.isActive}`,
        req.user.id,
        'User'
      );

      res.json({ success: true, isActive: updated.isActive });
    } catch (err) {
      next(err);
    }
  }

  async delete(req, res, next) {
    const { id } = req.params;
    try {
      const service = await ServiceRepository.findById(id);
      if (!service) {
        req.flash('error_msg', 'Service not found');
        return res.redirect('/admin/services');
      }

      await ServiceRepository.delete(id);

      await NotificationService.logActivity(
        'Service Deleted',
        `Admin deleted service: ${service.serviceName}`,
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'Service deleted successfully');
      res.redirect('/admin/services');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ServiceController();
