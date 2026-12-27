# SAHI DAAM CONNECT — Backend API (Phase 1)

Production-ready Node.js, Express, and PostgreSQL REST API for **SAHI DAAM** (*"Har Fasal, Sahi Daam"*), powering the Farmer App, Procurement Centre Admin Dashboard, Government Command Dashboard, Helpline Desk, and IVR booking channels.

## Features

- **Unified Booking & Queue Engine**: `APP`, `HELPLINE`, and `IVR` bookings write into the same `bookings` table with a shared `SD-xxx` token sequence and race-safe queue numbering via PostgreSQL advisory locks (`pg_advisory_xact_lock`).
- **AI / Throughput Service** (`src/services/throughput.js`): Deterministic slot recommendation, live wait-time calculation, centre ranking by distance + queue wait, hourly congestion forecasting, and emergency re-routing plan.
- **Role-Based Auth**:
  - **Farmers**: Mobile OTP flow + registration profile + JWT.
  - **Staff (`admin` & `operator`)**: Email/password (`bcryptjs`) login + JWT. Operators are strictly scoped to their assigned procurement centre.
- **GPS Proximity Check-In**: Haversine distance verification against procurement centre coordinates.
- **Market Prices & Govt Store**: Demo APMC rates with 7-day trends (explicitly labelled `"Demo Market Data"`) and government-approved agricultural input catalogue.
- **Production Hardening**: `helmet`, configurable `cors`, `morgan` request logs, rate limiting, `zod` input validation, centralized error handler, audit logs, and graceful shutdown.

## Folder Structure

```text
app.js                      # Root entrypoint (delegates to src/server.js)
db/
  index.js                  # PostgreSQL pool, transaction helper, health check
  schema.sql                # Complete schema, enums, indexes, advisory-lock trigger
  seed.sql                  # Idempotent seed (centres, demo prices, store catalogue)
  migrate.js                # Migration + optional seed runner
  bootstrap-admin.js        # Secure admin account creator
src/
  config/index.js           # Environment config & production guards
  app.js                    # Express app & middleware pipeline
  server.js                 # HTTP server & graceful shutdown
  middleware/               # auth, validate (zod), errorHandler
  services/                 # throughput (AI), sms, audit
  utils/                    # AppError, asyncHandler
  routes/                   # health, auth, centres, bookings, prices, store, analytics
tests/
  throughput.test.js        # Unit tests for throughput & AI logic
  api.test.js               # HTTP API integration tests (mocked DB)
Dockerfile
docker-compose.yml
```

## Quick Start

### Option 1: Docker Compose (Recommended)

```bash
cp .env.example .env
docker compose up --build
```

Docker automatically creates PostgreSQL 16, applies `db/schema.sql` + `db/seed.sql`, and starts the API on `http://localhost:3000`.

### Option 2: Local Node.js + PostgreSQL

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment:
   ```bash
   cp .env.example .env
   # Edit DB_* and JWT_SECRET in .env
   ```
3. Run schema migration & seed:
   ```bash
   npm run db:migrate
   ```
4. Bootstrap the first admin account:
   ```powershell
   $env:ADMIN_EMAIL="admin@example.gov.in"
   $env:ADMIN_PASSWORD="ChangeMeStrongPass123"
   npm run bootstrap:admin
   ```
5. Start the server:
   ```bash
   npm run dev   # development (nodemon)
   npm start     # production
   ```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start server with hot reload (`nodemon`) |
| `npm start` | Start production server |
| `npm run db:setup` | Apply `db/schema.sql` only |
| `npm run db:migrate` | Apply `db/schema.sql` and `db/seed.sql` |
| `npm run bootstrap:admin` | Create/update the admin user from `ADMIN_*` env vars |
| `npm test` | Run unit & API integration tests (`node --test`) |

## Key API Endpoints

### Health & Docs
- `GET /api/health` — Liveness + DB connection status
- `GET /api/docs` — Interactive Swagger UI documentation
- `GET /api/docs.json` — Raw OpenAPI 3.0.3 specification

### Auth (`/api/auth`)
- `POST /api/auth/farmer/otp/request` — Request OTP (`{ mobile }`)
- `POST /api/auth/farmer/otp/verify` — Verify OTP & receive JWT (`{ mobile, otp }`)
- `POST /api/auth/farmer/register` — Create/update farmer profile
- `POST /api/auth/staff/login` — Staff login (`{ email, password }`)
- `POST /api/auth/staff/register` — Create operator/admin *(admin only)*
- `GET /api/auth/me` — Current user/farmer profile *(JWT required)*

### Procurement Centres (`/api/centres`)
- `GET /api/centres` — List active centres with live queue & wait time
- `GET /api/centres/recommend?lat=&lng=` — AI-ranked centres
- `GET /api/centres/:id` — Single centre details
- `GET /api/centres/:id/slots?date=YYYY-MM-DD` — Slot load + AI recommended slot
- `GET /api/centres/:id/reroute?farmers=1` — Emergency re-routing suggestion
- `PATCH /api/centres/:id` — Toggle availability / capacity *(admin only)*

### Bookings (`/api/bookings`)
- `POST /api/bookings` — Unified booking creation (`APP`, `HELPLINE`, `IVR`)
- `GET /api/bookings/lookup?query=` — Public lookup by token (`SD-001`) or 10-digit mobile
- `POST /api/bookings/:tokenNo/checkin` — GPS proximity check-in (`{ lat, lng }`)
- `POST /api/bookings/:tokenNo/reroute` — Move booking to another active centre
- `GET /api/bookings` — List/filter bookings *(staff only, centre-scoped for operators)*
- `PATCH /api/bookings/:id` — Update queue/quality/weight/payment *(staff only)*
- `DELETE /api/bookings/:id` — Delete booking *(admin only)*

### Market Prices & Store
- `GET /api/prices?crop=&district=&market=` — Demo market prices
- `GET /api/prices/:crop/trend` — 7-day demo price trend
- `GET /api/store/products?category=&crop=&q=` — Government agricultural store catalogue

### Analytics (`/api/analytics`)
- `GET /api/analytics/admin` — Centre admin stats & congestion forecast *(staff only)*
- `GET /api/analytics/gov` — District/government overview *(admin only)*

## Running Tests

```bash
npm test
```

## License

MIT © 2026
