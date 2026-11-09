-- ==============================================================================
-- Handy Man: Supabase Postgres Single Migration File
-- Voice-First Neighbourhood Services & Goods Marketplace (Ikorodu, Lagos)
-- ==============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Areas Table
CREATE TABLE IF NOT EXISTS public.areas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  lga TEXT NOT NULL DEFAULT 'Ikorodu',
  centroid_lat NUMERIC(9, 6) NOT NULL,
  centroid_lng NUMERIC(9, 6) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed initial areas
INSERT INTO public.areas (name, lga, centroid_lat, centroid_lng)
VALUES 
  ('Ikorodu', 'Ikorodu Local Government', 6.619400, 3.510500),
  ('Yaba', 'Lagos Mainland', 6.516700, 3.385000),
  ('Surulere', 'Surulere', 6.497400, 3.355600),
  ('Festac', 'Amuwo-Odofin', 6.469800, 3.283300),
  ('Anthony', 'Kosofe', 6.564700, 3.371200)
ON CONFLICT (name) DO NOTHING;

-- 3. Profiles Table (Auth Users)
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

-- 4. Private Contacts (Readable by service role only; NEVER by client apps)
CREATE TABLE IF NOT EXISTS public.private_contacts (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.private_contacts ENABLE ROW LEVEL SECURITY;
-- By default no client SELECT/INSERT/UPDATE allowed; only service_role bypasses RLS

-- 5. Businesses Table
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  brand_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('service', 'goods', 'both')),
  categories TEXT[] NOT NULL CHECK (array_length(categories, 1) <= 2),
  location_mode TEXT NOT NULL CHECK (location_mode IN ('exact', 'stall', 'area_only', 'mobile')),
  lat NUMERIC(9, 6) NOT NULL,
  lng NUMERIC(9, 6) NOT NULL,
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
  completed_jobs INT NOT NULL DEFAULT 0,
  rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 5.00,
  rating_count INT NOT NULL DEFAULT 0,
  has_shop BOOLEAN NOT NULL DEFAULT TRUE,
  delivers BOOLEAN NOT NULL DEFAULT FALSE,
  about TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Services Table (NOTE: NO price column; services are quote-based!)
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Products Table (Goods keep prices in Kobo: 100 kobo = 1 Naira)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price_kobo BIGINT NOT NULL CHECK (price_kobo >= 0),
  stock INT NOT NULL DEFAULT 1 CHECK (stock >= 0),
  image_url TEXT,
  category TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Requests Table (Voice / typed job requests)
CREATE TABLE IF NOT EXISTS public.requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  summary JSONB NOT NULL,
  area_id UUID NOT NULL REFERENCES public.areas(id),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'expired', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Request Offers (Cascade dispatch to nearest available providers)
CREATE TABLE IF NOT EXISTS public.request_offers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'timeout')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Calls Table (Audio metadata and AI summary; audio itself is deleted post-summary)
CREATE TABLE IF NOT EXISTS public.calls (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  caller_id UUID NOT NULL REFERENCES public.profiles(id),
  callee_id UUID NOT NULL REFERENCES public.profiles(id),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'calling' CHECK (status IN ('calling', 'connected', 'ended')),
  summary JSONB,
  confirmed_by UUID[] DEFAULT ARRAY[]::UUID[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Bookings Table
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Provider Hours & Blocked Times
CREATE TABLE IF NOT EXISTS public.provider_hours (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  weekday INT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL
);

CREATE TABLE IF NOT EXISTS public.blocked_times (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL
);

-- 13. Orders Table (Goods)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  buyer_id UUID NOT NULL REFERENCES public.profiles(id),
  seller_business_id UUID NOT NULL REFERENCES public.businesses(id),
  items JSONB NOT NULL,
  fulfilment TEXT NOT NULL CHECK (fulfilment IN ('pickup', 'delivery')),
  delivery_address TEXT,
  total_kobo BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'on_the_way', 'delivered', 'auto_closed', 'cancelled')
  ),
  auto_close_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '48 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Threads and Messages
CREATE TABLE IF NOT EXISTS public.threads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_a UUID NOT NULL REFERENCES public.profiles(id),
  user_b UUID NOT NULL REFERENCES public.profiles(id),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  thread_id UUID NOT NULL REFERENCES public.threads(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id),
  kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'ai_relay', 'quote', 'system')),
  body TEXT NOT NULL,
  quote_data JSONB,
  relay_for TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Ratings Table (Unique per completed job or order)
CREATE TABLE IF NOT EXISTS public.ratings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  rater_id UUID NOT NULL REFERENCES public.profiles(id),
  business_id UUID NOT NULL REFERENCES public.businesses(id),
  stars INT NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_job_reference CHECK (booking_id IS NOT NULL OR order_id IS NOT NULL)
);

-- 16. Reports and Blocks
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id),
  target_profile_id UUID REFERENCES public.profiles(id),
  target_business_id UUID REFERENCES public.businesses(id),
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.blocks (
  blocker_id UUID NOT NULL REFERENCES public.profiles(id),
  blocked_id UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id)
);

-- 17. Notifications and Voice Usage
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.voice_usage (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  taps INT NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, window_start)
);

CREATE TABLE IF NOT EXISTS public.wait_list (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  area_id UUID NOT NULL REFERENCES public.areas(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- PRIVACY VIEW: public_businesses
-- Automatically fuzzes coordinates by ~400m unless reveal_exact is true.
-- Hides raw phone numbers completely.
-- ==============================================================================
CREATE OR REPLACE VIEW public.public_businesses AS
SELECT
  b.id,
  b.owner_id,
  b.brand_name,
  b.kind,
  b.categories,
  b.location_mode,
  b.public_area_id,
  a.name AS public_area_name,
  b.reveal_exact,
  CASE
    WHEN b.reveal_exact THEN b.lat
    ELSE ROUND((b.lat + 0.0035 * SIN(b.lat * 100)), 5)
  END AS lat,
  CASE
    WHEN b.reveal_exact THEN b.lng
    ELSE ROUND((b.lng + 0.0035 * COS(b.lng * 100)), 5)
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
JOIN public.areas a ON a.id = b.public_area_id;

-- ==============================================================================
-- VERIFIED TRIGGER:
-- Trigger on ratings table: updates rating_avg and verifies if
-- completed_jobs >= 5 AND rating_avg >= 4.0 AND open_reports == 0
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.fn_update_business_verification()
RETURNS TRIGGER AS $$
DECLARE
  v_biz_id UUID;
  v_avg NUMERIC(3, 2);
  v_count INT;
  v_jobs INT;
  v_open_reps INT;
BEGIN
  v_biz_id := NEW.business_id;

  -- 1. Compute new average rating
  SELECT COALESCE(AVG(stars), 5.0), COUNT(id)
  INTO v_avg, v_count
  FROM public.ratings
  WHERE business_id = v_biz_id;

  -- 2. Count completed jobs
  SELECT COUNT(id) INTO v_jobs
  FROM public.bookings
  WHERE business_id = v_biz_id AND stage = 'completed';

  -- 3. Count open reports
  SELECT COUNT(id) INTO v_open_reps
  FROM public.reports
  WHERE target_business_id = v_biz_id AND status = 'open';

  -- 4. Update business record
  UPDATE public.businesses
  SET 
    rating_avg = ROUND(v_avg, 2),
    rating_count = v_count,
    completed_jobs = v_jobs,
    verified = (v_jobs >= 5 AND v_avg >= 4.0 AND v_open_reps = 0)
  WHERE id = v_biz_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_update_verification ON public.ratings;
CREATE TRIGGER trg_update_verification
AFTER INSERT OR UPDATE ON public.ratings
FOR EACH ROW
EXECUTE FUNCTION public.fn_update_business_verification();

-- ==============================================================================
-- Row Level Security (RLS) policies
-- ==============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;

-- Profiles: Public read, user write own
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles
FOR SELECT USING (true);

CREATE POLICY "Users can insert and update their own profile" ON public.profiles
FOR ALL USING (auth.uid() = id);

-- Businesses: Public read via table/view
CREATE POLICY "Businesses are viewable by everyone" ON public.businesses
FOR SELECT USING (true);

CREATE POLICY "Owners can update their own business" ON public.businesses
FOR ALL USING (auth.uid() = owner_id);

-- Services and Products: Public viewable, owner editable
CREATE POLICY "Services viewable by everyone" ON public.services
FOR SELECT USING (true);

CREATE POLICY "Owners edit services" ON public.services
FOR ALL USING (
  business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid())
);

CREATE POLICY "Products viewable by everyone" ON public.products
FOR SELECT USING (true);

CREATE POLICY "Owners edit products" ON public.products
FOR ALL USING (
  business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid())
);

-- Bookings: Only customer or provider business owner can access
CREATE POLICY "Booking participants access" ON public.bookings
FOR ALL USING (
  customer_id = auth.uid() OR 
  business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid())
);

-- Orders: Only buyer or seller business owner can access
CREATE POLICY "Order participants access" ON public.orders
FOR ALL USING (
  buyer_id = auth.uid() OR
  seller_business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid())
);
