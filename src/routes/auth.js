const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const db = require('../../db');
const config = require('../config');
const { AppError } = require('../utils/errors');
const { asyncHandler } = require('../utils/asyncHandler');
const { validate } = require('../middleware/validate');
const { authenticate, requireRoles, signToken } = require('../middleware/auth');
const { sendSms } = require('../services/sms');
const { logAudit } = require('../services/audit');

const router = express.Router();

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many OTP requests. Please try again later.' },
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
});

const mobileSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, ''))
  .refine((v) => v.length === 10, 'Mobile number must be 10 digits');

const otpRequestSchema = z.object({
  mobile: mobileSchema,
});

const otpVerifySchema = z.object({
  mobile: mobileSchema,
  otp: z.string().trim().regex(/^\d{4,6}$/, 'OTP must be 4 to 6 digits'),
});

const farmerRegisterSchema = z.object({
  name: z.string().trim().min(2).max(80),
  mobile: mobileSchema,
  village: z.string().trim().min(2).max(60).optional(),
  district: z.string().trim().min(2).max(60).optional(),
  state: z.string().trim().min(2).max(60).default('Maharashtra'),
  landAreaAcres: z.coerce.number().positive().max(500).optional(),
  crops: z.array(z.string().trim().min(2).max(40)).max(10).default([]),
  vehicleType: z.enum(['tractor', 'pickup', 'truck', 'bullock']).optional(),
  preferredCentreId: z.string().trim().min(1).max(20).optional(),
  language: z.enum(['mr', 'hi', 'en']).default('mr'),
});

const staffLoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

const staffCreateSchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(8).max(128),
    fullName: z.string().trim().min(2).max(80),
    role: z.enum(['admin', 'operator']),
    centreId: z.string().trim().min(1).max(20).nullable().optional(),
  })
  .refine(
    (data) =>
      (data.role === 'admin' && !data.centreId) ||
      (data.role === 'operator' && Boolean(data.centreId)),
    { message: 'Operators must have a centreId; admins must not have one.' },
  );

function generateOtp() {
  if (config.otp.demoOtp) return config.otp.demoOtp;
  return String(crypto.randomInt(100000, 1000000));
}

// POST /api/auth/farmer/otp/request
router.post(
  '/farmer/otp/request',
  otpLimiter,
  validate(otpRequestSchema),
  asyncHandler(async (req, res) => {
    const { mobile } = req.body;
    const otp = generateOtp();
    const codeHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + config.otp.ttlMinutes * 60 * 1000);

    await db.query(
      `INSERT INTO otp_codes (mobile, code_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [mobile, codeHash, expiresAt.toISOString()],
    );

    const sms = await sendSms(
      mobile,
      `SAHI DAAM OTP: ${otp}. Valid for ${config.otp.ttlMinutes} minutes.`,
    );

    const payload = {
      message: 'OTP sent successfully',
      expiresInSec: config.otp.ttlMinutes * 60,
      smsSent: sms.sent,
    };
    if (config.otp.demoOtp) {
      payload.demoMode = true;
    }

    res.status(200).json(payload);
  }),
);

// POST /api/auth/farmer/otp/verify
router.post(
  '/farmer/otp/verify',
  loginLimiter,
  validate(otpVerifySchema),
  asyncHandler(async (req, res) => {
    const { mobile, otp } = req.body;

    const otpResult = await db.query(
      `SELECT id, code_hash, expires_at, attempts, consumed_at
       FROM otp_codes
       WHERE mobile = $1 AND consumed_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
      [mobile],
    );

    const record = otpResult.rows[0];
    if (!record) {
      throw new AppError(401, 'OTP not found or already used');
    }

    if (new Date(record.expires_at).getTime() < Date.now()) {
      throw new AppError(401, 'OTP has expired');
    }

    if (record.attempts >= config.otp.maxAttempts) {
      throw new AppError(429, 'Maximum OTP verification attempts exceeded');
    }

    const match = await bcrypt.compare(otp, record.code_hash);
    if (!match) {
      await db.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [record.id]);
      throw new AppError(401, 'Invalid OTP');
    }

    await db.query('UPDATE otp_codes SET consumed_at = now() WHERE id = $1', [record.id]);

    const farmerResult = await db.query(
      `SELECT id, name, mobile, village, district, state, land_area_acres,
              crops, vehicle_type, preferred_centre_id, language
       FROM farmers
       WHERE mobile = $1`,
      [mobile],
    );
    const farmer = farmerResult.rows[0] || null;

    const token = signToken({
      sub: farmer ? farmer.id : `mobile:${mobile}`,
      role: 'farmer',
      mobile,
      registered: Boolean(farmer),
    });

    res.json({
      token,
      registered: Boolean(farmer),
      farmer,
    });
  }),
);

// POST /api/auth/farmer/register
router.post(
  '/farmer/register',
  validate(farmerRegisterSchema),
  asyncHandler(async (req, res) => {
    const data = req.body;

    const result = await db.query(
      `INSERT INTO farmers (
         name, mobile, village, district, state, land_area_acres,
         crops, vehicle_type, preferred_centre_id, language
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (mobile) DO UPDATE SET
         name = EXCLUDED.name,
         village = EXCLUDED.village,
         district = EXCLUDED.district,
         state = EXCLUDED.state,
         land_area_acres = EXCLUDED.land_area_acres,
         crops = EXCLUDED.crops,
         vehicle_type = EXCLUDED.vehicle_type,
         preferred_centre_id = EXCLUDED.preferred_centre_id,
         language = EXCLUDED.language
       RETURNING id, name, mobile, village, district, state, land_area_acres,
                 crops, vehicle_type, preferred_centre_id, language, created_at`,
      [
        data.name,
        data.mobile,
        data.village ?? null,
        data.district ?? null,
        data.state,
        data.landAreaAcres ?? null,
        data.crops,
        data.vehicleType ?? null,
        data.preferredCentreId ?? null,
        data.language,
      ],
    );

    const farmer = result.rows[0];
    const token = signToken({
      sub: farmer.id,
      role: 'farmer',
      mobile: farmer.mobile,
      registered: true,
    });

    res.status(201).json({ token, farmer });
  }),
);

// POST /api/auth/staff/login
router.post(
  '/staff/login',
  loginLimiter,
  validate(staffLoginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const result = await db.query(
      `SELECT id, email, password_hash, full_name, role, centre_id, is_active
       FROM staff_users
       WHERE lower(email) = lower($1)`,
      [email],
    );

    const user = result.rows[0];
    if (!user || !user.is_active) {
      throw new AppError(401, 'Invalid email or password');
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      throw new AppError(401, 'Invalid email or password');
    }

    const token = signToken({
      sub: user.id,
      role: user.role,
      email: user.email,
      centreId: user.centre_id,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        centreId: user.centre_id,
      },
    });
  }),
);

// POST /api/auth/staff/register (admin only)
router.post(
  '/staff/register',
  authenticate,
  requireRoles('admin'),
  validate(staffCreateSchema),
  asyncHandler(async (req, res) => {
    const { email, password, fullName, role, centreId } = req.body;
    const passwordHash = await bcrypt.hash(password, 12);

    const result = await db.query(
      `INSERT INTO staff_users (email, password_hash, full_name, role, centre_id)
       VALUES (lower($1), $2, $3, $4, $5)
       RETURNING id, email, full_name, role, centre_id, is_active, created_at`,
      [email, passwordHash, fullName, role, role === 'admin' ? null : centreId],
    );

    const staff = result.rows[0];
    await logAudit({
      actorId: req.user.sub,
      actorRole: req.user.role,
      action: 'STAFF_CREATED',
      entityType: 'staff_user',
      entityId: staff.id,
      details: { email: staff.email, role: staff.role, centreId: staff.centre_id },
    });

    res.status(201).json({ staff });
  }),
);

// GET /api/auth/me
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    if (req.user.role === 'farmer') {
      const result = await db.query(
        `SELECT id, name, mobile, village, district, state, land_area_acres,
                crops, vehicle_type, preferred_centre_id, language
         FROM farmers
         WHERE mobile = $1`,
        [req.user.mobile],
      );
      return res.json({
        role: 'farmer',
        mobile: req.user.mobile,
        farmer: result.rows[0] || null,
      });
    }

    const result = await db.query(
      `SELECT id, email, full_name, role, centre_id, is_active
       FROM staff_users
       WHERE id = $1`,
      [req.user.sub],
    );
    const staff = result.rows[0];
    if (!staff) {
      throw new AppError(404, 'Staff profile not found');
    }

    return res.json({
      role: staff.role,
      user: {
        id: staff.id,
        email: staff.email,
        fullName: staff.full_name,
        role: staff.role,
        centreId: staff.centre_id,
        isActive: staff.is_active,
      },
    });
  }),
);

module.exports = router;
