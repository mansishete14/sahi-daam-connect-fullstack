const express = require('express');
const { z } = require('zod');
const db = require('../../db');
const config = require('../config');
const { AppError } = require('../utils/errors');
const { asyncHandler } = require('../utils/asyncHandler');
const { validate } = require('../middleware/validate');
const { authenticate, requireRoles, canAccessCentre } = require('../middleware/auth');
const { expectedWait, haversineKm } = require('../services/throughput');
const { sendSms } = require('../services/sms');
const { logAudit } = require('../services/audit');

const router = express.Router();

const createBookingSchema = z.object({
  farmerName: z.string().trim().min(2).max(80),
  mobile: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => v.length === 10, 'Mobile number must be 10 digits'),
  village: z.string().trim().max(60).optional().nullable(),
  crop: z.string().trim().min(2).max(40),
  quantity: z.coerce.number().min(0.5).max(500),
  vehicleType: z.enum(['tractor', 'pickup', 'truck', 'bullock']).optional().nullable(),
  centreId: z.string().trim().min(1).max(20),
  bookingDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  slotTime: z.string().trim().min(3).max(20),
  source: z.enum(['APP', 'HELPLINE', 'IVR']).default('APP'),
});

const lookupQuerySchema = z.object({
  query: z.string().trim().min(3).max(30),
});

const checkinSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

const rerouteSchema = z.object({
  targetCentreId: z.string().trim().min(1).max(20),
  slotTime: z.string().trim().min(3).max(20).optional(),
});

const listQuerySchema = z.object({
  centreId: z.string().trim().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  status: z
    .enum(['PENDING', 'CONFIRMED', 'ARRIVED', 'RECEIVED', 'COMPLETED', 'CANCELLED'])
    .optional(),
  source: z.enum(['APP', 'HELPLINE', 'IVR']).optional(),
  search: z.string().trim().max(60).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

const updateBookingSchema = z
  .object({
    status: z
      .enum(['PENDING', 'CONFIRMED', 'ARRIVED', 'RECEIVED', 'COMPLETED', 'CANCELLED'])
      .optional(),
    qualityStatus: z.enum(['PENDING', 'PASSED', 'FAILED']).optional(),
    paymentStatus: z.enum(['PENDING', 'PROCESSING', 'PAID']).optional(),
    weightQtl: z.coerce.number().min(0).max(500).nullable().optional(),
    paymentAmount: z.coerce.number().min(0).nullable().optional(),
    slotTime: z.string().trim().min(3).max(20).optional(),
    bookingDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    centreId: z.string().trim().min(1).max(20).optional(),
    notes: z.string().trim().max(300).nullable().optional(),
  })
  .refine((p) => Object.keys(p).length > 0, 'At least one field must be provided');

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// POST /api/bookings — unified creation for APP, HELPLINE, and IVR
router.post(
  '/',
  validate(createBookingSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;
    const bookingDate = data.bookingDate || todayISO();

    const centreRes = await db.query(
      'SELECT id, name, lanes, is_active FROM centres WHERE id = $1',
      [data.centreId],
    );
    const centre = centreRes.rows[0];
    if (!centre) {
      throw new AppError(400, 'Invalid procurement centre selected');
    }
    if (!centre.is_active) {
      throw new AppError(409, 'Selected procurement centre is temporarily unavailable');
    }

    const farmerRes = await db.query('SELECT id FROM farmers WHERE mobile = $1', [data.mobile]);
    const farmerId = farmerRes.rows[0]?.id || null;

    const insertRes = await db.query(
      `INSERT INTO bookings (
         farmer_name, mobile, farmer_id, village, crop, quantity,
         vehicle_type, centre_id, centre_name, booking_date, slot_time, source
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, token_no, farmer_name, mobile, crop, quantity, vehicle_type,
                 centre_id, centre_name, booking_date, slot_time, source,
                 queue_position, status, quality_status, payment_status, created_at`,
      [
        data.farmerName,
        data.mobile,
        farmerId,
        data.village ?? null,
        data.crop,
        data.quantity,
        data.vehicleType ?? null,
        centre.id,
        centre.name,
        bookingDate,
        data.slotTime,
        data.source,
      ],
    );

    const row = insertRes.rows[0];

    const aheadRes = await db.query(
      `SELECT COUNT(*)::int AS ahead
       FROM bookings
       WHERE centre_id = $1
         AND booking_date = $2
         AND status IN ('PENDING', 'CONFIRMED', 'ARRIVED')
         AND queue_position < $3`,
      [centre.id, bookingDate, row.queue_position],
    );

    const ahead = Number(aheadRes.rows[0]?.ahead || 0);
    const waitMin = expectedWait(ahead, Number(centre.lanes));

    const sms =
      data.source === 'IVR'
        ? await sendSms(
            data.mobile,
            `SAHI DAAM: टोकन ${row.token_no}, ${centre.name}, ${bookingDate} ${row.slot_time}. तुमच्या आधी ${ahead} शेतकरी.`,
          )
        : { sent: false };

    res.status(201).json({
      booking: row,
      ahead,
      estimatedWaitMin: waitMin,
      smsSent: sms.sent,
    });
  }),
);

// GET /api/bookings/lookup?query=SD-001 or 10-digit mobile
router.get(
  '/lookup',
  validate(lookupQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const rawQuery = req.query.query;
    const digits = rawQuery.replace(/\D/g, '');
    const isMobile = digits.length === 10;

    const result = isMobile
      ? await db.query(
          `SELECT b.id, b.token_no, b.farmer_name, b.village, b.crop, b.quantity,
                  b.vehicle_type, b.centre_id, b.centre_name, b.booking_date, b.slot_time,
                  b.source, b.queue_position, b.status, b.checked_in_at,
                  b.quality_status, b.weight_qtl, b.payment_status, b.payment_amount,
                  c.lanes, c.lat, c.lng
           FROM bookings b
           JOIN centres c ON c.id = b.centre_id
           WHERE b.mobile = $1
           ORDER BY b.created_at DESC
           LIMIT 1`,
          [digits],
        )
      : await db.query(
          `SELECT b.id, b.token_no, b.farmer_name, b.village, b.crop, b.quantity,
                  b.vehicle_type, b.centre_id, b.centre_name, b.booking_date, b.slot_time,
                  b.source, b.queue_position, b.status, b.checked_in_at,
                  b.quality_status, b.weight_qtl, b.payment_status, b.payment_amount,
                  c.lanes, c.lat, c.lng
           FROM bookings b
           JOIN centres c ON c.id = b.centre_id
           WHERE upper(b.token_no) = upper($1)
           LIMIT 1`,
          [rawQuery],
        );

    const row = result.rows[0];
    if (!row) {
      return res.json({ found: false });
    }

    const aheadRes = await db.query(
      `SELECT COUNT(*)::int AS ahead
       FROM bookings
       WHERE centre_id = $1
         AND booking_date = $2
         AND status IN ('PENDING', 'CONFIRMED', 'ARRIVED')
         AND queue_position < $3`,
      [row.centre_id, row.booking_date, row.queue_position],
    );

    const ahead = Number(aheadRes.rows[0]?.ahead || 0);
    const estimatedWaitMin = expectedWait(ahead, Number(row.lanes));

    const { lanes, lat, lng, ...booking } = row;
    return res.json({
      found: true,
      booking,
      ahead,
      estimatedWaitMin,
      centreLocation: { lat: Number(lat), lng: Number(lng) },
    });
  }),
);

// POST /api/bookings/:tokenNo/checkin — GPS proximity check-in
router.post(
  '/:tokenNo/checkin',
  validate(checkinSchema),
  asyncHandler(async (req, res) => {
    const tokenNo = req.params.tokenNo.toUpperCase();
    const { lat, lng } = req.body;

    const result = await db.query(
      `SELECT b.id, b.token_no, b.status, b.centre_id, c.lat, c.lng, c.name
       FROM bookings b
       JOIN centres c ON c.id = b.centre_id
       WHERE upper(b.token_no) = $1`,
      [tokenNo],
    );

    const booking = result.rows[0];
    if (!booking) {
      throw new AppError(404, 'Booking token not found');
    }

    if (['COMPLETED', 'CANCELLED'].includes(booking.status)) {
      throw new AppError(409, `Cannot check in a ${booking.status.toLowerCase()} booking`);
    }

    const distanceKm = haversineKm(lat, lng, Number(booking.lat), Number(booking.lng));
    if (distanceKm > config.checkin.maxRadiusKm) {
      throw new AppError(
        400,
        `Too far from ${booking.name}. Must be within ${config.checkin.maxRadiusKm} km (currently ${distanceKm} km away).`,
        { distanceKm, maxRadiusKm: config.checkin.maxRadiusKm },
      );
    }

    const updated = await db.query(
      `UPDATE bookings
       SET status = 'ARRIVED',
           checked_in_at = COALESCE(checked_in_at, now()),
           checkin_distance_km = $1
       WHERE id = $2
       RETURNING id, token_no, status, checked_in_at, checkin_distance_km, centre_id, centre_name`,
      [distanceKm, booking.id],
    );

    res.json({
      message: 'Check-in successful',
      distanceKm,
      booking: updated.rows[0],
    });
  }),
);

// POST /api/bookings/:tokenNo/reroute — move booking to another active centre
router.post(
  '/:tokenNo/reroute',
  validate(rerouteSchema),
  asyncHandler(async (req, res) => {
    const tokenNo = req.params.tokenNo.toUpperCase();
    const { targetCentreId, slotTime } = req.body;

    const updated = await db.withTransaction(async (client) => {
      const bookingRes = await client.query(
        'SELECT id, token_no, centre_id, booking_date, status, slot_time FROM bookings WHERE upper(token_no) = $1 FOR UPDATE',
        [tokenNo],
      );
      const booking = bookingRes.rows[0];
      if (!booking) throw new AppError(404, 'Booking token not found');
      if (['COMPLETED', 'CANCELLED'].includes(booking.status)) {
        throw new AppError(409, `Cannot reroute a ${booking.status.toLowerCase()} booking`);
      }

      const centreRes = await client.query(
        'SELECT id, name, is_active FROM centres WHERE id = $1',
        [targetCentreId],
      );
      const target = centreRes.rows[0];
      if (!target) throw new AppError(400, 'Target procurement centre not found');
      if (!target.is_active) {
        throw new AppError(409, 'Target procurement centre is currently unavailable');
      }

      await client.query(
        'SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))',
        [target.id, String(booking.booking_date).slice(0, 10)],
      );
      const posRes = await client.query(
        `SELECT COALESCE(MAX(queue_position), 0) + 1 AS next_pos
         FROM bookings
         WHERE centre_id = $1 AND booking_date = $2`,
        [target.id, booking.booking_date],
      );
      const nextPos = Number(posRes.rows[0].next_pos);

      const updateRes = await client.query(
        `UPDATE bookings
         SET centre_id = $1,
             centre_name = $2,
             queue_position = $3,
             slot_time = COALESCE($4, slot_time)
         WHERE id = $5
         RETURNING id, token_no, centre_id, centre_name, booking_date, slot_time, queue_position, status`,
        [target.id, target.name, nextPos, slotTime ?? null, booking.id],
      );

      return { previousCentreId: booking.centre_id, booking: updateRes.rows[0] };
    });

    await logAudit({
      actorId: null,
      actorRole: 'farmer',
      action: 'BOOKING_REROUTED',
      entityType: 'booking',
      entityId: updated.booking.id,
      details: {
        tokenNo: updated.booking.token_no,
        fromCentreId: updated.previousCentreId,
        toCentreId: updated.booking.centre_id,
      },
    });

    res.json({
      message: `Booking moved to ${updated.booking.centre_name}`,
      booking: updated.booking,
    });
  }),
);

// GET /api/bookings — staff-only, centre-scoped for operators
router.get(
  '/',
  authenticate,
  requireRoles('admin', 'operator'),
  validate(listQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { centreId, date, status, source, search, limit, offset } = req.query;
    const conditions = [];
    const values = [];
    let idx = 1;

    if (req.user.role === 'operator') {
      conditions.push(`centre_id = $${idx++}`);
      values.push(req.user.centreId);
    } else if (centreId) {
      conditions.push(`centre_id = $${idx++}`);
      values.push(centreId);
    }

    if (date) {
      conditions.push(`booking_date = $${idx++}`);
      values.push(date);
    }
    if (status) {
      conditions.push(`status = $${idx++}`);
      values.push(status);
    }
    if (source) {
      conditions.push(`source = $${idx++}`);
      values.push(source);
    }
    if (search) {
      conditions.push(`(token_no ILIKE $${idx} OR farmer_name ILIKE $${idx} OR mobile LIKE $${idx})`);
      values.push(`%${search}%`);
      idx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRes = await db.query(
      `SELECT COUNT(*)::int AS total FROM bookings ${where}`,
      values,
    );

    const listRes = await db.query(
      `SELECT id, token_no, farmer_name, mobile, village, crop, quantity, vehicle_type,
              centre_id, centre_name, booking_date, slot_time, source, queue_position,
              status, checked_in_at, quality_status, weight_qtl, payment_status,
              payment_amount, notes, created_at, updated_at
       FROM bookings
       ${where}
       ORDER BY booking_date DESC, queue_position ASC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...values, limit, offset],
    );

    res.json({
      total: Number(countRes.rows[0]?.total || 0),
      limit,
      offset,
      bookings: listRes.rows,
    });
  }),
);

// PATCH /api/bookings/:id — staff-only update
router.patch(
  '/:id',
  authenticate,
  requireRoles('admin', 'operator'),
  validate(updateBookingSchema),
  asyncHandler(async (req, res) => {
    const existingRes = await db.query(
      'SELECT id, centre_id FROM bookings WHERE id = $1',
      [req.params.id],
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new AppError(404, 'Booking not found');
    }
    if (!canAccessCentre(req.user, existing.centre_id)) {
      throw new AppError(403, 'You do not have access to bookings for this centre');
    }

    const fields = [];
    const values = [];
    let idx = 1;

    const fieldMap = {
      status: 'status',
      qualityStatus: 'quality_status',
      paymentStatus: 'payment_status',
      weightQtl: 'weight_qtl',
      paymentAmount: 'payment_amount',
      slotTime: 'slot_time',
      bookingDate: 'booking_date',
      notes: 'notes',
    };

    for (const [key, column] of Object.entries(fieldMap)) {
      if (req.body[key] !== undefined) {
        fields.push(`${column} = $${idx++}`);
        values.push(req.body[key]);
      }
    }

    if (req.body.centreId !== undefined) {
      if (!canAccessCentre(req.user, req.body.centreId)) {
        throw new AppError(403, 'Operators cannot transfer bookings outside their centre');
      }
      const cRes = await db.query('SELECT id, name FROM centres WHERE id = $1', [req.body.centreId]);
      if (cRes.rows.length === 0) {
        throw new AppError(400, 'Target centre not found');
      }
      fields.push(`centre_id = $${idx++}`);
      values.push(cRes.rows[0].id);
      fields.push(`centre_name = $${idx++}`);
      values.push(cRes.rows[0].name);
    }

    values.push(req.params.id);
    const updatedRes = await db.query(
      `UPDATE bookings
       SET ${fields.join(', ')}
       WHERE id = $${idx}
       RETURNING *`,
      values,
    );

    await logAudit({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: 'BOOKING_UPDATED',
      entityType: 'booking',
      entityId: req.params.id,
      details: req.body,
    });

    res.json({ booking: updatedRes.rows[0] });
  }),
);

// DELETE /api/bookings/:id — admin only
router.delete(
  '/:id',
  authenticate,
  requireRoles('admin'),
  asyncHandler(async (req, res) => {
    const result = await db.query(
      'DELETE FROM bookings WHERE id = $1 RETURNING id, token_no',
      [req.params.id],
    );
    if (result.rows.length === 0) {
      throw new AppError(404, 'Booking not found');
    }

    await logAudit({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: 'BOOKING_DELETED',
      entityType: 'booking',
      entityId: req.params.id,
      details: { tokenNo: result.rows[0].token_no },
    });

    res.json({ message: 'Booking deleted', tokenNo: result.rows[0].token_no });
  }),
);

module.exports = router;
