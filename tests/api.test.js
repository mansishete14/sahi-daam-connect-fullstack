process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-at-least-32-chars-long';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const db = require('../db');
const { signToken } = require('../src/middleware/auth');
const app = require('../src/app');

const originalQuery = db.query;
const originalCheckHealth = db.checkHealth;

const sampleCentres = [
  {
    id: 'c-a',
    name: 'Shree Krushi Procurement Centre, Nagpur',
    name_mr: 'श्री कृषी खरेदी केंद्र, नागपूर',
    name_hi: 'श्री कृषि खरीद केंद्र, नागपुर',
    district: 'Nagpur',
    lat: 21.1458,
    lng: 79.0882,
    lanes: 7,
    capacity_per_hour: 25,
    is_active: true,
    maintenance_reason: null,
    queue_count: 24,
  },
  {
    id: 'c-b',
    name: 'Wardha Procurement Centre',
    name_mr: 'वर्धा खरेदी केंद्र',
    name_hi: 'वर्धा खरीद केंद्र',
    district: 'Wardha',
    lat: 20.7453,
    lng: 78.6022,
    lanes: 7,
    capacity_per_hour: 25,
    is_active: true,
    maintenance_reason: null,
    queue_count: 7,
  },
];

test.afterEach(() => {
  db.query = originalQuery;
  db.checkHealth = originalCheckHealth;
});

test('GET / returns service metadata', async () => {
  const res = await request(app).get('/');
  assert.equal(res.status, 200);
  assert.equal(res.body.service, 'SAHI DAAM CONNECT API');
});

test('GET /api/health reports connected when DB check succeeds', async () => {
  db.checkHealth = async () => ({ ok: true, latencyMs: 3 });
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.database.status, 'connected');
});

test('GET /api/health returns 503 when DB is unreachable', async () => {
  db.checkHealth = async () => ({ ok: false, error: 'connection refused' });
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 503);
  assert.equal(res.body.status, 'degraded');
});

test('GET /api/centres returns centres with computed wait and load', async () => {
  db.query = async () => ({ rows: sampleCentres });
  const res = await request(app).get('/api/centres');
  assert.equal(res.status, 200);
  assert.equal(res.body.centres.length, 2);
  assert.equal(res.body.centres[0].id, 'c-a');
  assert.equal(res.body.centres[0].waitMin, 58);
  assert.equal(res.body.centres[0].load, 'MEDIUM'); // 24 / 25 = 96% -> YELLOW -> MEDIUM
});

test('GET /api/centres/recommend picks lowest combined score centre', async () => {
  db.query = async () => ({ rows: sampleCentres });
  const res = await request(app).get('/api/centres/recommend');
  assert.equal(res.status, 200);
  assert.equal(res.body.recommended.centre.id, 'c-b');
});

test('GET /api/centres/:id/slots recommends lowest-crowd slot', async () => {
  db.query = async (sql) => {
    if (sql.includes('FROM centres')) return { rows: sampleCentres };
    return { rows: [{ slot_time: '10:00 AM', booked: 28 }] };
  };
  const res = await request(app).get('/api/centres/c-a/slots');
  assert.equal(res.status, 200);
  assert.equal(res.body.recommended.slot.time, '11:30 AM');
});

test('POST /api/bookings validates mobile number and quantity', async () => {
  const res = await request(app).post('/api/bookings').send({
    farmerName: 'Ramesh',
    mobile: '12345',
    crop: 'Soybean',
    quantity: 10,
    centreId: 'c-a',
    slotTime: '11:30 AM',
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'Validation failed');
});

test('POST /api/bookings creates a booking and returns ahead count & wait', async () => {
  db.query = async (sql) => {
    if (sql.includes('FROM centres')) {
      return { rows: [{ id: 'c-b', name: 'Wardha Procurement Centre', lanes: 7, is_active: true }] };
    }
    if (sql.includes('FROM farmers')) {
      return { rows: [] };
    }
    if (sql.includes('INSERT INTO bookings')) {
      return {
        rows: [
          {
            id: '00000000-0000-4000-8000-000000000001',
            token_no: 'SD-008',
            farmer_name: 'Ramesh Patil',
            mobile: '9822041007',
            crop: 'Soybean',
            quantity: 18,
            centre_id: 'c-b',
            centre_name: 'Wardha Procurement Centre',
            booking_date: '2026-12-27',
            slot_time: '11:30 AM',
            source: 'APP',
            queue_position: 8,
            status: 'CONFIRMED',
          },
        ],
      };
    }
    if (sql.includes('AS ahead')) {
      return { rows: [{ ahead: 7 }] };
    }
    return { rows: [] };
  };

  const res = await request(app).post('/api/bookings').send({
    farmerName: 'Ramesh Patil',
    mobile: '9822041007',
    crop: 'Soybean',
    quantity: 18,
    centreId: 'c-b',
    slotTime: '11:30 AM',
    source: 'APP',
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.booking.token_no, 'SD-008');
  assert.equal(res.body.ahead, 7);
  assert.equal(res.body.estimatedWaitMin, 17);
});

test('POST /api/bookings/:tokenNo/checkin rejects farmer outside radius', async () => {
  db.query = async () => ({
    rows: [
      {
        id: '00000000-0000-4000-8000-000000000001',
        token_no: 'SD-008',
        status: 'CONFIRMED',
        centre_id: 'c-a',
        name: 'Shree Krushi Procurement Centre, Nagpur',
        lat: 21.1458,
        lng: 79.0882,
      },
    ],
  });

  const res = await request(app)
    .post('/api/bookings/SD-008/checkin')
    .send({ lat: 19.076, lng: 72.8777 }); // Mumbai — far from Nagpur

  assert.equal(res.status, 400);
  assert.match(res.body.error, /Too far/);
});

test('GET /api/bookings requires staff authentication', async () => {
  const unauth = await request(app).get('/api/bookings');
  assert.equal(unauth.status, 401);

  const farmerToken = signToken({ sub: 'f1', role: 'farmer', mobile: '9822041007' });
  const forbidden = await request(app)
    .get('/api/bookings')
    .set('Authorization', `Bearer ${farmerToken}`);
  assert.equal(forbidden.status, 403);
});

test('GET /api/bookings scopes operator strictly to assigned centre', async () => {
  let seenParams = null;
  db.query = async (sql, params) => {
    if (sql.includes('COUNT(*)')) {
      seenParams = params;
      return { rows: [{ total: 0 }] };
    }
    return { rows: [] };
  };

  const opToken = signToken({ sub: 'op-1', role: 'operator', centreId: 'c-b' });
  const res = await request(app)
    .get('/api/bookings?centreId=c-a')
    .set('Authorization', `Bearer ${opToken}`);

  assert.equal(res.status, 200);
  assert.deepEqual(seenParams, ['c-b']);
});

test('GET /api/prices includes Demo Market Data label', async () => {
  db.query = async () => ({
    rows: [
      {
        crop: 'soybean',
        name: 'Soybean',
        market: 'Nagpur APMC',
        district: 'Nagpur',
        min: 5050,
        max: 5380,
        modal: 5250,
        price: 5250,
        change: -0.8,
        is_demo: true,
      },
    ],
  });
  const res = await request(app).get('/api/prices');
  assert.equal(res.status, 200);
  assert.equal(res.body.dataLabel, 'Demo Market Data');
  assert.equal(res.body.prices.length, 1);
});

test('GET /api/store/products returns government store catalogue', async () => {
  db.query = async () => ({
    rows: [
      {
        id: 1,
        name: 'Certified Soybean Seed (JS-9560)',
        category: 'Seeds',
        crops: ['Soybean'],
        info: 'State-certified seed lot',
        availability: 'In Stock',
        verified: 'Govt. Certified Seed',
      },
    ],
  });
  const res = await request(app).get('/api/store/products');
  assert.equal(res.status, 200);
  assert.equal(res.body.products.length, 1);
});

test('GET /api/docs.json serves valid OpenAPI 3.0 specification', async () => {
  const res = await request(app).get('/api/docs.json');
  assert.equal(res.status, 200);
  assert.equal(res.body.openapi, '3.0.3');
  assert.ok(res.body.paths['/api/bookings']);
  assert.ok(res.body.paths['/api/centres/recommend']);
});

test('Unknown routes return clean 404 JSON', async () => {
  const res = await request(app).get('/api/does-not-exist');
  assert.equal(res.status, 404);
  assert.match(res.body.error, /Route not found/);
});
