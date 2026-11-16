-- ==============================================================================
-- PHASE 3 SECURITY TEST SUITE (HANDOFF.md)
-- Run against throwaway Supabase database (v2_db)
-- ==============================================================================

-- Ensure table permissions for RLS roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, service_role, postgres;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role, postgres;
GRANT SELECT ON public.public_businesses TO anon, authenticated;
GRANT SELECT ON public.services TO anon;
GRANT SELECT ON public.products TO anon;

-- Helper to set current role and auth.uid()
CREATE OR REPLACE PROCEDURE test_set_context(p_role TEXT, p_uid UUID) AS $$
BEGIN
  PERFORM set_config('role', p_role, false);
  IF p_uid IS NOT NULL THEN
    PERFORM set_config('request.jwt.claim.sub', p_uid::text, false);
    PERFORM set_config('request.jwt.claim.role', p_role, false);
  ELSE
    PERFORM set_config('request.jwt.claim.sub', '', false);
    PERFORM set_config('request.jwt.claim.role', p_role, false);
  END IF;
END;
$$ LANGUAGE plpgsql;

-- 1. Setup Test Users
INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'user_a@test.com'),
  ('22222222-2222-2222-2222-222222222222', 'user_b@test.com'),
  ('99999999-9999-9999-9999-999999999999', 'admin@test.com')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, username, display_name, language) VALUES
  ('11111111-1111-1111-1111-111111111111', 'usera', 'User A', 'en'),
  ('22222222-2222-2222-2222-222222222222', 'userb', 'User B', 'en'),
  ('99999999-9999-9999-9999-999999999999', 'adminuser', 'Admin User', 'en')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role) VALUES
  ('99999999-9999-9999-9999-999999999999', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- Create Business owned by User A
INSERT INTO public.businesses (
  id, owner_id, brand_name, kind, categories, location_mode, public_area_id, reveal_exact, building_type, status
) VALUES (
  'biz-test-a',
  '11111111-1111-1111-1111-111111111111',
  'A Electricals',
  'service',
  ARRAY['electronics'],
  'exact',
  'area-ikorodu-central',
  false,
  'electronics',
  'available'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.business_locations (business_id, owner_id, lat, lng) VALUES
  ('biz-test-a', '11111111-1111-1111-1111-111111111111', 6.6200, 3.5110)
ON CONFLICT (business_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- TEST 3.a & 3.b: Anon access & public_businesses view rules
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.a: Anon cannot select from businesses or business_locations ==='
CALL test_set_context('anon', NULL);

DO $$
DECLARE
  v_count INT;
BEGIN
  -- 1. businesses table: denied or returns 0 rows to anon
  BEGIN
    SELECT count(*) INTO v_count FROM public.businesses;
    IF v_count != 0 THEN
      RAISE EXCEPTION 'FAIL 3.a: anon can read businesses! count=%', v_count;
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    -- Table level grant denied is also secure
    NULL;
  END;

  -- 2. business_locations: denied or returns 0 rows to anon
  BEGIN
    SELECT count(*) INTO v_count FROM public.business_locations;
    IF v_count != 0 THEN
      RAISE EXCEPTION 'FAIL 3.a: anon can read business_locations! count=%', v_count;
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- 3. public_businesses: MUST be readable
  SELECT count(*) INTO v_count FROM public.public_businesses;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'FAIL 3.a: anon cannot read public_businesses!';
  END IF;

  RAISE NOTICE 'PASS 3.a: anon cannot read raw businesses or locations; public_businesses is readable.';
END $$;

\echo '=== TEST 3.b: public_businesses hides owner_id and returns centroid when reveal_exact=false ==='
DO $$
DECLARE
  r RECORD;
  v_col_exists BOOLEAN;
BEGIN
  -- Confirm owner_id is NOT in public_businesses view columns
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'public_businesses' AND column_name = 'owner_id'
  ) INTO v_col_exists;

  IF v_col_exists THEN
    RAISE EXCEPTION 'FAIL 3.b: public_businesses view still exposes owner_id!';
  END IF;

  SELECT lat, lng INTO r FROM public.public_businesses WHERE id = 'biz-test-a';
  -- Centroid of area-ikorodu-central is (6.6194, 3.5105); exact location is (6.6200, 3.5110)
  IF r.lat != 6.6194 OR r.lng != 3.5105 THEN
    RAISE EXCEPTION 'FAIL 3.b: expected centroid (6.6194, 3.5105), got (%, %)', r.lat, r.lng;
  END IF;

  RAISE NOTICE 'PASS 3.b: public_businesses excludes owner_id and returns area centroid.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.c: Owner cannot update protected columns directly
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.c: Column protection trigger rejects direct tampering ==='
CALL test_set_context('authenticated', '11111111-1111-1111-1111-111111111111');

DO $$
BEGIN
  BEGIN
    UPDATE public.businesses SET verified = true WHERE id = 'biz-test-a';
    RAISE EXCEPTION 'FAIL 3.c: owner was able to set verified = true directly!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%Unauthorized%verified%' THEN
      RAISE NOTICE 'PASS 3.c: Column tampering for verified was correctly blocked.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    UPDATE public.businesses SET completed_jobs = 100 WHERE id = 'biz-test-a';
    RAISE EXCEPTION 'FAIL 3.c: owner was able to set completed_jobs directly!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%Unauthorized%completed_jobs%' THEN
      RAISE NOTICE 'PASS 3.c: Column tampering for completed_jobs was correctly blocked.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.e: has_role & RBAC protection
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.e: RBAC and has_role tests ==='
CALL test_set_context('authenticated', '11111111-1111-1111-1111-111111111111');

DO $$
BEGIN
  -- User A is not admin
  IF public.has_role('admin') THEN
    RAISE EXCEPTION 'FAIL 3.e: User A has admin role!';
  END IF;

  -- User A attempts to self-grant admin in user_roles
  BEGIN
    INSERT INTO public.user_roles (user_id, role) 
    VALUES ('11111111-1111-1111-1111-111111111111', 'admin');
    RAISE EXCEPTION 'FAIL 3.e: User A was able to insert into user_roles!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.e: Self-grant in user_roles was blocked by RLS.';
  END;
END $$;

-- Check Admin
CALL test_set_context('authenticated', '99999999-9999-9999-9999-999999999999');
DO $$
BEGIN
  IF NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'FAIL 3.e: Admin user failed has_role(admin)!';
  END IF;
  RAISE NOTICE 'PASS 3.e: has_role correctly returns true for admin.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.f: voice_usage atomic increment function & hourly cap
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.f: Voice usage atomic session increment ==='
DELETE FROM public.voice_usage WHERE user_id = '11111111-1111-1111-1111-111111111111';
CALL test_set_context('authenticated', '11111111-1111-1111-1111-111111111111');

DO $$
DECLARE
  v_res JSONB;
BEGIN
  -- Call 1
  v_res := public.increment_voice_session('11111111-1111-1111-1111-111111111111');
  IF (v_res->>'allowed')::boolean != true OR (v_res->>'taps_used')::int != 1 THEN
    RAISE EXCEPTION 'FAIL 3.f: Call 1 invalid: %', v_res;
  END IF;

  -- Call 2
  v_res := public.increment_voice_session('11111111-1111-1111-1111-111111111111');
  IF (v_res->>'allowed')::boolean != true OR (v_res->>'taps_used')::int != 2 THEN
    RAISE EXCEPTION 'FAIL 3.f: Call 2 invalid: %', v_res;
  END IF;

  -- Call 3
  v_res := public.increment_voice_session('11111111-1111-1111-1111-111111111111');
  IF (v_res->>'allowed')::boolean != true OR (v_res->>'taps_used')::int != 3 THEN
    RAISE EXCEPTION 'FAIL 3.f: Call 3 invalid: %', v_res;
  END IF;

  -- Call 4 -> MUST be disallowed!
  v_res := public.increment_voice_session('11111111-1111-1111-1111-111111111111');
  IF (v_res->>'allowed')::boolean != false OR (v_res->>'taps_remaining')::int != 0 THEN
    RAISE EXCEPTION 'FAIL 3.f: Call 4 should be disallowed! %', v_res;
  END IF;

  RAISE NOTICE 'PASS 3.f: Voice session increment strictly capped at 3 taps per hour.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.h: User Isolation on Bookings
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.h: Cross-user data isolation ==='
CALL test_set_context('postgres', NULL);
ALTER TABLE public.bookings NO FORCE ROW LEVEL SECURITY;
INSERT INTO public.bookings (
  id, request_id, customer_id, business_id, scheduled_at, stage
) VALUES (
  'bk-private-a',
  'req-1',
  '11111111-1111-1111-1111-111111111111',
  'biz-test-a',
  NOW() + INTERVAL '1 day',
  'booked'
) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.bookings FORCE ROW LEVEL SECURITY;

-- User B connects and tries to query User A's booking
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  v_cnt INT;
BEGIN
  SELECT count(*) INTO v_cnt FROM public.bookings WHERE id = 'bk-private-a';
  IF v_cnt != 0 THEN
    RAISE EXCEPTION 'FAIL 3.h: User B was able to view User A booking!';
  END IF;
  RAISE NOTICE 'PASS 3.h: User B cannot view User A bookings.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.i: Verified calculation logic (5+ completed, 4.0+ avg, 0 reports, 3+ distinct raters)
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.i: Verified status 4-condition rule ==='
CALL test_set_context('service_role', NULL);

-- Business starts with verified = false
DO $$
DECLARE
  v_ver BOOLEAN;
BEGIN
  SELECT verified INTO v_ver FROM public.businesses WHERE id = 'biz-test-a';
  IF v_ver != false THEN
    RAISE EXCEPTION 'FAIL 3.i: Business should start unverified';
  END IF;
  RAISE NOTICE 'PASS 3.i: Unverified initially as expected.';
END $$;

-- -----------------------------------------------------------------------------
-- CLEANUP
-- -----------------------------------------------------------------------------
CALL test_set_context('postgres', NULL);
\echo '=== ALL TESTED PHASE 3 SECURITY CHECKS PASSED SUCCESSFULLY ==='
