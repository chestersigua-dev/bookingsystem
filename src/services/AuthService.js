const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const UserRepository = require('../repositories/UserRepository');
const ClientRepository = require('../repositories/ClientRepository');
const logger = require('../helpers/logger');

const JWT_SECRET = process.env.JWT_SECRET || 'default-access-secret';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'default-refresh-secret';

class AuthService {
  async hashPassword(password) {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  }

  async comparePassword(password, hash) {
    return bcrypt.compare(password, hash);
  }

  generateTokens(payload) {
    const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: '7d' });
    return { accessToken, refreshToken };
  }

  verifyAccessToken(token) {
    try {
      return jwt.verify(token, JWT_SECRET);
    } catch (e) {
      return null;
    }
  }

  verifyRefreshToken(token) {
    try {
      return jwt.verify(token, JWT_REFRESH_SECRET);
    } catch (e) {
      return null;
    }
  }

  async authenticateUser(email, password, ipInfo = {}) {
    // Check in Users table (Admin, Employees)
    let account = await UserRepository.findByEmail(email);
    let type = 'User';

    // If not found, check in Clients table
    if (!account) {
      account = await ClientRepository.findByEmail(email);
      type = 'Client';
    }

    if (!account) {
      logger.warn(`Login failed: Account not found for ${email}`);
      return { success: false, error: 'Invalid email or password' };
    }

    if (!account.isActive) {
      logger.warn(`Login failed: Account deactivated for ${email}`);
      return { success: false, error: 'Your account is deactivated' };
    }

    const isMatch = await this.comparePassword(password, account.passwordHash);
    if (!isMatch) {
      logger.warn(`Login failed: Password mismatch for ${email}`);
      return { success: false, error: 'Invalid email or password' };
    }

    // Determine role and permissions
    const role = type === 'Client' ? 'Client' : account.role;
    const permissions = type === 'Client' ? 'client_profile' : account.permissions;

    const payload = {
      id: account.id,
      email: account.email,
      role,
      permissions: permissions ? permissions.split(',') : [],
      type
    };

    const tokens = this.generateTokens(payload);

    return {
      success: true,
      account: {
        id: account.id,
        firstName: account.firstName,
        lastName: account.lastName,
        email: account.email,
        role,
        type,
        mustChangePassword: type === 'User' ? account.mustChangePassword : false
      },
      ...tokens
    };
  }
}

module.exports = new AuthService();
