-- =============================================================================
-- SAHI DAAM CONNECT — Seed Data (No Demo PII, Idempotent)
-- Demo market prices are illustrative MSP-like values, NOT live govt rates.
-- =============================================================================

-- Procurement Centres (Maharashtra)
INSERT INTO centres (id, name, name_mr, name_hi, district, lat, lng, lanes, capacity_per_hour, is_active)
VALUES
  ('c-a', 'Shree Krushi Procurement Centre, Nagpur', 'श्री कृषी खरेदी केंद्र, नागपूर', 'श्री कृषि खरीद केंद्र, नागपुर', 'Nagpur', 21.1458, 79.0882, 7, 25, true),
  ('c-b', 'Wardha Procurement Centre', 'वर्धा खरेदी केंद्र', 'वर्धा खरीद केंद्र', 'Wardha', 20.7453, 78.6022, 7, 25, true),
  ('c-c', 'Bhandara Procurement Centre', 'भंडारा खरेदी केंद्र', 'भंडारा खरीद केंद्र', 'Bhandara', 21.1667, 79.6500, 7, 25, true),
  ('c-d', 'Amravati Procurement Centre', 'अमरावती खरेदी केंद्र', 'अमरावती खरीद केंद्र', 'Amravati', 20.9374, 77.7796, 7, 25, true)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  name_mr = EXCLUDED.name_mr,
  name_hi = EXCLUDED.name_hi,
  district = EXCLUDED.district,
  lat = EXCLUDED.lat,
  lng = EXCLUDED.lng,
  lanes = EXCLUDED.lanes,
  capacity_per_hour = EXCLUDED.capacity_per_hour;

-- Demo Market Prices
INSERT INTO crop_prices (crop_id, name, market, district, min_price, max_price, modal_price, change_pct, is_demo)
VALUES
  ('soybean', 'Soybean', 'Nagpur APMC', 'Nagpur', 5050, 5380, 5250, -0.8, true),
  ('rice', 'Rice', 'Bhandara APMC', 'Bhandara', 3100, 3390, 3250, 2.1, true),
  ('cotton', 'Cotton', 'Wardha APMC', 'Wardha', 6950, 7420, 7200, 1.4, true),
  ('wheat', 'Wheat', 'Nagpur APMC', 'Nagpur', 2380, 2560, 2450, 0.4, true),
  ('tur', 'Tur', 'Amravati APMC', 'Amravati', 8250, 8820, 8600, 3.2, true),
  ('gram', 'Gram', 'Wardha APMC', 'Wardha', 5400, 5810, 5650, 1.1, true)
ON CONFLICT (crop_id, market) DO UPDATE SET
  min_price = EXCLUDED.min_price,
  max_price = EXCLUDED.max_price,
  modal_price = EXCLUDED.modal_price,
  change_pct = EXCLUDED.change_pct,
  is_demo = EXCLUDED.is_demo;

-- 7-Day Demo Price Trends
INSERT INTO price_trends (crop_id, day_order, day_label, price)
VALUES
  ('soybean', 1, 'Mon', 5180), ('soybean', 2, 'Tue', 5210), ('soybean', 3, 'Wed', 5290),
  ('soybean', 4, 'Thu', 5320), ('soybean', 5, 'Fri', 5270), ('soybean', 6, 'Sat', 5240), ('soybean', 7, 'Sun', 5250),
  ('rice', 1, 'Mon', 3120), ('rice', 2, 'Tue', 3150), ('rice', 3, 'Wed', 3180),
  ('rice', 4, 'Thu', 3190), ('rice', 5, 'Fri', 3220), ('rice', 6, 'Sat', 3240), ('rice', 7, 'Sun', 3250),
  ('cotton', 1, 'Mon', 7020), ('cotton', 2, 'Tue', 7080), ('cotton', 3, 'Wed', 7040),
  ('cotton', 4, 'Thu', 7110), ('cotton', 5, 'Fri', 7160), ('cotton', 6, 'Sat', 7180), ('cotton', 7, 'Sun', 7200),
  ('wheat', 1, 'Mon', 2400), ('wheat', 2, 'Tue', 2410), ('wheat', 3, 'Wed', 2420),
  ('wheat', 4, 'Thu', 2430), ('wheat', 5, 'Fri', 2440), ('wheat', 6, 'Sat', 2445), ('wheat', 7, 'Sun', 2450),
  ('tur', 1, 'Mon', 8300), ('tur', 2, 'Tue', 8360), ('tur', 3, 'Wed', 8420),
  ('tur', 4, 'Thu', 8500), ('tur', 5, 'Fri', 8540), ('tur', 6, 'Sat', 8580), ('tur', 7, 'Sun', 8600),
  ('gram', 1, 'Mon', 5520), ('gram', 2, 'Tue', 5550), ('gram', 3, 'Wed', 5580),
  ('gram', 4, 'Thu', 5610), ('gram', 5, 'Fri', 5600), ('gram', 6, 'Sat', 5630), ('gram', 7, 'Sun', 5650)
ON CONFLICT (crop_id, day_order) DO UPDATE SET
  day_label = EXCLUDED.day_label,
  price = EXCLUDED.price;

-- Government Agricultural Store Catalogue
INSERT INTO store_products (name, category, suitable_crops, info, availability, verified_label)
VALUES
  ('Certified Soybean Seed (JS-9560)', 'Seeds', ARRAY['Soybean'], 'State-certified seed lot with germination certificate. Consult your local Krishi Kendra for sowing guidance.', 'In Stock', 'Govt. Certified Seed'),
  ('Urea 46% N (Subsidised)', 'Fertilizers', ARRAY['Wheat', 'Rice'], 'Subsidised nitrogen fertiliser. Apply as per your Soil Health Card recommendation from your local Krishi Kendra.', 'In Stock', 'Govt. Approved'),
  ('Single Super Phosphate (SSP)', 'Fertilizers', ARRAY['Soybean', 'Cotton'], 'Phosphorus and sulphur source. Consult your local Krishi Kendra and Soil Health Card.', 'Limited Stock', 'Govt. Approved'),
  ('Battery Knapsack Sprayer', 'Tools', ARRAY['All crops'], 'Eligible for equipment subsidy under state farm mechanisation scheme. Check details at Krishi Kendra.', 'Subsidy Available', 'Scheme Eligible'),
  ('Rotavator (5 ft)', 'Tools', ARRAY['All crops'], 'Available on custom hiring centre rental basis.', 'On Rent', 'Scheme Eligible'),
  ('Soil Health Card Testing Kit', 'Soil Testing', ARRAY['All crops'], 'Free soil sample collection and NPK testing through your district Krishi Kendra.', 'Available', 'Govt. Programme')
ON CONFLICT (name) DO UPDATE SET
  category = EXCLUDED.category,
  suitable_crops = EXCLUDED.suitable_crops,
  info = EXCLUDED.info,
  availability = EXCLUDED.availability,
  verified_label = EXCLUDED.verified_label;
