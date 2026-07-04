const BookingRepository = require('../repositories/BookingRepository');
const ClientRepository = require('../repositories/ClientRepository');
const ServiceRepository = require('../repositories/ServiceRepository');
const UserRepository = require('../repositories/UserRepository');
const AuthService = require('../services/AuthService');
const EmailService = require('../services/EmailService');
const NotificationService = require('../services/NotificationService');
const prisma = require('../config/prisma');
const crypto = require('crypto');

class BookingController {
  // Admin booking views
  async list(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const search = req.query.search || '';
      const status = req.query.status || '';
      const employeeId = req.query.employeeId || '';
      const dateFrom = req.query.dateFrom || '';
      const dateTo = req.query.dateTo || '';

      const result = await BookingRepository.findMany({
        search,
        status,
        employeeId,
        dateFrom,
        dateTo,
        page,
        limit
      });

      const employees = await prisma.user.findMany({
        where: { role: 'Employee', isActive: true }
      });

      res.render('admin/bookings/list', {
        title: 'Appointments Calendar & Bookings',
        bookings: result.bookings,
        total: result.total,
        pages: result.pages,
        currentPage: page,
        limit,
        search,
        status,
        employeeId,
        dateFrom,
        dateTo,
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
      const clients = await prisma.client.findMany({ where: { isActive: true } });
      const services = await ServiceRepository.listAllActive();
      const employees = await prisma.user.findMany({ where: { role: 'Employee', isActive: true } });

      res.render('admin/bookings/create', {
        title: 'Create Appointment Booking',
        clients,
        services,
        employees,
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async create(req, res, next) {
    const { clientId, serviceId, employeeId, bookingDate, timeStart, remarks } = req.body;

    try {
      const service = await ServiceRepository.findById(serviceId);
      if (!service) {
        req.flash('error_msg', 'Selected service not found');
        return res.redirect('/admin/bookings/create');
      }

      // Calculate timeEnd based on duration
      const [hours, minutes] = timeStart.split(':').map(Number);
      const totalMinutes = hours * 60 + minutes + service.durationMinutes;
      const endHours = Math.floor(totalMinutes / 60) % 24;
      const endMinutes = totalMinutes % 60;
      const timeEnd = `${String(endHours).padStart(2, '0')}:${String(endMinutes).padStart(2, '0')}`;

      const booking = await BookingRepository.create({
        clientId,
        serviceId,
        employeeId: employeeId || service.employeeId || null,
        bookingDate: new Date(bookingDate),
        timeStart,
        timeEnd,
        status: 'Confirmed', // Admin bookings are confirmed by default
        remarks,
        createdBy: req.user.id
      });

      const client = await ClientRepository.findById(clientId);
      const employee = employeeId ? await UserRepository.findById(employeeId) : null;

      // Send email notification
      await EmailService.sendBookingConfirmation(booking, client, service, employee);

      await NotificationService.logActivity(
        'Booking Created',
        `Admin scheduled appointment for client: ${client.email}`,
        req.user.id,
        'User'
      );

      await NotificationService.triggerNotification(`New Appointment booked for ${client.firstName} ${client.lastName}`, 'info');

      req.flash('success_msg', 'Appointment booked successfully');
      res.redirect('/admin/bookings');
    } catch (err) {
      next(err);
    }
  }

  async updateStatus(req, res, next) {
    const { id } = req.params;
    const { status } = req.body;

    try {
      const booking = await BookingRepository.findById(id);
      if (!booking) {
        return res.status(404).json({ error: 'Appointment booking not found' });
      }

      const updated = await BookingRepository.update(id, { status });

      // Trigger relevant emails
      if (status === 'Confirmed' || status === 'Approved') {
        await EmailService.sendBookingApproved(updated, updated.client, updated.service);
        await NotificationService.triggerNotification(`Booking approved for ${updated.client.firstName} ${updated.client.lastName}`, 'success');
      } else if (status === 'Cancelled') {
        await EmailService.sendBookingCancelled(updated, updated.client, updated.service);
        await NotificationService.triggerNotification(`Booking cancelled by/for ${updated.client.firstName} ${updated.client.lastName}`, 'warning');
      }

      await NotificationService.logActivity(
        'Booking Status Updated',
        `Booking ID ${id} status changed to ${status}`,
        req.user ? req.user.id : null,
        req.user ? req.user.type : 'Public'
      );

      res.json({ success: true, status: updated.status });
    } catch (err) {
      next(err);
    }
  }

  async showEdit(req, res, next) {
    const { id } = req.params;
    try {
      const booking = await BookingRepository.findById(id);
      if (!booking) {
        req.flash('error_msg', 'Booking not found');
        return res.redirect('/admin/bookings');
      }

      const clients = await prisma.client.findMany({ where: { isActive: true } });
      const services = await ServiceRepository.listAllActive();
      const employees = await prisma.user.findMany({ where: { role: 'Employee', isActive: true } });

      res.render('admin/bookings/edit', {
        title: 'Edit Appointment Details',
        booking,
        clients,
        services,
        employees,
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async update(req, res, next) {
    const { id } = req.params;
    const { clientId, serviceId, employeeId, bookingDate, timeStart, status, remarks } = req.body;

    try {
      const booking = await BookingRepository.findById(id);
      if (!booking) {
        req.flash('error_msg', 'Booking not found');
        return res.redirect('/admin/bookings');
      }

      const service = await ServiceRepository.findById(serviceId);
      const [hours, minutes] = timeStart.split(':').map(Number);
      const totalMinutes = hours * 60 + minutes + service.durationMinutes;
      const endHours = Math.floor(totalMinutes / 60) % 24;
      const endMinutes = totalMinutes % 60;
      const timeEnd = `${String(endHours).padStart(2, '0')}:${String(endMinutes).padStart(2, '0')}`;

      await BookingRepository.update(id, {
        clientId,
        serviceId,
        employeeId: employeeId || null,
        bookingDate: new Date(bookingDate),
        timeStart,
        timeEnd,
        status,
        remarks
      });

      await NotificationService.logActivity(
        'Booking Modified',
        `Admin updated booking details for Booking ID: ${id}`,
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'Booking updated successfully');
      res.redirect('/admin/bookings');
    } catch (err) {
      next(err);
    }
  }

  // Public booking view & processing
  async showPublicBooking(req, res, next) {
    try {
      const services = await ServiceRepository.listAllActive();
      res.render('client/book', {
        layout: 'layouts/auth', // Clean container layout
        title: 'Book an Appointment',
        services,
        success_msg: req.flash('success_msg'),
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async processPublicBooking(req, res, next) {
    const { firstName, lastName, email, phone, serviceId, bookingDate, timeStart, remarks } = req.body;

    try {
      const service = await ServiceRepository.findById(serviceId);
      if (!service) {
        req.flash('error_msg', 'Service not found');
        return res.redirect('/book');
      }

      // Check if client email already exists
      let client = await ClientRepository.findByEmail(email);
      let temporaryPassword = null;

      if (!client) {
        // Create account
        temporaryPassword = crypto.randomBytes(6).toString('hex');
        const passwordHash = await AuthService.hashPassword(temporaryPassword);

        client = await ClientRepository.create({
          firstName,
          lastName,
          email,
          phone,
          passwordHash,
          membership: 'Standard'
        });

        // Send Welcome email with credentials
        const loginUrl = `${req.protocol}://${req.get('host')}/auth/login`;
        await EmailService.sendWelcomeEmail(client, temporaryPassword, loginUrl);
        
        await NotificationService.triggerNotification(`New Client auto-registered: ${firstName} ${lastName}`, 'success');
      }

      // Compute timeEnd based on duration
      const [hours, minutes] = timeStart.split(':').map(Number);
      const totalMinutes = hours * 60 + minutes + service.durationMinutes;
      const endHours = Math.floor(totalMinutes / 60) % 24;
      const endMinutes = totalMinutes % 60;
      const timeEnd = `${String(endHours).padStart(2, '0')}:${String(endMinutes).padStart(2, '0')}`;

      // Save Booking
      const booking = await BookingRepository.create({
        clientId: client.id,
        serviceId,
        employeeId: service.employeeId || null,
        bookingDate: new Date(bookingDate),
        timeStart,
        timeEnd,
        status: 'Pending', // Public bookings start as pending
        remarks,
        createdBy: 'Public'
      });

      // Send Confirmation Email
      const employee = service.employeeId ? await UserRepository.findById(service.employeeId) : null;
      await EmailService.sendBookingConfirmation(booking, client, service, employee);

      await NotificationService.logActivity(
        'Public Booking Registered',
        `Anonymous/Public booking created for: ${client.email}`,
        client.id,
        'Client'
      );

      await NotificationService.triggerNotification(`New Public Booking request for ${service.serviceName}`, 'info');

      if (temporaryPassword) {
        req.flash('success', 'Booking registered successfully! An account has been created for you. Please check your email for temporary credentials.');
      } else {
        req.flash('success', 'Booking request placed successfully! A confirmation email has been sent.');
      }

      res.redirect('/book');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new BookingController();
