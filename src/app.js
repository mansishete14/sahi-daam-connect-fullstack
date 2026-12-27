const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const config = require('./config');
const openApiSpec = require('./docs/openapi.json');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const centresRouter = require('./routes/centres');
const bookingsRouter = require('./routes/bookings');
const pricesRouter = require('./routes/prices');
const storeRouter = require('./routes/store');
const analyticsRouter = require('./routes/analytics');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security & HTTP middleware
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

if (config.nodeEnv !== 'test') {
  app.use(morgan(config.isProduction ? 'combined' : 'dev'));
}

// Global API rate limiter
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' },
});
app.use('/api', apiLimiter);

// Interactive API Docs (OpenAPI / Swagger UI)
app.get('/api/docs.json', (_req, res) => {
  res.json(openApiSpec);
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

// API Routes
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/centres', centresRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/prices', pricesRouter);
app.use('/api/store', storeRouter);
app.use('/api/analytics', analyticsRouter);

// Root info endpoint
app.get('/', (_req, res) => {
  res.json({
    service: 'SAHI DAAM CONNECT API',
    tagline: 'Har Fasal, Sahi Daam',
    version: '1.0.0',
    health: '/api/health',
    docs: '/api/docs',
    openapi: '/api/docs.json',
  });
});

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
