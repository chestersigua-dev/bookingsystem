const AuthService = require('../services/AuthService');
const UserRepository = require('../repositories/UserRepository');
const ClientRepository = require('../repositories/ClientRepository');

class AuthMiddleware {
  async deserializeUser(req, res, next) {
    const { accessToken, refreshToken } = req.cookies;

    res.locals.user = null; // Default template variable

    if (!accessToken && !refreshToken) {
      return next();
    }

    // Try verifying access token
    let decoded = AuthService.verifyAccessToken(accessToken);

    if (!decoded && refreshToken) {
      // Access token expired, try to refresh
      const decodedRefresh = AuthService.verifyRefreshToken(refreshToken);
      if (decodedRefresh) {
        // Find if user/client is still active and valid
        let account;
        if (decodedRefresh.type === 'Client') {
          account = await ClientRepository.findById(decodedRefresh.id);
        } else {
          account = await UserRepository.findById(decodedRefresh.id);
        }

        if (account && account.isActive) {
          // Re-generate tokens
          const payload = {
            id: account.id,
            email: account.email,
            role: decodedRefresh.role,
            permissions: decodedRefresh.permissions,
            type: decodedRefresh.type
          };

          const tokens = AuthService.generateTokens(payload);

          // Set cookies
          res.cookie('accessToken', tokens.accessToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 15 * 60 * 1000 }); // 15 mins
          res.cookie('refreshToken', tokens.refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 60 * 60 * 1000 }); // 7 days

          decoded = payload;
        }
      }
    }

    if (decoded) {
      req.user = decoded;
      res.locals.user = decoded; // Available inside all EJS templates!
    }

    next();
  }

  requireAuth(req, res, next) {
    if (!req.user) {
      if (req.xhr || req.headers.accept.indexOf('json') > -1) {
        return res.status(401).json({ error: 'Unauthorized. Please login.' });
      }
      return res.redirect('/auth/login');
    }
    
    // Force password change check
    if (req.user.mustChangePassword && req.path !== '/auth/change-password' && req.path !== '/auth/logout') {
      return res.redirect('/auth/change-password');
    }
    
    next();
  }

  requireRole(roles = []) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).redirect('/auth/login');
      }

      const roleList = Array.isArray(roles) ? roles : [roles];
      if (!roleList.includes(req.user.role)) {
        if (req.xhr) {
          return res.status(403).json({ error: 'Forbidden. Insufficient permissions.' });
        }
        req.flash('error_msg', 'You do not have permission to view that page.');
        return res.redirect('/admin/dashboard');
      }
      next();
    };
  }

  requirePermission(permission) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).redirect('/auth/login');
      }

      // Super Admins automatically bypass permission checks
      if (req.user.role === 'Super Admin') {
        return next();
      }

      const hasPerm = req.user.permissions && req.user.permissions.includes(permission);
      if (!hasPerm) {
        if (req.xhr) {
          return res.status(403).json({ error: 'Forbidden. Action requires permission: ' + permission });
        }
        req.flash('error_msg', `Permission required: ${permission}`);
        return res.redirect('/admin/dashboard');
      }
      next();
    };
  }
}

module.exports = new AuthMiddleware();
