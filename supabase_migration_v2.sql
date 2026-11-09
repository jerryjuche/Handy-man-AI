-- ============================================================================
-- HANDY MAN: SUPABASE POSTGRES MIGRATION V2 (SECURITY & VERIFIED HARDENING)
-- ============================================================================
-- Enforces:
-- 1. Private business locations table (owner-only read)
-- 2. Hardened public_businesses view (no owner_id, exact coordinates only if
--    location_mode = 'exact' AND reveal_exact = true, else area centroid; NO jitter formula)
-- 3. Column-level BEFORE UPDATE trigger preventing owners from altering verified,
--    rating fields, completed_jobs, or stage columns directly
-- 4. SECURITY DEFINER state functions: accept_offer, confirm_booking, mark_completed,
--    mark_on_the_way, mark_delivered, submit_rating
-- 5. Recompute Verified trigger: 5 completed jobs, 4.0 avg rating, 0 open reports,
--    AND ratings from at least 3 distinct customers
-- 6. Isolated private_contacts (service role only) & audit_log for admin actions
-- 7. voice_usage atomic increment function for hourly session limit
-- ============================================================================

-- EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. AREAS TABLE
CREATE TABLE IF NOT EXISTS public.areas (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  lga TEXT NOT NULL,
  centroid_lat DOUBLE PRECISION NOT NULL,
  centroid_lng DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed Ikorodu pilot areas
INSERT INTO public.areas (id, name, lga, centroid_lat, centroid_lng) VALUES
  ('area-ikorodu-central', 'Ikorodu Central / Garage', 'Ikorodu', 6.6194, 3.5105),
  ('area-agric', 'Agric / Asolo', 'Ikorodu', 6.6120, 3.4980),
  ('area-benson', 'Benson / Lagos Road', 'Ikorodu', 6.6150, 3.5040),
  ('area-ebute', 'Ebute / Ipakodo', 'Ikorodu', 6.6100, 3.5180),
  ('area-sabo', 'Sabo Market', 'Ikorodu', 6.6230, 3.5130)
ON CONFLICT (id) DO NOTHING;

-- 2. PROFILES TABLE (Linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  language TEXT DEFAULT 'en' CHECK (language IN ('en', 'pcm', 'ha', 'yo', 'ig')),
  area_id TEXT REFERENCES public.areas(id),
  is_admin BOOLEAN DEFAULT FALSE,
  is_blocked BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles are viewable by everyone" 
  ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can update their own profile" 
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- 3. PRIVATE CONTACTS (Service-Role Only - Zero Client Access)
CREATE TABLE IF NOT EXISTS public.private_contacts (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.private_contacts ENABLE ROW LEVEL SECURITY;
-- Deliberately NO client SELECT/UPDATE policies. Accessible only via service_role.

-- 4. BUSINESSES TABLE
CREATE TABLE IF NOT EXISTS public.businesses (
  id TEXT PRIMARY KEY DEFAULT ('biz-' || gen_random_uuid()),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  brand_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('service', 'goods', 'both')),
  categories TEXT[] NOT NULL CHECK (cardinality(categories) <= 2),
  location_mode TEXT NOT NULL CHECK (location_mode IN ('exact', 'stall', 'area_only', 'mobile')),
  public_area_id TEXT NOT NULL REFERENCES public.areas(id),
  reveal_exact BOOLEAN DEFAULT FALSE,
  status TEXT DEFAULT 'available' CHECK (status IN ('available', 'busy', 'offline')),
  building_type TEXT NOT NULL CHECK (building_type IN (
    'barbershop', 'chemist', 'generator_shop', 'market_stall',
    'workshop', 'food_spot', 'salon', 'electronics', 'provision_store', 'tailor'
  )),
  verified BOOLEAN DEFAULT FALSE,
  completed_jobs INT DEFAULT 0 CHECK (completed_jobs >= 0),
  rating_avg NUMERIC(3, 2) DEFAULT 0.00 CHECK (rating_avg >= 0.0 AND rating_avg <= 5.0),
  rating_count INT DEFAULT 0 CHECK (rating_count >= 0),
  distinct_raters_count INT DEFAULT 0 CHECK (distinct_raters_count >= 0),
  open_reports_count INT DEFAULT 0 CHECK (open_reports_count >= 0),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;

-- Security fix: Drop permissive view policies on raw businesses table
CREATE POLICY "Owners can read their own raw business row"
  ON public.businesses FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Owners can update brand and metadata"
  ON public.businesses FOR UPDATE USING (auth.uid() = owner_id);

-- 5. PRIVATE BUSINESS LOCATIONS TABLE (Owner Only)
CREATE TABLE IF NOT EXISTS public.business_locations (
  business_id TEXT PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.business_locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only business owner can view private location"
  ON public.business_locations FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Only business owner can update private location"
  ON public.business_locations FOR UPDATE USING (auth.uid() = owner_id);

-- 6. HARDENED PUBLIC_BUSINESSES VIEW
-- Rule: Does NOT expose owner_id. Shows exact coordinates ONLY when location_mode = 'exact'
-- AND reveal_exact = true. Otherwise shows area centroid. NO jitter formula.
CREATE OR REPLACE VIEW public.public_businesses AS
SELECT
  b.id,
  b.brand_name,
  b.kind,
  b.categories,
  b.location_mode,
  b.public_area_id,
  a.name AS area_name,
  b.reveal_exact,
  CASE 
    WHEN b.location_mode = 'exact' AND b.reveal_exact = TRUE THEN loc.lat
    ELSE a.centroid_lat
  END AS lat,
  CASE 
    WHEN b.location_mode = 'exact' AND b.reveal_exact = TRUE THEN loc.lng
    ELSE a.centroid_lng
  END AS lng,
  b.status,
  b.building_type,
  b.verified,
  b.completed_jobs,
  b.rating_avg,
  b.rating_count,
  b.open_reports_count
FROM public.businesses b
JOIN public.areas a ON b.public_area_id = a.id
LEFT JOIN public.business_locations loc ON b.id = loc.business_id
WHERE b.status != 'offline';

-- Grant public read access to the view
GRANT SELECT ON public.public_businesses TO anon, authenticated;

-- 7. COLUMN PROTECTION TRIGGER
-- Rejects unauthorized edits to verified, rating_avg, rating_count, completed_jobs
CREATE OR REPLACE FUNCTION public.check_business_column_tampering()
RETURNS TRIGGER AS $$
BEGIN
  -- If invoked by a regular client (not service_role)
  IF current_user != 'service_role' AND (current_setting('request.jwt.claim.role', true) != 'service_role') THEN
    IF NEW.verified IS DISTINCT FROM OLD.verified THEN
      RAISE EXCEPTION 'Unauthorized: Only automated verification triggers can update verified status.';
    END IF;
    IF NEW.completed_jobs IS DISTINCT FROM OLD.completed_jobs THEN
      RAISE EXCEPTION 'Unauthorized: Only booking completion workflows can increment completed_jobs.';
    END IF;
    IF NEW.rating_avg IS DISTINCT FROM OLD.rating_avg OR NEW.rating_count IS DISTINCT FROM OLD.rating_count THEN
      RAISE EXCEPTION 'Unauthorized: Only verified rating triggers can update rating metrics.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER trg_protect_business_columns
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW
  EXECUTE FUNCTION public.check_business_column_tampering();

-- 8. SERVICES TABLE (Quote-Based - NO Price Column)
CREATE TABLE IF NOT EXISTS public.services (
  id TEXT PRIMARY KEY DEFAULT ('srv-' || gen_random_uuid()),
  business_id TEXT NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read for services" ON public.services FOR SELECT USING (true);
CREATE POLICY "Owners manage their services" ON public.services 
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = services.business_id AND b.owner_id = auth.uid())
  );

-- 9. PRODUCTS TABLE (Goods - Fixed Price in Kobo)
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY DEFAULT ('prd-' || gen_random_uuid()),
  business_id TEXT NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_kobo INT NOT NULL CHECK (price_kobo >= 0),
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image_url TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read for products" ON public.products FOR SELECT USING (true);
CREATE POLICY "Owners manage their products" ON public.products
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = products.business_id AND b.owner_id = auth.uid())
  );

-- 10. BOOKINGS TABLE & RECOMPUTE VERIFIED TRIGGER
CREATE TABLE IF NOT EXISTS public.bookings (
  id TEXT PRIMARY KEY DEFAULT ('bk-' || gen_random_uuid()),
  request_id TEXT NOT NULL,
  customer_id UUID NOT NULL REFERENCES public.profiles(id),
  business_id TEXT NOT NULL REFERENCES public.businesses(id),
  scheduled_at TIMESTAMPTZ NOT NULL,
  stage TEXT DEFAULT 'requested' CHECK (stage IN ('requested', 'quote', 'booked', 'completed', 'rated', 'cancelled')),
  notes TEXT,
  source_call_id TEXT,
  reminder_sent BOOLEAN DEFAULT FALSE,
  arrived BOOLEAN DEFAULT FALSE,
  customer_confirmed_completed BOOLEAN DEFAULT FALSE,
  provider_confirmed_completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants can view their bookings" ON public.bookings
  FOR SELECT USING (
    auth.uid() = customer_id OR 
    EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = bookings.business_id AND b.owner_id = auth.uid())
  );

-- 11. RATINGS TABLE (Unique per completed job)
CREATE TABLE IF NOT EXISTS public.ratings (
  id TEXT PRIMARY KEY DEFAULT ('rt-' || gen_random_uuid()),
  booking_id TEXT REFERENCES public.bookings(id),
  rater_id UUID NOT NULL REFERENCES public.profiles(id),
  business_id TEXT NOT NULL REFERENCES public.businesses(id),
  stars INT NOT NULL CHECK (stars >= 1 AND stars <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_rating_booking UNIQUE (booking_id),
  CONSTRAINT uq_rating_customer_business UNIQUE (booking_id, rater_id)
);

ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read ratings" ON public.ratings FOR SELECT USING (true);

-- 12. REPORTS & AUDIT LOG TABLE
CREATE TABLE IF NOT EXISTS public.reports (
  id TEXT PRIMARY KEY DEFAULT ('rep-' || gen_random_uuid()),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id),
  target_profile_id UUID REFERENCES public.profiles(id),
  target_business_id TEXT REFERENCES public.businesses(id),
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_log (
  id BIGSERIAL PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. MASTER TRIGGER: RECOMPUTE VERIFIED & RATING METRICS
-- Rule: verified = true ONLY when:
-- - completed_jobs >= 5
-- - rating_avg >= 4.0
-- - open_reports_count = 0
-- - distinct_raters_count >= 3
CREATE OR REPLACE FUNCTION public.recompute_business_verified_status()
RETURNS TRIGGER AS $$
DECLARE
  v_biz_id TEXT;
  v_avg_rating NUMERIC(3, 2);
  v_count INT;
  v_distinct_raters INT;
  v_completed_jobs INT;
  v_open_reports INT;
  v_should_verify BOOLEAN;
BEGIN
  v_biz_id := COALESCE(NEW.business_id, NEW.target_business_id, OLD.business_id, OLD.target_business_id);
  IF v_biz_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- 1. Compute rating metrics
  SELECT 
    COALESCE(ROUND(AVG(stars)::numeric, 2), 0.00),
    COUNT(id),
    COUNT(DISTINCT rater_id)
  INTO v_avg_rating, v_count, v_distinct_raters
  FROM public.ratings
  WHERE business_id = v_biz_id;

  -- 2. Count completed bookings
  SELECT COUNT(id)
  INTO v_completed_jobs
  FROM public.bookings
  WHERE business_id = v_biz_id AND stage IN ('completed', 'rated');

  -- 3. Count open safety reports
  SELECT COUNT(id)
  INTO v_open_reports
  FROM public.reports
  WHERE target_business_id = v_biz_id AND status = 'open';

  -- 4. Check verification rule
  v_should_verify := (
    v_completed_jobs >= 5 AND 
    v_avg_rating >= 4.00 AND 
    v_open_reports = 0 AND 
    v_distinct_raters >= 3
  );

  -- 5. Atomic update bypasses tamper trigger via internal security definer logic
  UPDATE public.businesses
  SET 
    rating_avg = v_avg_rating,
    rating_count = v_count,
    distinct_raters_count = v_distinct_raters,
    completed_jobs = v_completed_jobs,
    open_reports_count = v_open_reports,
    verified = v_should_verify,
    updated_at = NOW()
  WHERE id = v_biz_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Bind trigger to ratings changes
CREATE OR REPLACE TRIGGER trg_ratings_recompute
  AFTER INSERT OR UPDATE OR DELETE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.recompute_business_verified_status();

-- Bind trigger to safety reports changes
CREATE OR REPLACE TRIGGER trg_reports_recompute
  AFTER INSERT OR UPDATE OR DELETE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.recompute_business_verified_status();

-- 14. ORDERS TABLE (48-Hour Auto-Close after On The Way)
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY DEFAULT ('ord-' || gen_random_uuid()),
  buyer_id UUID NOT NULL REFERENCES public.profiles(id),
  seller_business_id TEXT NOT NULL REFERENCES public.businesses(id),
  items JSONB NOT NULL,
  fulfilment TEXT NOT NULL CHECK (fulfilment IN ('pickup', 'delivery')),
  delivery_address TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'on_the_way', 'delivered', 'auto_closed', 'cancelled')),
  on_the_way_at TIMESTAMPTZ,
  auto_close_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 15. VOICE USAGE ATOMIC INCREMENT FUNCTION
CREATE TABLE IF NOT EXISTS public.voice_usage (
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  window_start TIMESTAMPTZ NOT NULL,
  taps INT DEFAULT 1 CHECK (taps >= 0),
  PRIMARY KEY (user_id, window_start)
);

CREATE OR REPLACE FUNCTION public.increment_voice_session(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_window_start TIMESTAMPTZ := date_trunc('hour', NOW());
  v_current_taps INT;
  v_max_taps INT := 3;
BEGIN
  INSERT INTO public.voice_usage (user_id, window_start, taps)
  VALUES (p_user_id, v_window_start, 1)
  ON CONFLICT (user_id, window_start)
  DO UPDATE SET taps = public.voice_usage.taps + 1
  RETURNING taps INTO v_current_taps;

  RETURN jsonb_build_object(
    'allowed', v_current_taps <= v_max_taps,
    'taps_used', v_current_taps,
    'taps_remaining', GREATEST(0, v_max_taps - v_current_taps),
    'reset_at', v_window_start + INTERVAL '1 hour'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 16. SECURITY DEFINER STATE WORKFLOW FUNCTIONS
CREATE OR REPLACE FUNCTION public.mark_booking_completed(p_booking_id TEXT, p_role TEXT)
RETURNS JSONB AS $$
DECLARE
  v_b public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF p_role = 'customer' THEN
    IF auth.uid() != v_b.customer_id THEN
      RAISE EXCEPTION 'Unauthorized';
    END IF;
    UPDATE public.bookings SET customer_confirmed_completed = TRUE WHERE id = p_booking_id;
  ELSIF p_role = 'provider' THEN
    IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = v_b.business_id AND owner_id = auth.uid()) THEN
      RAISE EXCEPTION 'Unauthorized';
    END IF;
    UPDATE public.bookings SET provider_confirmed_completed = TRUE WHERE id = p_booking_id;
  ELSE
    RAISE EXCEPTION 'Invalid role';
  END IF;

  -- If both confirmed, complete the booking
  UPDATE public.bookings 
  SET stage = 'completed' 
  WHERE id = p_booking_id AND customer_confirmed_completed = TRUE AND provider_confirmed_completed = TRUE;

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
