const UserRepository = require('../repositories/UserRepository');
const AuthService = require('../services/AuthService');
const NotificationService = require('../services/NotificationService');
const prisma = require('../config/prisma');

class UserController {
  async list(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const search = req.query.search || '';
      const role = req.query.role || '';
      const isActive = req.query.isActive === 'true' ? true : req.query.isActive === 'false' ? false : undefined;

      const result = await UserRepository.findMany({
        search,
        role,
        isActive,
        page,
        limit
      });

      res.render('admin/users/list', {
        title: 'User Accounts Management',
        users: result.users,
        total: result.total,
        pages: result.pages,
        currentPage: page,
        limit,
        search,
        role,
        isActiveQuery: req.query.isActive || '',
        success_msg: req.flash('success_msg'),
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  showCreate(req, res) {
    res.render('admin/users/create', {
      title: 'Create User Account',
      error_msg: req.flash('error_msg')
    });
  }

  async create(req, res, next) {
    const { firstName, lastName, email, phone, role, password, permissions } = req.body;
    const photo = req.file ? req.file.filename : null;

    try {
      const existing = await UserRepository.findByEmail(email);
      if (existing) {
        req.flash('error_msg', 'Email address is already in use');
        return res.redirect('/admin/users/create');
      }

      const passwordHash = await AuthService.hashPassword(password);

      // Construct permissions string from array or input
      let permsString = '';
      if (permissions) {
        permsString = Array.isArray(permissions) ? permissions.join(',') : permissions;
      }

      await UserRepository.create({
        firstName,
        lastName,
        email,
        phone,
        role,
        passwordHash,
        permissions: permsString,
        photo,
        creatorId: req.user.id
      });

      await NotificationService.logActivity(
        'User Created',
        `Admin created new user account: ${email}`,
        req.user.id,
        'User'
      );
      
      await NotificationService.triggerNotification(`New User Account created: ${firstName} ${lastName} (${role})`, 'success');

      req.flash('success_msg', 'User account created successfully');
      res.redirect('/admin/users');
    } catch (err) {
      next(err);
    }
  }

  async showEdit(req, res, next) {
    const { id } = req.params;
    try {
      const user = await UserRepository.findById(id);
      if (!user) {
        req.flash('error_msg', 'User account not found');
        return res.redirect('/admin/users');
      }

      res.render('admin/users/edit', {
        title: `Edit User: ${user.firstName}`,
        editUser: user,
        userPermissions: user.permissions ? user.permissions.split(',') : [],
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async update(req, res, next) {
    const { id } = req.params;
    const { firstName, lastName, email, phone, role, password, permissions } = req.body;
    
    try {
      const user = await UserRepository.findById(id);
      if (!user) {
        req.flash('error_msg', 'User account not found');
        return res.redirect('/admin/users');
      }

      const updateData = {
        firstName,
        lastName,
        email,
        phone,
        role
      };

      if (password && password.trim().length > 0) {
        updateData.passwordHash = await AuthService.hashPassword(password);
      }

      if (permissions) {
        updateData.permissions = Array.isArray(permissions) ? permissions.join(',') : permissions;
      } else {
        updateData.permissions = '';
      }

      if (req.file) {
        updateData.photo = req.file.filename;
      }

      await UserRepository.update(id, updateData);

      await NotificationService.logActivity(
        'User Updated',
        `Admin modified user account details: ${email}`,
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'User account updated successfully');
      res.redirect('/admin/users');
    } catch (err) {
      next(err);
    }
  }

  async toggleStatus(req, res, next) {
    const { id } = req.params;
    try {
      const user = await UserRepository.findById(id);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      if (user.role === 'Super Admin') {
        return res.status(400).json({ error: 'Super Admin status cannot be toggled' });
      }

      const updated = await UserRepository.update(id, { isActive: !user.isActive });
      
      await NotificationService.logActivity(
        'User Status Toggled',
        `User ${user.email} toggled to active=${updated.isActive}`,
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
      const user = await UserRepository.findById(id);
      if (!user) {
        req.flash('error_msg', 'User account not found');
        return res.redirect('/admin/users');
      }

      if (user.role === 'Super Admin') {
        req.flash('error_msg', 'Super Admin accounts cannot be deleted');
        return res.redirect('/admin/users');
      }

      await UserRepository.delete(id);

      await NotificationService.logActivity(
        'User Deleted',
        `Admin deleted user account: ${user.email}`,
        req.user.id,
        'User'
      );

      req.flash('success_msg', 'User account deleted successfully');
      res.redirect('/admin/users');
    } catch (err) {
      next(err);
    }
  }

  async profile(req, res, next) {
    const userId = req.user.id;
    try {
      const user = await UserRepository.findById(userId);
      const userActivities = await prisma.activityLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10
      });

      const auditLogs = await prisma.auditLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5
      });

      res.render('admin/users/profile', {
        title: 'My Profile Page',
        profile: user,
        userActivities,
        auditLogs,
        success_msg: req.flash('success_msg'),
        error_msg: req.flash('error_msg')
      });
    } catch (err) {
      next(err);
    }
  }

  async updateProfile(req, res, next) {
    const userId = req.user.id;
    const { firstName, lastName, phone, password } = req.body;

    try {
      const updateData = {
        firstName,
        lastName,
        phone
      };

      if (password && password.trim().length > 0) {
        updateData.passwordHash = await AuthService.hashPassword(password);
      }

      if (req.file) {
        updateData.photo = req.file.filename;
      }

      await UserRepository.update(userId, updateData);

      await NotificationService.logActivity(
        'Profile Updated',
        `User updated their personal profile details`,
        userId,
        'User'
      );

      req.flash('success_msg', 'Profile updated successfully');
      res.redirect('/admin/profile');
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new UserController();
