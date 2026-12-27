const express = require('express');
const db = require('../../db');
const { asyncHandler } = require('../utils/asyncHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const {
  AVG_SERVICE_MIN,
  expectedWait,
  loadPercent,
  loadStatus,
  loadLevelFromStatus,
  forecastCongestion,
  DEFAULT_HOURLY_ARRIVALS,
} = require('../services/throughput');

const router = express.Router();

// GET /api/analytics/admin — centre-scoped for operators, optional ?centreId= for admins
router.get(
  '/admin',
  authenticate,
  requireRoles('admin', 'operator'),
  asyncHandler(async (req, res) => {
    const centreFilter =
      req.user.role === 'operator' ? req.user.centreId : req.query.centreId || null;

    const params = [];
    let centreWhere = '';
    if (centreFilter) {
      params.push(centreFilter);
      centreWhere = 'AND centre_id = $1';
    }

    const statsRes = await db.query(
      `SELECT
         COUNT(*)::int AS today_bookings,
         COUNT(*) FILTER (WHERE status = 'ARRIVED')::int AS checked_in,
         COUNT(*) FILTER (WHERE status IN ('PENDING', 'CONFIRMED'))::int AS waiting,
         COUNT(*) FILTER (WHERE status = 'RECEIVED')::int AS processing,
         COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed,
         COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled,
         COALESCE(SUM(weight_qtl), 0)::float AS procured_qtl
       FROM bookings
       WHERE booking_date = current_date ${centreWhere}`,
      params,
    );

    const farmersRes = await db.query('SELECT COUNT(*)::int AS total FROM farmers');
    const row = statsRes.rows[0];
    const forecast = forecastCongestion(DEFAULT_HOURLY_ARRIVALS);

    res.json({
      scope: centreFilter ? { centreId: centreFilter } : { centreId: 'all' },
      stats: {
        registeredFarmers: Number(farmersRes.rows[0]?.total || 0),
        todayBookings: Number(row.today_bookings || 0),
        checkedIn: Number(row.checked_in || 0),
        waiting: Number(row.waiting || 0),
        processing: Number(row.processing || 0),
        completed: Number(row.completed || 0),
        cancelled: Number(row.cancelled || 0),
        procuredQtl: Number(row.procured_qtl || 0),
        avgProcessingMin: AVG_SERVICE_MIN,
      },
      congestionForecast: forecast,
    });
  }),
);

// GET /api/analytics/gov — district-wide overview (admin only)
router.get(
  '/gov',
  authenticate,
  requireRoles('admin'),
  asyncHandler(async (_req, res) => {
    const centresRes = await db.query(
      `SELECT
         c.id, c.name, c.district, c.lanes, c.capacity_per_hour, c.is_active,
         COUNT(b.id) FILTER (
           WHERE b.booking_date = current_date
             AND b.status IN ('PENDING', 'CONFIRMED', 'ARRIVED')
         )::int AS queue_count,
         COALESCE(SUM(b.weight_qtl) FILTER (WHERE b.booking_date = current_date), 0)::float AS today_qtl,
         COALESCE(SUM(b.payment_amount) FILTER (WHERE b.payment_status <> 'PAID'), 0)::float AS pending_payment_amount
       FROM centres c
       LEFT JOIN bookings b ON b.centre_id = c.id
       GROUP BY c.id
       ORDER BY c.id ASC`,
    );

    const farmersRes = await db.query('SELECT COUNT(*)::int AS total FROM farmers');
    const cropRes = await db.query(
      `SELECT crop, COUNT(*)::int AS count, COALESCE(SUM(quantity), 0)::float AS total_qtl
       FROM bookings
       WHERE status <> 'CANCELLED'
       GROUP BY crop
       ORDER BY total_qtl DESC`,
    );

    const centres = centresRes.rows.map((c) => {
      const queue = Number(c.queue_count || 0);
      const waitMin = expectedWait(queue, Number(c.lanes));
      const loadPct = loadPercent(queue, Number(c.capacity_per_hour));
      const status = loadStatus(loadPct);
      return {
        id: c.id,
        name: c.name,
        district: c.district,
        isOpen: c.is_active,
        queue,
        waitMin,
        loadPct,
        status,
        load: loadLevelFromStatus(status),
        todayQtl: Number(c.today_qtl || 0),
      };
    });

    const avgWaitMin =
      centres.length > 0
        ? Math.round(centres.reduce((acc, c) => acc + c.waitMin, 0) / centres.length)
        : 0;
    const avgUtilPct =
      centres.length > 0
        ? Math.round(centres.reduce((acc, c) => acc + c.loadPct, 0) / centres.length)
        : 0;
    const todayProcurementQtl = centresRes.rows.reduce(
      (acc, c) => acc + Number(c.today_qtl || 0),
      0,
    );
    const pendingPaymentAmount = centresRes.rows.reduce(
      (acc, c) => acc + Number(c.pending_payment_amount || 0),
      0,
    );

    res.json({
      stats: {
        totalFarmers: Number(farmersRes.rows[0]?.total || 0),
        totalCentres: centres.length,
        todayProcurementQtl,
        pendingPaymentAmount,
        avgWaitingMin: avgWaitMin,
        utilisationPct: avgUtilPct,
      },
      centres,
      cropDistribution: cropRes.rows,
    });
  }),
);

module.exports = router;
