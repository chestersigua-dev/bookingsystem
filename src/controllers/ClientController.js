const ClientRepository = require('../repositories/ClientRepository');
const BookingRepository = require('../repositories/BookingRepository');
const AuthService = require('../services/AuthService');
const NotificationService = require('../services/NotificationService');
const prisma = require('../config/prisma');

class ClientController {
  async list(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const search = req.query.search || '';
      const membership = req.query.membership || '';
      const isActive = req.query.isActive === 'true' ? true : req.query.isActive === 'false' ? false : undefined;

      const result = await ClientRepository.findMany({
        search,
        membership,
        isActive,
        page,
        limit
      });

      res.render('admin/clients/list', {
        title: 'Clients Management',
        clients: result.clients,
        total: result.total,
        pages: result.pages,
        currentPage: page,
        limit,
        search,
        membership,
        isActiveQuery: req.query.isActive || '',
        success_msg: req.flash('success_msg'),
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  showCreate(req, res) {
    res.render('admin/clients/create', {
      title: 'Create Client Account',
      error_msg: req.flash('error_msg')
    });
  }

  async create(req, res, next) {
    const { firstName, lastName, email, phone, address, membership, password } = req.body;
    const photo = req.file ? req.file.filename : null;

    try {
      const existing = await ClientRepository.findByEmail(email);
      if (existing) {
        req.flash('error_msg', 'Email address is already registered');
        return res.redirect('/admin/clients/create');
      }

      const passwordHash = await AuthService.hashPassword(password);

      await ClientRepository.create({
        firstName,
        lastName,
        email,
        phone,
        address,
        membership,
        photo,
        passwordHash
      });

      await NotificationService.logActivity(
        'Client Account Created',
        `Admin created client account: ${email}`,
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'Client account created successfully');
      res.redirect('/admin/clients');
    } catch (err) {
      next(err);
    }
  }

  async showEdit(req, res, next) {
    const { id } = req.params;
    try {
      const client = await ClientRepository.findById(id);
      if (!client) {
        req.flash('error_msg', 'Client not found');
        return res.redirect('/admin/clients');
      }

      res.render('admin/clients/edit', {
        title: `Edit Client: ${client.firstName}`,
        client,
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async update(req, res, next) {
    const { id } = req.params;
    const { firstName, lastName, email, phone, address, membership, password } = req.body;

    try {
      const client = await ClientRepository.findById(id);
      if (!client) {
        req.flash('error_msg', 'Client not found');
        return res.redirect('/admin/clients');
      }

      const updateData = {
        firstName,
        lastName,
        email,
        phone,
        address,
        membership
      };

      if (password && password.trim().length > 0) {
        updateData.passwordHash = await AuthService.hashPassword(password);
      }

      if (req.file) {
        updateData.photo = req.file.filename;
      }

      await ClientRepository.update(id, updateData);

      await NotificationService.logActivity(
        'Client Account Updated',
        `Admin updated details for client: ${email}`,
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'Client account updated successfully');
      res.redirect('/admin/clients');
    } catch (err) {
      next(err);
    }
  }

  async toggleStatus(req, res, next) {
    const { id } = req.params;
    try {
      const client = await ClientRepository.findById(id);
      if (!client) {
        return res.status(404).json({ error: 'Client not found' });
      }

      const updated = await ClientRepository.update(id, { isActive: !client.isActive });

      await NotificationService.logActivity(
        'Client Status Toggled',
        `Client ${client.email} status set to active=${updated.isActive}`,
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
      const client = await ClientRepository.findById(id);
      if (!client) {
        req.flash('error_msg', 'Client not found');
        return res.redirect('/admin/clients');
      }

      await ClientRepository.delete(id);

      await NotificationService.logActivity(
        'Client Account Deleted',
        `Admin deleted client account: ${client.email}`,
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'Client account deleted successfully');
      res.redirect('/admin/clients');
    } catch (err) {
      next(err);
    }
  }

  async profile(req, res, next) {
    const { id } = req.params;
    try {
      const client = await ClientRepository.findById(id);
      if (!client) {
        req.flash('error_msg', 'Client not found');
        return res.redirect('/admin/clients');
      }

      // Compute statistics
      const completed = client.bookings.filter(b => b.status === 'Completed');
      const upcoming = client.bookings.filter(b => b.status === 'Confirmed' || b.status === 'Pending');
      const cancelled = client.bookings.filter(b => b.status === 'Cancelled');

      const totalVisits = completed.length;
      const totalSpent = completed.reduce((sum, b) => sum + (b.service.price || 0), 0);

      // Find favorite services
      const serviceCounts = {};
      completed.forEach(b => {
        const name = b.service.serviceName;
        serviceCounts[name] = (serviceCounts[name] || 0) + 1;
      });

      const favoriteServices = Object.entries(serviceCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);

      res.render('admin/clients/profile', {
        title: `Client Profile: ${client.firstName} ${client.lastName}`,
        client,
        bookings: client.bookings,
        totalVisits,
        totalSpent,
        favoriteServices,
        upcoming,
        completed,
        cancelled
      });
    } catch (err) {
      next(err);
    }
  }

  // Client Portal Actions
  async portalDashboard(req, res, next) {
    const clientId = req.user.id;
    try {
      const client = await ClientRepository.findById(clientId);
      if (!client) {
        res.clearCookie('accessToken');
        res.clearCookie('refreshToken');
        return res.redirect('/auth/login');
      }

      const completed = client.bookings.filter(b => b.status === 'Completed');
      const upcoming = client.bookings.filter(b => b.status === 'Confirmed' || b.status === 'Pending');

      const totalVisits = completed.length;
      const totalSpent = completed.reduce((sum, b) => sum + (b.service.price || 0), 0);

      res.render('client/portal', {
        layout: 'layouts/client',
        title: 'Client Portal Dashboard',
        clientAccount: client,
        upcoming,
        completed,
        totalVisits,
        totalSpent,
        success_msg: req.flash('success_msg'),
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async clientProfilePage(req, res, next) {
    const clientId = req.user.id;
    try {
      const client = await ClientRepository.findById(clientId);
      res.render('client/profile', {
        layout: 'layouts/client',
        title: 'My Profile',
        clientAccount: client,
        success_msg: req.flash('success_msg'),
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async clientUpdateProfile(req, res, next) {
    const clientId = req.user.id;
    const { firstName, lastName, phone, address, password } = req.body;

    try {
      const updateData = {
        firstName,
        lastName,
        phone,
        address
      };

      if (password && password.trim().length > 0) {
        updateData.passwordHash = await AuthService.hashPassword(password);
      }

      if (req.file) {
        updateData.photo = req.file.filename;
      }

      await ClientRepository.update(clientId, updateData);

      await NotificationService.logActivity(
        'Client Self Profile Update',
        `Client ${req.user.email} updated profile information`,
        clientId,
        'Client'
      );

      req.flash('success_msg', 'Your profile has been updated successfully.');
      res.redirect('/client/profile');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ClientController();
