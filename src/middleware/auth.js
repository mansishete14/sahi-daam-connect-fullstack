const jwt = require('jsonwebtoken');
const config = require('../config');
const { AppError } = require('../utils/errors');

function signToken(payload) {
  return jwt.sign(payload, config.jwt.secret, { expiresIn: config.jwt.expiresIn });
}

function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new AppError(401, 'Authentication required'));
  }

  try {
    req.user = jwt.verify(token, config.jwt.secret);
    return next();
  } catch {
    return next(new AppError(401, 'Invalid or expired token'));
  }
}

function requireRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'Insufficient permissions'));
    }
    return next();
  };
}

function canAccessCentre(user, centreId) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'operator') return user.centreId === centreId;
  return false;
}

module.exports = {
  signToken,
  authenticate,
  requireRoles,
  canAccessCentre,
};
