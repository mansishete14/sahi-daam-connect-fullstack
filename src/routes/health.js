const express = require('express');
const db = require('../../db');

const router = express.Router();

router.get('/', async (_req, res) => {
  const dbStatus = await db.checkHealth();
  const statusCode = dbStatus.ok ? 200 : 503;

  res.status(statusCode).json({
    status: dbStatus.ok ? 'ok' : 'degraded',
    service: 'sahi-daam-connect-backend',
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: dbStatus.ok
      ? { status: 'connected', latencyMs: dbStatus.latencyMs }
      : { status: 'disconnected' },
  });
});

module.exports = router;
