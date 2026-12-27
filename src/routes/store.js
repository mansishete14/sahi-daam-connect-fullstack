const express = require('express');
const db = require('../../db');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

// GET /api/store/products?category=&crop=&q=
router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const { category, crop, q } = req.query;
    const conditions = [];
    const values = [];
    let idx = 1;

    if (category) {
      conditions.push(`lower(category) = lower($${idx++})`);
      values.push(String(category).trim());
    }
    if (crop) {
      conditions.push(
        `EXISTS (SELECT 1 FROM unnest(suitable_crops) sc WHERE lower(sc) = lower($${idx++}) OR lower(sc) = 'all crops')`,
      );
      values.push(String(crop).trim());
    }
    if (q) {
      conditions.push(`(name ILIKE $${idx} OR info ILIKE $${idx})`);
      values.push(`%${String(q).trim()}%`);
      idx++;
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await db.query(
      `SELECT id, name, category, suitable_crops AS crops, info, availability, verified_label AS verified
       FROM store_products
       ${where}
       ORDER BY category ASC, name ASC`,
      values,
    );

    res.json({
      products: result.rows,
      note: 'Product catalogue provides verified reference information only. Consult your local Krishi Kendra for guidance.',
    });
  }),
);

module.exports = router;
