const express = require('express');
const { z } = require('zod');
const db = require('../../db');
const { AppError } = require('../utils/errors');
const { asyncHandler } = require('../utils/asyncHandler');
const { validate } = require('../middleware/validate');
const { authenticate, requireRoles } = require('../middleware/auth');
const {
  expectedWait,
  loadPercent,
  loadStatus,
  loadLevelFromStatus,
  rankCentres,
  recommendSlot,
  reroutePlan,
  DEFAULT_SLOT_CANDIDATES,
} = require('../services/throughput');
const { logAudit } = require('../services/audit');

const router = express.Router();

const recommendQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

const patchCentreSchema = z
  .object({
    isActive: z.boolean().optional(),
    maintenanceReason: z.string().trim().max(200).nullable().optional(),
    lanes: z.coerce.number().int().min(1).max(50).optional(),
    capacityPerHour: z.coerce.number().int().min(1).max(500).optional(),
  })
  .refine((p) => Object.keys(p).length > 0, 'At least one field is required');

async function loadCentresWithQueue() {
  const result = await db.query(
    `SELECT
       c.id, c.name, c.name_mr, c.name_hi, c.district, c.lat, c.lng,
       c.lanes, c.capacity_per_hour, c.is_active, c.maintenance_reason,
       COUNT(b.id) FILTER (
         WHERE b.booking_date = current_date
           AND b.status IN ('PENDING', 'CONFIRMED', 'ARRIVED')
       )::int AS queue_count
     FROM centres c
     LEFT JOIN bookings b ON b.centre_id = c.id
     GROUP BY c.id
     ORDER BY c.id ASC`,
  );

  return result.rows.map((row) => {
    const queue = Number(row.queue_count || 0);
    const lanes = Number(row.lanes);
    const capacityPerHour = Number(row.capacity_per_hour);
    const waitMin = expectedWait(queue, lanes);
    const loadPct = loadPercent(queue, capacityPerHour);
    const statusCode = loadStatus(loadPct);

    return {
      id: row.id,
      name: row.name,
      names: {
        en: row.name,
        mr: row.name_mr || row.name,
        hi: row.name_hi || row.name,
      },
      district: row.district,
      lat: Number(row.lat),
      lng: Number(row.lng),
      lanes,
      capacityPerHour,
      isOpen: row.is_active,
      maintenanceReason: row.maintenance_reason,
      queue,
      waitMin,
      loadPct,
      loadStatus: statusCode,
      load: loadLevelFromStatus(statusCode),
    };
  });
}

// GET /api/centres
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const includeInactive = req.query.includeInactive === 'true';
    const centres = await loadCentresWithQueue();
    const filtered = includeInactive ? centres : centres.filter((c) => c.isOpen);
    res.json({ centres: filtered });
  }),
);

// GET /api/centres/recommend?lat=&lng=
router.get(
  '/recommend',
  validate(recommendQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { lat, lng } = req.query;
    const centres = await loadCentresWithQueue();
    const farmerLocation =
      lat !== undefined && lng !== undefined ? { lat, lng } : null;
    const ranked = rankCentres(centres, farmerLocation);

    res.json({
      recommended: ranked[0] || null,
      centres: ranked,
    });
  }),
);

// GET /api/centres/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const centres = await loadCentresWithQueue();
    const centre = centres.find((c) => c.id === req.params.id);
    if (!centre) {
      throw new AppError(404, 'Procurement centre not found');
    }
    res.json({ centre });
  }),
);

// GET /api/centres/:id/slots?date=YYYY-MM-DD
router.get(
  '/:id/slots',
  asyncHandler(async (req, res) => {
    const centres = await loadCentresWithQueue();
    const centre = centres.find((c) => c.id === req.params.id);
    if (!centre) {
      throw new AppError(404, 'Procurement centre not found');
    }

    const bookingDate =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : new Date().toISOString().slice(0, 10);

    const slotCountsRes = await db.query(
      `SELECT slot_time, COUNT(*)::int AS booked
       FROM bookings
       WHERE centre_id = $1
         AND booking_date = $2
         AND status <> 'CANCELLED'
       GROUP BY slot_time`,
      [centre.id, bookingDate],
    );

    const bookedBySlot = new Map(
      slotCountsRes.rows.map((r) => [r.slot_time, Number(r.booked)]),
    );

    const candidates = DEFAULT_SLOT_CANDIDATES.map((s) => ({
      ...s,
      expectedArrivals: Math.max(bookedBySlot.get(s.time) ?? 0, s.expectedArrivals),
      bookedCount: bookedBySlot.get(s.time) ?? 0,
    }));

    const recommendation = recommendSlot(
      candidates,
      centre.loadPct,
      centre.lanes,
      centre.capacityPerHour,
    );

    res.json({
      centreId: centre.id,
      date: bookingDate,
      centreLoadPct: centre.loadPct,
      ...recommendation,
    });
  }),
);

// GET /api/centres/:id/reroute?farmers=1
router.get(
  '/:id/reroute',
  asyncHandler(async (req, res) => {
    const centres = await loadCentresWithQueue();
    const centre = centres.find((c) => c.id === req.params.id);
    if (!centre) {
      throw new AppError(404, 'Procurement centre not found');
    }

    const nFarmers = Math.max(0, Math.min(500, Number(req.query.farmers) || 1));
    const plan = reroutePlan(centre, centres, nFarmers);

    res.json({
      centre: {
        id: centre.id,
        name: centre.name,
        isOpen: centre.isOpen,
        maintenanceReason: centre.maintenanceReason,
      },
      plan,
    });
  }),
);

// PATCH /api/centres/:id (admin only)
router.patch(
  '/:id',
  authenticate,
  requireRoles('admin'),
  validate(patchCentreSchema),
  asyncHandler(async (req, res) => {
    const fields = [];
    const values = [];
    let idx = 1;

    if (req.body.isActive !== undefined) {
      fields.push(`is_active = $${idx++}`);
      values.push(req.body.isActive);
    }
    if (req.body.maintenanceReason !== undefined) {
      fields.push(`maintenance_reason = $${idx++}`);
      values.push(req.body.maintenanceReason);
    }
    if (req.body.lanes !== undefined) {
      fields.push(`lanes = $${idx++}`);
      values.push(req.body.lanes);
    }
    if (req.body.capacityPerHour !== undefined) {
      fields.push(`capacity_per_hour = $${idx++}`);
      values.push(req.body.capacityPerHour);
    }

    values.push(req.params.id);
    const result = await db.query(
      `UPDATE centres
       SET ${fields.join(', ')}
       WHERE id = $${idx}
       RETURNING id, name, district, lat, lng, lanes, capacity_per_hour, is_active, maintenance_reason, updated_at`,
      values,
    );

    if (result.rows.length === 0) {
      throw new AppError(404, 'Procurement centre not found');
    }

    await logAudit({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: 'CENTRE_UPDATED',
      entityType: 'centre',
      entityId: req.params.id,
      details: req.body,
    });

    res.json({ centre: result.rows[0] });
  }),
);

module.exports = router;
