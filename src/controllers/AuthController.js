const AuthService = require('../services/AuthService');
const UserRepository = require('../repositories/UserRepository');
const ClientRepository = require('../repositories/ClientRepository');
const AuditLogRepository = require('../repositories/AuditLogRepository');
const EmailService = require('../services/EmailService');
const NotificationService = require('../services/NotificationService');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const JWT_SECRET = process.env.JWT_SECRET || 'default-access-secret';

class AuthController {
  showLogin(req, res) {
    if (req.user) {
      return res.redirect(req.user.role === 'Client' ? '/client/portal' : '/admin/dashboard');
    }
    res.render('auth/login', {
      layout: 'layouts/auth',
      title: 'Login',
      error: req.flash('error'),
      success: req.flash('success')
    });
  }

  async login(req, res, next) {
    const { email, password, rememberMe } = req.body;
    
    // User-agent parsing for audit logs
    const ipAddress = req.ip || req.headers['x-forwarded-for'] || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    
    let browser = 'Unknown Browser';
    let os = 'Unknown OS';
    let device = 'Desktop';

    if (userAgent.includes('Chrome')) browser = 'Chrome';
    else if (userAgent.includes('Firefox')) browser = 'Firefox';
    else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) browser = 'Safari';

    if (userAgent.includes('Windows')) os = 'Windows';
    else if (userAgent.includes('Macintosh')) os = 'macOS';
    else if (userAgent.includes('Linux')) os = 'Linux';
    else if (userAgent.includes('iPhone') || userAgent.includes('iPad')) {
      os = 'iOS';
      device = 'Mobile';
    } else if (userAgent.includes('Android')) {
      os = 'Android';
      device = 'Mobile';
    }

    try {
      const result = await AuthService.authenticateUser(email, password);

      if (!result.success) {
        // Record failed audit log
        await AuditLogRepository.create({
          email,
          role: 'Guest',
          ipAddress,
          browser,
          operatingSystem: os,
          device,
          status: 'Failed'
        });
        
        req.flash('error', result.error);
        return res.redirect('/auth/login');
      }

      const { accessToken, refreshToken, account } = result;

      // Set cookies
      const cookieOptions = {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
      };

      const accessMaxAge = 15 * 60 * 1000; // 15 mins
      const refreshMaxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000; // 30 days or 1 day

      res.cookie('accessToken', accessToken, { ...cookieOptions, maxAge: accessMaxAge });
      res.cookie('refreshToken', refreshToken, { ...cookieOptions, maxAge: refreshMaxAge });

      // Record successful audit log
      await AuditLogRepository.create({
        userId: account.id,
        email: account.email,
        role: account.role,
        ipAddress,
        browser,
        operatingSystem: os,
        device,
        status: 'Success'
      });

      await NotificationService.logActivity(
        'User Login',
        `${account.firstName} logged in from ${ipAddress}`,
        account.id,
        account.type
      );

      if (account.mustChangePassword) {
        req.flash('success', 'First-time login. Please update your password.');
        return res.redirect('/auth/change-password');
      }

      req.flash('success_msg', 'Welcome back!');
      return res.redirect(account.role === 'Client' ? '/client/portal' : '/admin/dashboard');
    } catch (err) {
      next(err);
    }
  }

  async logout(req, res, next) {
    try {
      if (req.user) {
        await AuditLogRepository.recordLogout(req.user.id, req.user.email);
        await NotificationService.logActivity(
          'User Logout',
          `${req.user.email} logged out`,
          req.user.id,
          req.user.type === 'Client' ? 'Client' : 'User'
        );
      }
      res.clearCookie('accessToken');
      res.clearCookie('refreshToken');
      req.flash('success', 'You have logged out successfully.');
      res.redirect('/auth/login');
    } catch (err) {
      next(err);
    }
  }

  showChangePassword(req, res) {
    res.render('auth/change-password', {
      layout: 'layouts/auth',
      title: 'Change Password',
      error: req.flash('error'),
      success: req.flash('success')
    });
  }

  async changePassword(req, res, next) {
    const { password, confirmPassword } = req.body;
    const userId = req.user.id;

    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match');
      return res.redirect('/auth/change-password');
    }

    if (password.length < 6) {
      req.flash('error', 'Password must be at least 6 characters long');
      return res.redirect('/auth/change-password');
    }

    try {
      const passwordHash = await AuthService.hashPassword(password);
      
      if (req.user.type === 'Client') {
        await ClientRepository.update(userId, { passwordHash });
      } else {
        await UserRepository.update(userId, { passwordHash, mustChangePassword: false });
      }

      await NotificationService.logActivity(
        'Password Change',
        `User ${req.user.email} updated password`,
        userId,
        req.user.type
      );

      req.flash('success_msg', 'Password updated successfully! Please login again.');
      
      // Clear session cookies and force login
      res.clearCookie('accessToken');
      res.clearCookie('refreshToken');
      res.redirect('/auth/login');
    } catch (err) {
      next(err);
    }
  }

  showForgotPassword(req, res) {
    res.render('auth/forgot-password', {
      layout: 'layouts/auth',
      title: 'Forgot Password',
      error: req.flash('error'),
      success: req.flash('success')
    });
  }

  async forgotPassword(req, res, next) {
    const { email } = req.body;

    try {
      let account = await UserRepository.findByEmail(email);
      let name = '';
      
      if (!account) {
        account = await ClientRepository.findByEmail(email);
      }

      if (!account) {
        req.flash('error', 'No account associated with that email address');
        return res.redirect('/auth/forgot-password');
      }

      name = `${account.firstName} ${account.lastName}`;

      // Generate a short lived token for password reset
      const resetToken = jwt.sign({ id: account.id, email: account.email }, JWT_SECRET, { expiresIn: '1h' });
      const resetLink = `${req.protocol}://${req.get('host')}/auth/reset-password?token=${resetToken}`;

      await EmailService.sendPasswordResetEmail(account.email, name, resetLink);
      await NotificationService.logActivity(
        'Forgot Password Request',
        `Password reset link requested by ${account.email}`,
        account.id,
        account.role ? 'User' : 'Client'
      );

      req.flash('success', 'A password reset link has been sent to your email.');
      res.redirect('/auth/forgot-password');
    } catch (err) {
      next(err);
    }
  }

  showResetPassword(req, res) {
    const { token } = req.query;
    if (!token) {
      req.flash('error', 'Reset token is required');
      return res.redirect('/auth/forgot-password');
    }

    try {
      jwt.verify(token, JWT_SECRET);
      res.render('auth/reset-password', {
        layout: 'layouts/auth',
        title: 'Reset Password',
        token,
        error: req.flash('error'),
        success: req.flash('success')
      });
    } catch (err) {
      req.flash('error', 'Password reset token is invalid or has expired');
      res.redirect('/auth/forgot-password');
    }
  }

  async resetPassword(req, res, next) {
    const { token, password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match');
      return res.redirect(`/auth/reset-password?token=${token}`);
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const passwordHash = await AuthService.hashPassword(password);

      let account = await UserRepository.findById(decoded.id);
      if (account) {
        await UserRepository.update(account.id, { passwordHash });
      } else {
        account = await ClientRepository.findById(decoded.id);
        if (account) {
          await ClientRepository.update(account.id, { passwordHash });
        }
      }

      if (!account) {
        req.flash('error', 'Account not found.');
        return res.redirect('/auth/forgot-password');
      }

      await NotificationService.logActivity(
        'Password Reset Success',
        `Password reset successfully completed for ${account.email}`,
        account.id,
        account.role ? 'User' : 'Client'
      );

      req.flash('success', 'Password reset successful! You can now log in.');
      res.redirect('/auth/login');
    } catch (err) {
      req.flash('error', 'Invalid or expired password reset token.');
      res.redirect('/auth/forgot-password');
    }
  }
}

module.exports = new AuthController();
