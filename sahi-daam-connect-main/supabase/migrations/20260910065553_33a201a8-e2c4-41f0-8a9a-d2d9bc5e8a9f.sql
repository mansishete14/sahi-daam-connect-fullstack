-- SAHI DAAM initial schema (reviewed): centre-scoped staff access, no demo PII.
CREATE TYPE public.staff_role AS ENUM ('admin','operator');
CREATE TYPE public.booking_source AS ENUM ('APP','HELPLINE','IVR');
CREATE TYPE public.booking_state AS ENUM ('PENDING','CONFIRMED','ARRIVED','RECEIVED','COMPLETED','CANCELLED');
CREATE TYPE public.quality_state AS ENUM ('PENDING','PASSED','FAILED');
CREATE TYPE public.payment_state AS ENUM ('PENDING','PROCESSING','PAID');

CREATE TABLE public.centres (
  id text PRIMARY KEY,
  name text NOT NULL,
  district text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.centres (id, name, district) VALUES
  ('c-a','Shree Krushi Procurement Centre, Nagpur','Nagpur'),
  ('c-b','Wardha Procurement Centre','Wardha'),
  ('c-c','Bhandara Procurement Centre','Bhandara'),
  ('c-d','Amravati Procurement Centre','Amravati');

CREATE TABLE public.staff_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.staff_role NOT NULL,
  centre_id text REFERENCES public.centres(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_role_centre_check CHECK (
    (role = 'admin' AND centre_id IS NULL) OR
    (role = 'operator' AND centre_id IS NOT NULL)
  ),
  UNIQUE (user_id)
);

CREATE OR REPLACE FUNCTION public.has_staff_role(_user_id uuid, _role public.staff_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.staff_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.staff_roles WHERE user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.can_access_centre(_user_id uuid, _centre_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles sr
    WHERE sr.user_id = _user_id
      AND (sr.role = 'admin' OR (sr.role = 'operator' AND sr.centre_id = _centre_id))
  )
$$;

ALTER TABLE public.centres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.centres TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.centres TO authenticated;
GRANT SELECT ON public.staff_roles TO authenticated;
GRANT ALL ON public.centres, public.staff_roles TO service_role;

CREATE POLICY "active centres are public" ON public.centres
  FOR SELECT TO anon, authenticated USING (is_active = true OR public.has_staff_role(auth.uid(), 'admin'));
CREATE POLICY "admins manage centres" ON public.centres
  FOR ALL TO authenticated USING (public.has_staff_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_staff_role(auth.uid(), 'admin'));
CREATE POLICY "staff read own role or admins read all" ON public.staff_roles
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_staff_role(auth.uid(), 'admin'));
CREATE POLICY "admins add staff" ON public.staff_roles
  FOR INSERT TO authenticated WITH CHECK (public.has_staff_role(auth.uid(), 'admin'));
CREATE POLICY "admins update staff" ON public.staff_roles
  FOR UPDATE TO authenticated USING (public.has_staff_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_staff_role(auth.uid(), 'admin'));
CREATE POLICY "admins remove staff" ON public.staff_roles
  FOR DELETE TO authenticated USING (public.has_staff_role(auth.uid(), 'admin'));

CREATE SEQUENCE public.sahi_token_seq START 1;
CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_no text NOT NULL UNIQUE DEFAULT ('SD-' || lpad(nextval('public.sahi_token_seq')::text, 3, '0')),
  farmer_name text NOT NULL CHECK (char_length(trim(farmer_name)) BETWEEN 2 AND 80),
  mobile text NOT NULL CHECK (mobile ~ '^[0-9]{10}$'),
  farmer_id text,
  village text,
  crop text NOT NULL CHECK (char_length(trim(crop)) BETWEEN 2 AND 40),
  quantity numeric NOT NULL DEFAULT 0 CHECK (quantity >= 0.5 AND quantity <= 500),
  centre_id text NOT NULL REFERENCES public.centres(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  centre_name text NOT NULL,
  booking_date date NOT NULL DEFAULT current_date,
  slot_time text NOT NULL,
  source public.booking_source NOT NULL DEFAULT 'APP',
  queue_position integer CHECK (queue_position IS NULL OR queue_position > 0),
  status public.booking_state NOT NULL DEFAULT 'CONFIRMED',
  quality_status public.quality_state NOT NULL DEFAULT 'PENDING',
  weight_qtl numeric CHECK (weight_qtl IS NULL OR (weight_qtl >= 0 AND weight_qtl <= 500)),
  payment_status public.payment_state NOT NULL DEFAULT 'PENDING',
  notes text CHECK (notes IS NULL OR char_length(notes) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX bookings_centre_date_idx ON public.bookings (centre_id, booking_date);
CREATE INDEX bookings_mobile_idx ON public.bookings (mobile);
CREATE INDEX bookings_date_status_idx ON public.bookings (booking_date, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.sahi_token_seq TO authenticated, service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff read assigned centre bookings" ON public.bookings
  FOR SELECT TO authenticated USING (public.can_access_centre(auth.uid(), centre_id));
CREATE POLICY "staff create assigned centre bookings" ON public.bookings
  FOR INSERT TO authenticated WITH CHECK (public.can_access_centre(auth.uid(), centre_id));
CREATE POLICY "staff update assigned centre bookings" ON public.bookings
  FOR UPDATE TO authenticated USING (public.can_access_centre(auth.uid(), centre_id))
  WITH CHECK (public.can_access_centre(auth.uid(), centre_id));
CREATE POLICY "admins delete bookings" ON public.bookings
  FOR DELETE TO authenticated USING (public.has_staff_role(auth.uid(), 'admin'));

-- Serialize queue allocation for each centre/day to avoid duplicate positions
-- when two bookings are created at nearly the same time.
CREATE OR REPLACE FUNCTION public.set_booking_queue_position()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.queue_position IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext(NEW.centre_id), hashtext(NEW.booking_date::text));
    SELECT COALESCE(MAX(b.queue_position), 0) + 1 INTO NEW.queue_position
    FROM public.bookings b
    WHERE b.centre_id = NEW.centre_id AND b.booking_date = NEW.booking_date;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER bookings_set_queue_position BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_booking_queue_position();

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER bookings_touch_updated_at BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER centres_touch_updated_at BEFORE UPDATE ON public.centres
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
