-- =============================================================================
-- SAHI DAAM CONNECT — PostgreSQL Schema (Phase 1 Backend)
-- Aligns with frontend domain model & Supabase migration contracts.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- Enums (idempotent creation)
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE staff_role AS ENUM ('admin', 'operator');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE booking_source AS ENUM ('APP', 'HELPLINE', 'IVR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE booking_state AS ENUM (
    'PENDING', 'CONFIRMED', 'ARRIVED', 'RECEIVED', 'COMPLETED', 'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE quality_state AS ENUM ('PENDING', 'PASSED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_state AS ENUM ('PENDING', 'PROCESSING', 'PAID');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- Procurement Centres
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS centres (
  id text PRIMARY KEY,
  name text NOT NULL,
  name_mr text,
  name_hi text,
  district text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  lanes integer NOT NULL DEFAULT 7 CHECK (lanes > 0),
  capacity_per_hour integer NOT NULL DEFAULT 25 CHECK (capacity_per_hour > 0),
  is_active boolean NOT NULL DEFAULT true,
  maintenance_reason text CHECK (maintenance_reason IS NULL OR char_length(maintenance_reason) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- Staff Users (Admin & Centre Operators)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (position('@' in email) > 1),
  password_hash text NOT NULL,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 80),
  role staff_role NOT NULL,
  centre_id text REFERENCES centres(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_role_centre_check CHECK (
    (role = 'admin' AND centre_id IS NULL) OR
    (role = 'operator' AND centre_id IS NOT NULL)
  )
);

-- -----------------------------------------------------------------------------
-- Farmers & OTP Codes
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS farmers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 80),
  mobile text NOT NULL UNIQUE CHECK (mobile ~ '^[0-9]{10}$'),
  village text,
  district text,
  state text NOT NULL DEFAULT 'Maharashtra',
  land_area_acres numeric CHECK (land_area_acres IS NULL OR (land_area_acres > 0 AND land_area_acres <= 500)),
  crops text[] NOT NULL DEFAULT '{}',
  vehicle_type text CHECK (vehicle_type IS NULL OR vehicle_type IN ('tractor', 'pickup', 'truck', 'bullock')),
  preferred_centre_id text REFERENCES centres(id) ON UPDATE CASCADE ON DELETE SET NULL,
  language text NOT NULL DEFAULT 'mr' CHECK (language IN ('mr', 'hi', 'en')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mobile text NOT NULL CHECK (mobile ~ '^[0-9]{10}$'),
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS otp_codes_mobile_idx ON otp_codes (mobile, created_at DESC);

-- -----------------------------------------------------------------------------
-- Unified Bookings (APP + HELPLINE + IVR share one token sequence & queue)
-- -----------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS sahi_token_seq START 1;

CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_no text NOT NULL UNIQUE DEFAULT ('SD-' || lpad(nextval('sahi_token_seq')::text, 3, '0')),
  farmer_name text NOT NULL CHECK (char_length(trim(farmer_name)) BETWEEN 2 AND 80),
  mobile text NOT NULL CHECK (mobile ~ '^[0-9]{10}$'),
  farmer_id uuid REFERENCES farmers(id) ON DELETE SET NULL,
  village text,
  crop text NOT NULL CHECK (char_length(trim(crop)) BETWEEN 2 AND 40),
  quantity numeric NOT NULL CHECK (quantity >= 0.5 AND quantity <= 500),
  vehicle_type text CHECK (vehicle_type IS NULL OR vehicle_type IN ('tractor', 'pickup', 'truck', 'bullock')),
  centre_id text NOT NULL REFERENCES centres(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  centre_name text NOT NULL,
  booking_date date NOT NULL DEFAULT current_date,
  slot_time text NOT NULL,
  source booking_source NOT NULL DEFAULT 'APP',
  queue_position integer CHECK (queue_position IS NULL OR queue_position > 0),
  status booking_state NOT NULL DEFAULT 'CONFIRMED',
  checked_in_at timestamptz,
  checkin_distance_km numeric,
  quality_status quality_state NOT NULL DEFAULT 'PENDING',
  weight_qtl numeric CHECK (weight_qtl IS NULL OR (weight_qtl >= 0 AND weight_qtl <= 500)),
  payment_status payment_state NOT NULL DEFAULT 'PENDING',
  payment_amount numeric CHECK (payment_amount IS NULL OR payment_amount >= 0),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS bookings_centre_date_idx ON bookings (centre_id, booking_date);
CREATE INDEX IF NOT EXISTS bookings_mobile_idx ON bookings (mobile);
CREATE INDEX IF NOT EXISTS bookings_date_status_idx ON bookings (booking_date, status);
CREATE INDEX IF NOT EXISTS bookings_farmer_id_idx ON bookings (farmer_id);

-- -----------------------------------------------------------------------------
-- Demo Market Prices & 7-Day Trend
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS crop_prices (
  id serial PRIMARY KEY,
  crop_id text NOT NULL,
  name text NOT NULL,
  market text NOT NULL,
  district text NOT NULL,
  min_price numeric NOT NULL CHECK (min_price > 0),
  max_price numeric NOT NULL CHECK (max_price >= min_price),
  modal_price numeric NOT NULL CHECK (modal_price > 0),
  change_pct numeric NOT NULL DEFAULT 0,
  is_demo boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (crop_id, market)
);

CREATE TABLE IF NOT EXISTS price_trends (
  id serial PRIMARY KEY,
  crop_id text NOT NULL,
  day_order integer NOT NULL CHECK (day_order BETWEEN 1 AND 7),
  day_label text NOT NULL,
  price numeric NOT NULL CHECK (price > 0),
  UNIQUE (crop_id, day_order)
);

-- -----------------------------------------------------------------------------
-- Government Agricultural Store Catalogue
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS store_products (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  category text NOT NULL,
  suitable_crops text[] NOT NULL DEFAULT '{}',
  info text NOT NULL,
  availability text NOT NULL,
  verified_label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- Audit Log (Staff Mutations & Reroutes)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_role text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs (created_at DESC);

-- -----------------------------------------------------------------------------
-- Functions & Triggers
-- -----------------------------------------------------------------------------

-- Serialize queue allocation per (centre_id, booking_date) with an advisory lock
CREATE OR REPLACE FUNCTION set_booking_queue_position()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.queue_position IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext(NEW.centre_id), hashtext(NEW.booking_date::text));
    SELECT COALESCE(MAX(b.queue_position), 0) + 1 INTO NEW.queue_position
    FROM bookings b
    WHERE b.centre_id = NEW.centre_id AND b.booking_date = NEW.booking_date;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookings_set_queue_position ON bookings;
CREATE TRIGGER bookings_set_queue_position
  BEFORE INSERT ON bookings
  FOR EACH ROW EXECUTE FUNCTION set_booking_queue_position();

CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS centres_touch_updated_at ON centres;
CREATE TRIGGER centres_touch_updated_at
  BEFORE UPDATE ON centres
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS staff_users_touch_updated_at ON staff_users;
CREATE TRIGGER staff_users_touch_updated_at
  BEFORE UPDATE ON staff_users
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS farmers_touch_updated_at ON farmers;
CREATE TRIGGER farmers_touch_updated_at
  BEFORE UPDATE ON farmers
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS bookings_touch_updated_at ON bookings;
CREATE TRIGGER bookings_touch_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
