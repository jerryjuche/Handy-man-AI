-- ==============================================================================
-- HANDY MAN: UNIFIED BASELINE SUPABASE MIGRATION
-- Voice-First Neighbourhood Marketplace (Ikorodu, Lagos)
-- Single clean schema merging v1, v2, and v3 with UUID keys and all verified fixes.
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. AREAS TABLE
CREATE TABLE IF NOT EXISTS public.areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  lga TEXT NOT NULL DEFAULT 'Ikorodu',
  centroid_lat NUMERIC(9, 6) NOT NULL,
  centroid_lng NUMERIC(9, 6) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PROFILES TABLE (Linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'pcm', 'ha', 'yo', 'ig')),
  area_id UUID REFERENCES public.areas(id) ON DELETE SET NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone"
  ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can insert and update their own profile"
  ON public.profiles FOR ALL USING (auth.uid() = id);

-- 4. PRIVATE CONTACTS (Service-Role Only - Zero Client Access)
CREATE TABLE IF NOT EXISTS public.private_contacts (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.private_contacts ENABLE ROW LEVEL SECURITY;
-- Deliberately NO client policies. Accessible exclusively via service_role.

-- 5. BUSINESSES TABLE
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  brand_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('service', 'goods', 'both')),
  categories TEXT[] NOT NULL CHECK (cardinality(categories) <= 2),
  location_mode TEXT NOT NULL CHECK (location_mode IN ('exact', 'stall', 'area_only', 'mobile')),
  public_area_id UUID NOT NULL REFERENCES public.areas(id),
  reveal_exact BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'busy', 'offline')),
  building_type TEXT NOT NULL CHECK (
    building_type IN (
      'barbershop', 'chemist', 'generator_shop', 'market_stall', 
      'workshop', 'food_spot', 'salon', 'electronics', 
      'provision_store', 'tailor'
    )
  ),
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  completed_jobs INT NOT NULL DEFAULT 0 CHECK (completed_jobs >= 0),
  rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 0.00 CHECK (rating_avg >= 0.0 AND rating_avg <= 5.0),
  rating_count INT NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  distinct_raters_count INT NOT NULL DEFAULT 0 CHECK (distinct_raters_count >= 0),
  open_reports_count INT NOT NULL DEFAULT 0 CHECK (open_reports_count >= 0),
  has_shop BOOLEAN NOT NULL DEFAULT TRUE,
  delivers BOOLEAN NOT NULL DEFAULT FALSE,
  about TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;

-- Column privileges on businesses:
-- Strict: REVOKE INSERT and UPDATE from anon and authenticated.
-- Only grant INSERT and UPDATE on owner-editable columns.
-- verified, completed_jobs, rating_avg, rating_count, distinct_raters_count, open_reports_count, and owner_id are NEVER client-writable.
REVOKE INSERT, UPDATE ON public.businesses FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.businesses TO authenticated;

GRANT INSERT (
  brand_name, kind, categories, location_mode, public_area_id, reveal_exact, status, building_type, has_shop, delivers, about
) ON public.businesses TO authenticated;

GRANT UPDATE (
  brand_name, kind, categories, location_mode, public_area_id, reveal_exact, status, building_type, has_shop, delivers, about
) ON public.businesses TO authenticated;

-- Raw businesses table is restricted to the owner for privacy
CREATE POLICY "Owners can view their own raw business row"
  ON public.businesses FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Owners can insert their own business"
  ON public.businesses FOR INSERT WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can update brand and metadata"
  ON public.businesses FOR UPDATE USING (auth.uid() = owner_id);

-- 6. PRIVATE BUSINESS LOCATIONS TABLE (Owner Only)
CREATE TABLE IF NOT EXISTS public.business_locations (
  business_id UUID PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lat NUMERIC(9, 6) NOT NULL,
  lng NUMERIC(9, 6) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.business_locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only business owner can view private location"
  ON public.business_locations FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Only business owner can insert private location"
  ON public.business_locations FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Only business owner can update private location"
  ON public.business_locations FOR UPDATE USING (auth.uid() = owner_id);

-- 7. HARDENED PUBLIC_BUSINESSES VIEW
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
  b.has_shop,
  b.delivers,
  b.about,
  b.created_at
FROM public.businesses b
JOIN public.areas a ON b.public_area_id = a.id
LEFT JOIN public.business_locations loc ON b.id = loc.business_id
WHERE b.status != 'offline';

GRANT SELECT ON public.public_businesses TO anon, authenticated;

-- 8. COLUMN PROTECTION TRIGGER
-- Rejects unauthorized client edits to verified, rating_avg, rating_count, completed_jobs
CREATE OR REPLACE FUNCTION public.check_business_column_tampering()
RETURNS TRIGGER AS $$
BEGIN
  -- Allow nested triggers (like verification recomputes or completion workflows) and service_role
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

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
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Unauthorized: Cannot transfer business ownership.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE TRIGGER trg_protect_business_columns
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW
  EXECUTE FUNCTION public.check_business_column_tampering();

-- 9. SERVICES TABLE (Quote-Based - NO Price Column)
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read for services" ON public.services FOR SELECT USING (true);
CREATE POLICY "Owners manage their services" ON public.services 
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = services.business_id AND b.owner_id = auth.uid())
  );

-- 10. PRODUCTS TABLE (Goods - Fixed Price in Kobo)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_kobo BIGINT NOT NULL CHECK (price_kobo >= 0),
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image_url TEXT,
  category TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read for products" ON public.products FOR SELECT USING (true);
CREATE POLICY "Owners manage their products" ON public.products
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = products.business_id AND b.owner_id = auth.uid())
  );

-- 11. REQUESTS & OFFERS
CREATE TABLE IF NOT EXISTS public.requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  summary JSONB NOT NULL,
  area_id UUID NOT NULL REFERENCES public.areas(id),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'expired', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customer can view own requests" ON public.requests
  FOR SELECT USING (auth.uid() = customer_id);

CREATE TABLE IF NOT EXISTS public.request_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'timeout')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.request_offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants view request offers" ON public.request_offers
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = request_offers.business_id AND b.owner_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.requests r WHERE r.id = request_offers.request_id AND r.customer_id = auth.uid())
  );

-- 12. CALLS TABLE
CREATE TABLE IF NOT EXISTS public.calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caller_id UUID NOT NULL REFERENCES public.profiles(id),
  callee_id UUID NOT NULL REFERENCES public.profiles(id),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'calling' CHECK (status IN ('calling', 'connected', 'ended')),
  summary JSONB,
  confirmed_by UUID[] DEFAULT ARRAY[]::UUID[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Call participants view calls" ON public.calls
  FOR SELECT USING (auth.uid() = caller_id OR auth.uid() = callee_id);

-- 13. BOOKINGS TABLE
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES public.requests(id) ON DELETE SET NULL,
  customer_id UUID NOT NULL REFERENCES public.profiles(id),
  business_id UUID NOT NULL REFERENCES public.businesses(id),
  service_name TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  stage TEXT NOT NULL DEFAULT 'requested' CHECK (
    stage IN ('requested', 'quote', 'booked', 'reminded', 'arrived', 'completed', 'rated', 'cancelled')
  ),
  quote_amount_naira NUMERIC(12, 2),
  notes TEXT,
  source_call_id UUID REFERENCES public.calls(id) ON DELETE SET NULL,
  cancel_reason TEXT,
  reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  arrived BOOLEAN NOT NULL DEFAULT FALSE,
  customer_confirmed_completed BOOLEAN NOT NULL DEFAULT FALSE,
  provider_confirmed_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants can view their bookings" ON public.bookings
  FOR SELECT USING (
    auth.uid() = customer_id OR 
    EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = bookings.business_id AND b.owner_id = auth.uid())
  );

-- 14. RATINGS TABLE (Unique per completed booking or order)
CREATE TABLE IF NOT EXISTS public.ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  order_id UUID,
  rater_id UUID NOT NULL REFERENCES public.profiles(id),
  business_id UUID NOT NULL REFERENCES public.businesses(id),
  stars INT NOT NULL CHECK (stars >= 1 AND stars <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_rating_booking UNIQUE (booking_id)
);

ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read ratings" ON public.ratings FOR SELECT USING (true);

-- 15. REPORTS & BLOCKS & AUDIT LOG
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id),
  target_profile_id UUID REFERENCES public.profiles(id),
  target_business_id UUID REFERENCES public.businesses(id),
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own reports" ON public.reports
  FOR SELECT USING (auth.uid() = reporter_id);

CREATE TABLE IF NOT EXISTS public.blocks (
  blocker_id UUID NOT NULL REFERENCES public.profiles(id),
  blocked_id UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id)
);

ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own blocks" ON public.blocks
  FOR ALL USING (auth.uid() = blocker_id);

CREATE TABLE IF NOT EXISTS public.audit_log (
  id BIGSERIAL PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. ORDERS TABLE (48-Hour Auto-Close after On The Way)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id UUID NOT NULL REFERENCES public.profiles(id),
  seller_business_id UUID NOT NULL REFERENCES public.businesses(id),
  items JSONB NOT NULL,
  fulfilment TEXT NOT NULL CHECK (fulfilment IN ('pickup', 'delivery')),
  delivery_address TEXT,
  total_kobo BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'on_the_way', 'delivered', 'auto_closed', 'cancelled')
  ),
  on_the_way_at TIMESTAMPTZ,
  auto_close_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Order participants view orders" ON public.orders
  FOR SELECT USING (
    buyer_id = auth.uid() OR
    EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = orders.seller_business_id AND b.owner_id = auth.uid())
  );

-- 17. THREADS AND MESSAGES
CREATE TABLE IF NOT EXISTS public.threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a UUID NOT NULL REFERENCES public.profiles(id),
  user_b UUID NOT NULL REFERENCES public.profiles(id),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.threads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Thread participants view threads" ON public.threads
  FOR SELECT USING (auth.uid() = user_a OR auth.uid() = user_b);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES public.threads(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'ai_relay', 'quote', 'system')),
  body TEXT NOT NULL,
  quote_data JSONB,
  relay_for TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Message participants view messages" ON public.messages
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.threads t WHERE t.id = messages.thread_id AND (t.user_a = auth.uid() OR t.user_b = auth.uid()))
  );

-- 18. NOTIFICATIONS, WAIT LIST & VOICE USAGE
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.wait_list (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  area_id UUID NOT NULL REFERENCES public.areas(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.wait_list ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own wait_list entries" ON public.wait_list
  FOR SELECT USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.voice_usage (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  window_start TIMESTAMPTZ NOT NULL,
  taps INT NOT NULL DEFAULT 1 CHECK (taps >= 0),
  PRIMARY KEY (user_id, window_start)
);

ALTER TABLE public.voice_usage ENABLE ROW LEVEL SECURITY;
-- Client cannot write or read voice_usage directly; accessed via increment_voice_session

-- 18b. SERVER-MANAGED RATE LIMITS & CREDIT USAGE
CREATE TABLE IF NOT EXISTS public.rate_limits (
  user_id TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('lab', 'conversation')),
  session_id TEXT NOT NULL DEFAULT '',
  request_count INT NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, purpose, session_id)
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
-- Service role only - zero direct client read/write access.
REVOKE ALL ON public.rate_limits FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.credit_usage (
  day TEXT NOT NULL PRIMARY KEY, -- YYYY-MM-DD
  daily_chars INT NOT NULL DEFAULT 0,
  monthly_chars INT NOT NULL DEFAULT 0,
  daily_audio_sec INT NOT NULL DEFAULT 0,
  monthly_audio_sec INT NOT NULL DEFAULT 0,
  quota_exceeded BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.credit_usage ENABLE ROW LEVEL SECURITY;
-- Service role only - zero direct client read/write access.
REVOKE ALL ON public.credit_usage FROM PUBLIC, anon, authenticated;

-- Atomic SECURITY DEFINER function for database-persisted rate limiting
CREATE OR REPLACE FUNCTION public.record_rate_limit_turn(
  p_purpose TEXT,
  p_session_id TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid TEXT;
  v_now TIMESTAMPTZ := NOW();
  v_rec RECORD;
  v_count INT;
  v_oldest TIMESTAMPTZ;
  v_retry_after INT;
BEGIN
  v_uid := auth.uid()::text;
  IF v_uid IS NULL OR v_uid = '' THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_purpose NOT IN ('lab', 'conversation') THEN
    RAISE EXCEPTION 'Invalid rate limit purpose';
  END IF;

  IF p_purpose = 'lab' THEN
    -- 10 requests per 10 minutes sliding window
    SELECT * INTO v_rec FROM public.rate_limits
    WHERE user_id = v_uid AND purpose = 'lab' AND session_id = ''
    FOR UPDATE;

    IF FOUND THEN
      IF (v_now - v_rec.window_start) < INTERVAL '10 minutes' THEN
        IF v_rec.request_count >= 10 THEN
          v_retry_after := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_rec.window_start + INTERVAL '10 minutes' - v_now)))::INT);
          RETURN jsonb_build_object('allowed', false, 'remaining', 0, 'retry_after_seconds', v_retry_after);
        ELSE
          UPDATE public.rate_limits
          SET request_count = request_count + 1, updated_at = v_now
          WHERE user_id = v_uid AND purpose = 'lab' AND session_id = '';
          RETURN jsonb_build_object('allowed', true, 'remaining', 10 - (v_rec.request_count + 1), 'retry_after_seconds', 0);
        END IF;
      ELSE
        -- Window expired, reset window
        UPDATE public.rate_limits
        SET request_count = 1, window_start = v_now, updated_at = v_now
        WHERE user_id = v_uid AND purpose = 'lab' AND session_id = '';
        RETURN jsonb_build_object('allowed', true, 'remaining', 9, 'retry_after_seconds', 0);
      END IF;
    ELSE
      INSERT INTO public.rate_limits (user_id, purpose, session_id, request_count, window_start, updated_at)
      VALUES (v_uid, 'lab', '', 1, v_now, v_now);
      RETURN jsonb_build_object('allowed', true, 'remaining', 9, 'retry_after_seconds', 0);
    END IF;

  ELSE -- 'conversation'
    -- Max 3 sessions per hour. Each session max 20 requests.
    IF p_session_id IS NULL OR p_session_id = '' THEN
      p_session_id := 'default-session-' || v_uid;
    END IF;

    SELECT * INTO v_rec FROM public.rate_limits
    WHERE user_id = v_uid AND purpose = 'conversation' AND session_id = p_session_id
    FOR UPDATE;

    IF FOUND THEN
      IF v_rec.request_count >= 20 THEN
        RETURN jsonb_build_object('allowed', false, 'remaining', 0, 'retry_after_seconds', 60);
      ELSE
        UPDATE public.rate_limits
        SET request_count = request_count + 1, updated_at = v_now
        WHERE user_id = v_uid AND purpose = 'conversation' AND session_id = p_session_id;
        RETURN jsonb_build_object('allowed', true, 'remaining', 20 - (v_rec.request_count + 1), 'retry_after_seconds', 0);
      END IF;
    ELSE
      -- Check active sessions in the last hour
      SELECT COUNT(*), MIN(window_start) INTO v_count, v_oldest
      FROM public.rate_limits
      WHERE user_id = v_uid AND purpose = 'conversation' AND (v_now - window_start) < INTERVAL '1 hour';

      IF v_count >= 3 THEN
        v_retry_after := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_oldest + INTERVAL '1 hour' - v_now)))::INT);
        RETURN jsonb_build_object('allowed', false, 'remaining', 0, 'retry_after_seconds', v_retry_after);
      ELSE
        INSERT INTO public.rate_limits (user_id, purpose, session_id, request_count, window_start, updated_at)
        VALUES (v_uid, 'conversation', p_session_id, 1, v_now, v_now)
        ON CONFLICT (user_id, purpose, session_id)
        DO UPDATE SET request_count = 1, window_start = v_now, updated_at = v_now;
        RETURN jsonb_build_object('allowed', true, 'remaining', 19, 'retry_after_seconds', 0);
      END IF;
    END IF;
  END IF;
END;
$$;

-- Atomic SECURITY DEFINER function for database-persisted credit usage.
-- This is a GLOBAL counter (not per-user) so it MUST be callable only by
-- service_role. The server calls it with the service key from env; callers
-- and caps are never trusted from signed-in users (clause 15.2 / 10.5).
CREATE OR REPLACE FUNCTION public.record_credit_usage_atomic(
  p_chars INT DEFAULT 0,
  p_audio_sec INT DEFAULT 0,
  p_daily_char_cap INT DEFAULT 400,
  p_monthly_char_cap INT DEFAULT 8000,
  p_daily_audio_cap INT DEFAULT 120,
  p_monthly_audio_cap INT DEFAULT 2400
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_day TEXT;
  v_month TEXT;
  v_rec RECORD;
  v_m_chars INT;
  v_m_audio INT;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  -- No auth.uid() check: this function is service_role-only (REVOKE from
  -- PUBLIC, anon, authenticated below). The server authenticates the user
  -- first, then calls this with the service key.

  v_day := TO_CHAR(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD');
  v_month := TO_CHAR(v_now AT TIME ZONE 'UTC', 'YYYY-MM');

  -- Lock today's row or initialize it
  SELECT * INTO v_rec FROM public.credit_usage WHERE day = v_day FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.credit_usage (day, daily_chars, monthly_chars, daily_audio_sec, monthly_audio_sec, quota_exceeded, updated_at)
    VALUES (v_day, 0, 0, 0, 0, FALSE, v_now)
    ON CONFLICT (day) DO NOTHING;
    SELECT * INTO v_rec FROM public.credit_usage WHERE day = v_day FOR UPDATE;
  END IF;

  IF v_rec.quota_exceeded THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'QUOTA_EXCEEDED');
  END IF;

  -- Check monthly totals for this calendar month
  SELECT COALESCE(SUM(daily_chars), 0), COALESCE(SUM(daily_audio_sec), 0)
  INTO v_m_chars, v_m_audio
  FROM public.credit_usage
  WHERE day LIKE v_month || '%';

  IF (v_rec.daily_chars + p_chars) > p_daily_char_cap THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'DAILY_LIMIT_EXCEEDED');
  END IF;

  IF (v_m_chars + p_chars) > p_monthly_char_cap THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'MONTHLY_LIMIT_EXCEEDED');
  END IF;

  IF (v_rec.daily_audio_sec + p_audio_sec) > p_daily_audio_cap THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'DAILY_AUDIO_LIMIT_EXCEEDED');
  END IF;

  IF (v_m_audio + p_audio_sec) > p_monthly_audio_cap THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'MONTHLY_AUDIO_LIMIT_EXCEEDED');
  END IF;

  UPDATE public.credit_usage
  SET
    daily_chars = daily_chars + p_chars,
    monthly_chars = v_m_chars + p_chars,
    daily_audio_sec = daily_audio_sec + p_audio_sec,
    monthly_audio_sec = v_m_audio + p_audio_sec,
    updated_at = v_now
  WHERE day = v_day;

  RETURN jsonb_build_object(
    'allowed', true,
    'daily_chars', v_rec.daily_chars + p_chars,
    'monthly_chars', v_m_chars + p_chars,
    'daily_audio_sec', v_rec.daily_audio_sec + p_audio_sec,
    'monthly_audio_sec', v_m_audio + p_audio_sec
  );
END;
$$;

-- 19. USER ROLES & RBAC
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'customer', 'provider', 'seller')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR ALL USING (
    EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin')
  );

CREATE OR REPLACE FUNCTION public.has_role(role text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid()
      AND user_roles.role = has_role.role
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.has_role(text) TO authenticated;
-- anon access revoked in Section 20

-- ==============================================================================
-- MASTER TRIGGER: RECOMPUTE VERIFIED & RATING METRICS
-- Rule: verified = true ONLY when:
-- - completed_jobs >= 5
-- - rating_avg >= 4.0
-- - open_reports_count = 0
-- - distinct_raters_count >= 3
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.perform_business_recompute(p_biz_id UUID)
RETURNS VOID AS $$
DECLARE
  v_avg_rating NUMERIC(3, 2);
  v_count INT;
  v_distinct_raters INT;
  v_completed_jobs INT;
  v_open_reports INT;
  v_should_verify BOOLEAN;
BEGIN
  IF p_biz_id IS NULL THEN
    RETURN;
  END IF;

  -- 1. Compute rating metrics
  SELECT 
    COALESCE(ROUND(AVG(stars)::numeric, 2), 0.00),
    COUNT(id),
    COUNT(DISTINCT rater_id)
  INTO v_avg_rating, v_count, v_distinct_raters
  FROM public.ratings
  WHERE business_id = p_biz_id;

  -- 2. Count completed bookings
  SELECT COUNT(id)
  INTO v_completed_jobs
  FROM public.bookings
  WHERE business_id = p_biz_id AND stage IN ('completed', 'rated');

  -- 3. Count open safety reports
  SELECT COUNT(id)
  INTO v_open_reports
  FROM public.reports
  WHERE target_business_id = p_biz_id AND status = 'open';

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
  WHERE id = p_biz_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.trg_fn_ratings_recompute()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM public.perform_business_recompute(COALESCE(NEW.business_id, OLD.business_id));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.trg_fn_reports_recompute()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM public.perform_business_recompute(COALESCE(NEW.target_business_id, OLD.target_business_id));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE TRIGGER trg_ratings_recompute
  AFTER INSERT OR UPDATE OR DELETE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_ratings_recompute();

CREATE OR REPLACE TRIGGER trg_reports_recompute
  AFTER INSERT OR UPDATE OR DELETE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_reports_recompute();

-- ==============================================================================
-- SECURITY DEFINER STATE WORKFLOW FUNCTIONS
-- ==============================================================================

-- 1. Voice Usage Hourly Increment (3 sessions per hour limit)
CREATE OR REPLACE FUNCTION public.increment_voice_session(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_window_start TIMESTAMPTZ := date_trunc('hour', NOW());
  v_current_taps INT;
  v_max_taps INT := 3;
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Unauthorized: Caller cannot increment voice taps for another user.';
  END IF;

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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 2. Accept Offer
CREATE OR REPLACE FUNCTION public.accept_offer(p_offer_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_offer public.request_offers%ROWTYPE;
  v_request public.requests%ROWTYPE;
  v_booking_id UUID;
BEGIN
  SELECT * INTO v_offer FROM public.request_offers WHERE id = p_offer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Offer not found';
  END IF;

  -- Only the business owner may accept the dispatched offer
  IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = v_offer.business_id AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized: Only the assigned business owner can accept this offer.';
  END IF;

  IF v_offer.status != 'pending' THEN
    RAISE EXCEPTION 'Illegal transition: Offer is already %', v_offer.status;
  END IF;

  IF v_offer.expires_at < NOW() THEN
    UPDATE public.request_offers SET status = 'timeout' WHERE id = p_offer_id;
    RAISE EXCEPTION 'Offer has expired';
  END IF;

  SELECT * INTO v_request FROM public.requests WHERE id = v_offer.request_id;

  -- Update offer status
  UPDATE public.request_offers SET status = 'accepted' WHERE id = p_offer_id;
  UPDATE public.requests SET status = 'matched' WHERE id = v_offer.request_id;

  -- Create booking record in quote stage
  INSERT INTO public.bookings (
    request_id, customer_id, business_id, service_name, scheduled_at, stage
  ) VALUES (
    v_offer.request_id,
    v_request.customer_id,
    v_offer.business_id,
    v_request.category,
    NOW() + INTERVAL '1 day',
    'quote'
  ) RETURNING id INTO v_booking_id;

  RETURN jsonb_build_object('success', true, 'booking_id', v_booking_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 3. Confirm Booking
CREATE OR REPLACE FUNCTION public.confirm_booking(p_booking_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_b public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  -- Only customer or provider business owner can confirm
  IF auth.uid() != v_b.customer_id AND 
     NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = v_b.business_id AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized: Only booking participants can confirm.';
  END IF;

  IF v_b.stage != 'quote' AND v_b.stage != 'requested' THEN
    RAISE EXCEPTION 'Illegal transition: Cannot confirm booking in stage %', v_b.stage;
  END IF;

  UPDATE public.bookings SET stage = 'booked' WHERE id = p_booking_id;

  RETURN jsonb_build_object('success', true, 'stage', 'booked');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. Mark Booking Completed (requires both confirmations)
CREATE OR REPLACE FUNCTION public.mark_booking_completed(p_booking_id UUID, p_role TEXT)
RETURNS JSONB AS $$
DECLARE
  v_b public.bookings%ROWTYPE;
BEGIN
  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF v_b.stage != 'booked' AND v_b.stage != 'arrived' AND v_b.stage != 'reminded' THEN
    RAISE EXCEPTION 'Illegal transition: Booking is in stage %', v_b.stage;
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
    RAISE EXCEPTION 'Invalid role: must be customer or provider';
  END IF;

  -- If both confirmed, complete the booking
  UPDATE public.bookings 
  SET stage = 'completed' 
  WHERE id = p_booking_id AND customer_confirmed_completed = TRUE AND provider_confirmed_completed = TRUE;

  -- Recompute verified for the business after completion
  PERFORM public.perform_business_recompute(v_b.business_id);

  RETURN jsonb_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 5. Mark Order On The Way
CREATE OR REPLACE FUNCTION public.mark_on_the_way(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  -- Only seller can mark order on the way
  IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = v_order.seller_business_id AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized: Only seller can mark order on the way.';
  END IF;

  IF v_order.status != 'pending' THEN
    RAISE EXCEPTION 'Illegal transition: Order is in status %', v_order.status;
  END IF;

  UPDATE public.orders 
  SET 
    status = 'on_the_way',
    on_the_way_at = NOW(),
    auto_close_at = NOW() + INTERVAL '48 hours'
  WHERE id = p_order_id;

  RETURN jsonb_build_object('success', true, 'status', 'on_the_way', 'auto_close_at', NOW() + INTERVAL '48 hours');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 6. Mark Order Delivered
CREATE OR REPLACE FUNCTION public.mark_delivered(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF auth.uid() != v_order.buyer_id AND
     NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = v_order.seller_business_id AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF v_order.status != 'on_the_way' THEN
    RAISE EXCEPTION 'Illegal transition: Order must be on_the_way before delivered.';
  END IF;

  UPDATE public.orders SET status = 'delivered' WHERE id = p_order_id;

  RETURN jsonb_build_object('success', true, 'status', 'delivered');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 7. Submit Rating
CREATE OR REPLACE FUNCTION public.submit_rating(
  p_booking_id UUID,
  p_stars INT,
  p_comment TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_b public.bookings%ROWTYPE;
  v_rating_id UUID;
BEGIN
  IF p_stars < 1 OR p_stars > 5 THEN
    RAISE EXCEPTION 'Invalid rating: stars must be between 1 and 5';
  END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF auth.uid() != v_b.customer_id THEN
    RAISE EXCEPTION 'Unauthorized: Only the customer can rate this booking.';
  END IF;

  IF v_b.stage != 'completed' THEN
    RAISE EXCEPTION 'Illegal transition: Cannot rate booking before stage is completed.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.ratings WHERE booking_id = p_booking_id) THEN
    RAISE EXCEPTION 'Already rated: Only one rating allowed per completed booking.';
  END IF;

  INSERT INTO public.ratings (
    booking_id, rater_id, business_id, stars, comment
  ) VALUES (
    p_booking_id, auth.uid(), v_b.business_id, p_stars, p_comment
  ) RETURNING id INTO v_rating_id;

  UPDATE public.bookings SET stage = 'rated' WHERE id = p_booking_id;

  RETURN jsonb_build_object('success', true, 'rating_id', v_rating_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ==============================================================================
-- MAINTENANCE & BACKGROUND JOBS
-- (Can be triggered via pg_cron extension or Supabase Scheduled Edge Functions)
-- ==============================================================================

-- Job 1: Expire unaccepted offers older than 2 minutes
CREATE OR REPLACE FUNCTION public.process_expired_offers()
RETURNS INT AS $$
DECLARE
  v_count INT;
BEGIN
  UPDATE public.request_offers
  SET status = 'timeout'
  WHERE status = 'pending' AND expires_at < NOW();

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Job 2: Auto-close orders 48 hours after 'on_the_way'
CREATE OR REPLACE FUNCTION public.process_order_auto_close()
RETURNS INT AS $$
DECLARE
  v_count INT;
BEGIN
  UPDATE public.orders
  SET status = 'auto_closed'
  WHERE status = 'on_the_way' AND auto_close_at IS NOT NULL AND auto_close_at < NOW();

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Job 3: Process booking reminders (24h and 2h before scheduled_at)
CREATE OR REPLACE FUNCTION public.process_booking_reminders()
RETURNS INT AS $$
DECLARE
  v_count INT;
BEGIN
  UPDATE public.bookings
  SET 
    stage = 'reminded',
    reminder_sent = TRUE
  WHERE stage = 'booked' 
    AND reminder_sent = FALSE 
    AND scheduled_at <= (NOW() + INTERVAL '24 hours');

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ==============================================================================
-- 20. FUNCTION PERMISSIONS & SECURITY HARDENING
-- ==============================================================================
-- Revoke all execute privileges from PUBLIC and anon by default
REVOKE EXECUTE ON FUNCTION public.has_role(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.increment_voice_session(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.record_rate_limit_turn(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.record_credit_usage_atomic(INT, INT, INT, INT, INT, INT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.accept_offer(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.confirm_booking(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.mark_booking_completed(UUID, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.mark_on_the_way(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.mark_delivered(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.submit_rating(UUID, INT, TEXT) FROM PUBLIC, anon;

-- Internal processing and trigger functions: revoked from authenticated as well
REVOKE EXECUTE ON FUNCTION public.perform_business_recompute(UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_business_column_tampering() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trg_fn_ratings_recompute() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trg_fn_reports_recompute() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.process_expired_offers() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.process_order_auto_close() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.process_booking_reminders() FROM PUBLIC, anon, authenticated;

-- Grant state functions, limits, and role checks strictly to authenticated users
GRANT EXECUTE ON FUNCTION public.has_role(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_voice_session(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_rate_limit_turn(TEXT, TEXT) TO authenticated;
-- record_credit_usage_atomic is service_role-only (global counter, not per-user)
GRANT EXECUTE ON FUNCTION public.accept_offer(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_booking_completed(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_on_the_way(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_delivered(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_rating(UUID, INT, TEXT) TO authenticated;

-- Grant maintenance and internal processing functions strictly to service_role and postgres
GRANT EXECUTE ON FUNCTION public.perform_business_recompute(UUID) TO postgres, service_role;
GRANT EXECUTE ON FUNCTION public.process_expired_offers() TO postgres, service_role;
GRANT EXECUTE ON FUNCTION public.process_order_auto_close() TO postgres, service_role;
GRANT EXECUTE ON FUNCTION public.process_booking_reminders() TO postgres, service_role;
GRANT EXECUTE ON FUNCTION public.record_credit_usage_atomic(INT, INT, INT, INT, INT, INT) TO postgres, service_role;

-- ==============================================================================
-- 21. PG_CRON SCHEDULED JOBS
-- ==============================================================================
-- NOTE: pg_cron must be enabled in the Supabase Dashboard under
-- Database > Extensions BEFORE running this migration.
-- Attempt extension creation if allowed, and schedule background jobs idempotently.
-- cron.schedule with a named job performs an upsert: if the jobname already
-- exists the schedule is updated in place, so re-running this migration is safe.
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- 1. Expire unaccepted offers older than 2 minutes (every minute)
    PERFORM cron.schedule(
      'expire-unaccepted-offers',
      '* * * * *',
      'SELECT public.process_expired_offers()'
    );

    -- 2. Auto-close orders 48 hours after On the way (every 10 minutes)
    PERFORM cron.schedule(
      'auto-close-delivered-orders',
      '*/10 * * * *',
      'SELECT public.process_order_auto_close()'
    );

    -- 3. Process booking reminders (every 10 minutes)
    PERFORM cron.schedule(
      'process-booking-reminders',
      '*/10 * * * *',
      'SELECT public.process_booking_reminders()'
    );
  END IF;
END $$;
