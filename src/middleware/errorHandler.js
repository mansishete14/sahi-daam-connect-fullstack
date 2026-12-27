const config = require('../config');
const { AppError } = require('../utils/errors');

function notFoundHandler(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    const payload = { error: err.message };
    if (err.details) payload.details = err.details;
    return res.status(err.statusCode).json(payload);
  }

  // Invalid JSON body from express.json()
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  // PostgreSQL error codes
  if (err && err.code) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A record with this value already exists' });
    }
    if (err.code === '23503') {
      return res.status(400).json({ error: 'Referenced record does not exist' });
    }
    if (err.code === '22P02' || err.code === '23514') {
      return res.status(400).json({ error: 'Invalid data format or constraint violation' });
    }
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    error: config.isProduction ? 'Internal server error' : err.message || 'Internal server error',
  });
}

module.exports = { notFoundHandler, errorHandler };
