const express = require('express');
const db = require('../../db');
const { AppError } = require('../utils/errors');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

// GET /api/prices?crop=&district=&market=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { crop, district, market } = req.query;
    const conditions = [];
    const values = [];
    let idx = 1;

    if (crop) {
      conditions.push(`lower(crop_id) = lower($${idx++})`);
      values.push(String(crop).trim());
    }
    if (district) {
      conditions.push(`lower(district) = lower($${idx++})`);
      values.push(String(district).trim());
    }
    if (market) {
      conditions.push(`market ILIKE $${idx++}`);
      values.push(`%${String(market).trim()}%`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await db.query(
      `SELECT crop_id AS crop, name, market, district,
              min_price::float AS min, max_price::float AS max,
              modal_price::float AS modal, modal_price::float AS price,
              change_pct::float AS change, is_demo, updated_at
       FROM crop_prices
       ${where}
       ORDER BY name ASC`,
      values,
    );

    res.json({
      dataLabel: 'Demo Market Data',
      disclaimer: 'Illustrative MSP-like rates for demonstration; not live government prices.',
      prices: result.rows,
    });
  }),
);

// GET /api/prices/:crop/trend
router.get(
  '/:crop/trend',
  asyncHandler(async (req, res) => {
    const cropId = req.params.crop.toLowerCase();
    const result = await db.query(
      `SELECT day_label AS day, price::float AS price
       FROM price_trends
       WHERE lower(crop_id) = $1
       ORDER BY day_order ASC`,
      [cropId],
    );

    if (result.rows.length === 0) {
      throw new AppError(404, `No trend data found for crop '${cropId}'`);
    }

    res.json({
      crop: cropId,
      dataLabel: 'Demo Market Data',
      trend: result.rows,
    });
  }),
);

module.exports = router;
