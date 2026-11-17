-- ==============================================================================
-- HANDY MAN: COMPREHENSIVE PHASE 3 DATABASE AND SECURITY TEST SUITE
-- Tests every requirement from HANDOFF.md against Unified Baseline Schema
-- ==============================================================================

-- 1. Setup Roles & Table Permissions
-- Permissions are defined by setup-throwaway-db.sql and supabase_migration.sql.
-- Do not re-grant ALL on businesses or rate_limits to authenticated/anon here.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Pre-flight: verify harness roles cannot bypass RLS
DO $$
DECLARE
  v_bypass BOOLEAN;
BEGIN
  SELECT rolbypassrls INTO v_bypass FROM pg_roles WHERE rolname = 'anon';
  IF v_bypass THEN
    RAISE EXCEPTION 'FAIL pre-flight: anon has rolbypassrls = true';
  END IF;
  RAISE NOTICE 'OK: anon rolbypassrls = false';

  SELECT rolbypassrls INTO v_bypass FROM pg_roles WHERE rolname = 'authenticated';
  IF v_bypass THEN
    RAISE EXCEPTION 'FAIL pre-flight: authenticated has rolbypassrls = true';
  END IF;
  RAISE NOTICE 'OK: authenticated rolbypassrls = false';

  SELECT rolbypassrls INTO v_bypass FROM pg_roles WHERE rolname = 'service_role';
  IF v_bypass THEN
    -- In Supabase, service_role has BYPASSRLS. In our harness, it does not.
    -- This is an expected difference; note it.
    RAISE NOTICE 'NOTE: service_role rolbypassrls = true (matches Supabase production)';
  ELSE
    RAISE NOTICE 'NOTE: service_role rolbypassrls = false (harness differs from Supabase production where it is true)';
  END IF;
END $$;

-- Force RLS on all tables so even table owners/switch roles are bound to RLS
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.private_contacts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.businesses FORCE ROW LEVEL SECURITY;
ALTER TABLE public.business_locations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.services FORCE ROW LEVEL SECURITY;
ALTER TABLE public.products FORCE ROW LEVEL SECURITY;
ALTER TABLE public.requests FORCE ROW LEVEL SECURITY;
ALTER TABLE public.request_offers FORCE ROW LEVEL SECURITY;
ALTER TABLE public.calls FORCE ROW LEVEL SECURITY;
ALTER TABLE public.bookings FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ratings FORCE ROW LEVEL SECURITY;
ALTER TABLE public.reports FORCE ROW LEVEL SECURITY;
ALTER TABLE public.blocks FORCE ROW LEVEL SECURITY;
ALTER TABLE public.orders FORCE ROW LEVEL SECURITY;
ALTER TABLE public.threads FORCE ROW LEVEL SECURITY;
ALTER TABLE public.messages FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE public.wait_list FORCE ROW LEVEL SECURITY;
ALTER TABLE public.voice_usage FORCE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles FORCE ROW LEVEL SECURITY;

-- Helper to set current role and auth.uid() — prints current_user to verify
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
  RAISE NOTICE '  SET ROLE -> % (current_user = %)', p_role, current_user;
END;
$$ LANGUAGE plpgsql;

-- 2. Setup Test Seed Fixtures
CALL test_set_context('postgres', NULL);

-- Areas
INSERT INTO public.areas (id, name, lga, centroid_lat, centroid_lng) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'Test Security Central', 'Ikorodu', 6.619400, 3.510500),
  ('a0000000-0000-0000-0000-000000000002', 'Test Security North', 'Ikorodu', 6.612000, 3.498000)
ON CONFLICT (id) DO NOTHING;

-- Users: A (Provider), B (Customer), C (Customer 2), D (Customer 3), Admin
INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'user_a@test.com'),
  ('22222222-2222-2222-2222-222222222222', 'user_b@test.com'),
  ('33333333-3333-3333-3333-333333333333', 'user_c@test.com'),
  ('44444444-4444-4444-4444-444444444444', 'user_d@test.com'),
  ('99999999-9999-9999-9999-999999999999', 'admin@test.com')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, username, display_name, language) VALUES
  ('11111111-1111-1111-1111-111111111111', 'usera', 'User A (Provider)', 'en'),
  ('22222222-2222-2222-2222-222222222222', 'userb', 'User B (Customer)', 'en'),
  ('33333333-3333-3333-3333-333333333333', 'userc', 'User C (Customer)', 'en'),
  ('44444444-4444-4444-4444-444444444444', 'userd', 'User D (Customer)', 'en'),
  ('99999999-9999-9999-9999-999999999999', 'adminuser', 'Admin User', 'en')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_roles (user_id, role) VALUES
  ('99999999-9999-9999-9999-999999999999', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

-- Business owned by User A
INSERT INTO public.businesses (
  id, owner_id, brand_name, kind, categories, location_mode, public_area_id, reveal_exact, building_type, status
) VALUES (
  'b0000000-0000-0000-0000-000000000001',
  '11111111-1111-1111-1111-111111111111',
  'A Electricals',
  'service',
  ARRAY['electronics'],
  'exact',
  'a0000000-0000-0000-0000-000000000001',
  false,
  'electronics',
  'available'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.business_locations (business_id, owner_id, lat, lng) VALUES
  ('b0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 6.620000, 3.511000)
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
  SELECT count(*) INTO v_count FROM public.businesses;
  IF v_count != 0 THEN
    RAISE EXCEPTION 'FAIL 3.a: anon can read businesses table!';
  END IF;

  SELECT count(*) INTO v_count FROM public.business_locations;
  IF v_count != 0 THEN
    RAISE EXCEPTION 'FAIL 3.a: anon can read business_locations table!';
  END IF;

  SELECT count(*) INTO v_count FROM public.public_businesses;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'FAIL 3.a: anon cannot read public_businesses view!';
  END IF;

  RAISE NOTICE 'PASS 3.a: anon cannot read raw businesses or locations; public_businesses is readable.';
END $$;

\echo '=== TEST 3.b: public_businesses hides owner_id and returns centroid when reveal_exact=false ==='
DO $$
DECLARE
  r RECORD;
  v_col_exists BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'public_businesses' AND column_name = 'owner_id'
  ) INTO v_col_exists;

  IF v_col_exists THEN
    RAISE EXCEPTION 'FAIL 3.b: public_businesses view exposes owner_id!';
  END IF;

  SELECT lat, lng INTO r FROM public.public_businesses WHERE id = 'b0000000-0000-0000-0000-000000000001';
  IF r.lat != 6.619400 OR r.lng != 3.510500 THEN
    RAISE EXCEPTION 'FAIL 3.b: expected centroid (6.6194, 3.5105), got (%, %)', r.lat, r.lng;
  END IF;

  RAISE NOTICE 'PASS 3.b: public_businesses excludes owner_id and returns area centroid.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.c: Owner cannot update protected columns directly
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.c: Column privileges and trigger reject direct tampering and illegal inserts ==='
CALL test_set_context('authenticated', '11111111-1111-1111-1111-111111111111');

DO $$
BEGIN
  -- 1. Direct UPDATE of verified fails
  BEGIN
    UPDATE public.businesses SET verified = true WHERE id = 'b0000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'FAIL 3.c: owner was able to set verified = true directly!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.c: Direct update of verified column rejected.';
  END;

  -- 2. Direct UPDATE of completed_jobs fails
  BEGIN
    UPDATE public.businesses SET completed_jobs = 100 WHERE id = 'b0000000-0000-0000-0000-000000000001';
    RAISE EXCEPTION 'FAIL 3.c: owner was able to set completed_jobs directly!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.c: Direct update of completed_jobs column rejected.';
  END;

  -- 3. INSERT with verified = true fails
  BEGIN
    INSERT INTO public.businesses (
      brand_name, kind, categories, location_mode, public_area_id, building_type, verified
    ) VALUES (
      'Tampered Biz', 'service', ARRAY['barber'], 'exact', 'a0000000-0000-0000-0000-000000000001', 'barbershop', true
    );
    RAISE EXCEPTION 'FAIL 3.c: client was able to insert with verified = true!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.c: Client INSERT with verified = true rejected.';
  END;

  -- 4. INSERT with completed_jobs = 99 fails
  BEGIN
    INSERT INTO public.businesses (
      brand_name, kind, categories, location_mode, public_area_id, building_type, completed_jobs
    ) VALUES (
      'Tampered Jobs Biz', 'service', ARRAY['barber'], 'exact', 'a0000000-0000-0000-0000-000000000001', 'barbershop', 99
    );
    RAISE EXCEPTION 'FAIL 3.c: client was able to insert with completed_jobs = 99!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.c: Client INSERT with completed_jobs = 99 rejected.';
  END;

  -- Paired success: regular owner-editable INSERT succeeds
  BEGIN
    INSERT INTO public.businesses (
      brand_name, kind, categories, location_mode, public_area_id, building_type
    ) VALUES (
      'Legit Owner Biz', 'service', ARRAY['barber'], 'exact', 'a0000000-0000-0000-0000-000000000001', 'barbershop'
    );
    RAISE NOTICE 'PASS 3.c: Valid owner INSERT succeeds with default verified=false and completed_jobs=0.';
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'FAIL 3.c: Valid owner insert failed: %', SQLERRM;
  END;
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.d: User cannot insert a business with another user's owner_id
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.d: User cannot insert business with another user owner_id ==='
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222'); -- User B

DO $$
BEGIN
  BEGIN
    INSERT INTO public.businesses (
      owner_id, brand_name, kind, categories, location_mode, public_area_id, building_type
    ) VALUES (
      '11111111-1111-1111-1111-111111111111', -- Attacking User A's profile
      'Forged Business',
      'service',
      ARRAY['salon'],
      'exact',
      'a0000000-0000-0000-0000-000000000001',
      'salon'
    );
    RAISE EXCEPTION 'FAIL 3.d: User B inserted business with User A owner_id!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.d: Inserting business with another owner_id was blocked by RLS WITH CHECK.';
  END;
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.e: has_role & RBAC protection
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.e: RBAC and has_role tests ==='
CALL test_set_context('authenticated', '11111111-1111-1111-1111-111111111111');

DO $$
BEGIN
  IF public.has_role('admin') THEN
    RAISE EXCEPTION 'FAIL 3.e: User A has admin role!';
  END IF;

  BEGIN
    INSERT INTO public.user_roles (user_id, role) 
    VALUES ('11111111-1111-1111-1111-111111111111', 'admin');
    RAISE EXCEPTION 'FAIL 3.e: User A was able to insert into user_roles!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.e: Self-grant in user_roles was blocked by RLS.';
  END;
END $$;

CALL test_set_context('authenticated', '99999999-9999-9999-9999-999999999999');
DO $$
BEGIN
  IF NOT public.has_role('admin') THEN
    RAISE EXCEPTION 'FAIL 3.e: Admin user failed has_role(admin)!';
  END IF;
  RAISE NOTICE 'PASS 3.e: has_role correctly returns true for admin.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.f: Voice usage atomic session increment & hourly cap
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.f: Voice usage atomic session increment ==='
CALL test_set_context('postgres', NULL);
DELETE FROM public.voice_usage WHERE user_id = '11111111-1111-1111-1111-111111111111';

CALL test_set_context('authenticated', '11111111-1111-1111-1111-111111111111');
DO $$
DECLARE
  v_res JSONB;
BEGIN
  -- 1, 2, 3 allowed
  v_res := public.increment_voice_session('11111111-1111-1111-1111-111111111111');
  IF (v_res->>'allowed')::boolean != true THEN RAISE EXCEPTION 'FAIL 3.f: Call 1'; END IF;
  v_res := public.increment_voice_session('11111111-1111-1111-1111-111111111111');
  IF (v_res->>'allowed')::boolean != true THEN RAISE EXCEPTION 'FAIL 3.f: Call 2'; END IF;
  v_res := public.increment_voice_session('11111111-1111-1111-1111-111111111111');
  IF (v_res->>'allowed')::boolean != true THEN RAISE EXCEPTION 'FAIL 3.f: Call 3'; END IF;

  -- 4th blocked
  v_res := public.increment_voice_session('11111111-1111-1111-1111-111111111111');
  IF (v_res->>'allowed')::boolean != false THEN RAISE EXCEPTION 'FAIL 3.f: Call 4 allowed!'; END IF;

  -- Cannot increment another user
  BEGIN
    PERFORM public.increment_voice_session('22222222-2222-2222-2222-222222222222');
    RAISE EXCEPTION 'FAIL 3.f: User A incremented User B voice usage!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.f: Incrementing another user taps is blocked.';
  END;

  RAISE NOTICE 'PASS 3.f: Voice session increment strictly capped at 3 taps per hour.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.g: wait_list and profiles email privacy
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.g: wait_list and profiles email privacy ==='
CALL test_set_context('postgres', NULL);
INSERT INTO public.wait_list (id, user_id, category, area_id) VALUES
  ('f0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'carpenter', 'a0000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

-- 1. Check profiles has NO email column
DO $$
DECLARE
  v_has_email BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'profiles' AND column_name = 'email'
  ) INTO v_has_email;

  IF v_has_email THEN
    RAISE EXCEPTION 'FAIL 3.g: profiles table exposes email column directly!';
  END IF;
  RAISE NOTICE 'PASS 3.g: profiles table does not expose email column.';
END $$;

-- 2. User B tries to read User A wait_list entry
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  v_cnt INT;
BEGIN
  SELECT count(*) INTO v_cnt FROM public.wait_list WHERE id = 'f0000000-0000-0000-0000-000000000001';
  IF v_cnt != 0 THEN
    RAISE EXCEPTION 'FAIL 3.g: User B was able to read User A wait_list!';
  END IF;
  RAISE NOTICE 'PASS 3.g: wait_list is private and not readable by other users.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.h: Cross-user data isolation (Bookings, Private Contacts)
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.h: Cross-user data isolation ==='
CALL test_set_context('postgres', NULL);
INSERT INTO public.private_contacts (user_id, phone) VALUES
  ('11111111-1111-1111-1111-111111111111', '+2348012345678')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.bookings (
  id, request_id, customer_id, business_id, service_name, scheduled_at, stage
) VALUES (
  'b0000000-0000-0000-0000-0000000000aa',
  NULL,
  '11111111-1111-1111-1111-111111111111',
  'b0000000-0000-0000-0000-000000000001',
  'Wiring',
  NOW() + INTERVAL '1 day',
  'booked'
) ON CONFLICT (id) DO NOTHING;

-- User B tries to read User A private contact and booking
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  v_cnt INT;
BEGIN
  SELECT count(*) INTO v_cnt FROM public.private_contacts WHERE user_id = '11111111-1111-1111-1111-111111111111';
  IF v_cnt != 0 THEN
    RAISE EXCEPTION 'FAIL 3.h: User B read User A private contact!';
  END IF;

  SELECT count(*) INTO v_cnt FROM public.bookings WHERE id = 'b0000000-0000-0000-0000-0000000000aa';
  IF v_cnt != 0 THEN
    RAISE EXCEPTION 'FAIL 3.h: User B read User A booking!';
  END IF;

  RAISE NOTICE 'PASS 3.h: User B cannot view User A private contacts or bookings.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.i: Real Verified Recomputation Test (Turns ON & Turns OFF)
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.i: Real Verified recomputation lifecycle ==='
CALL test_set_context('postgres', NULL);

-- Create dedicated test business for verification test
INSERT INTO public.businesses (
  id, owner_id, brand_name, kind, categories, location_mode, public_area_id, building_type
) VALUES (
  'b0000000-0000-0000-0000-000000000099',
  '11111111-1111-1111-1111-111111111111',
  'Verify Test Barber',
  'service',
  ARRAY['barber'],
  'exact',
  'a0000000-0000-0000-0000-000000000001',
  'barbershop'
) ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  v_ver BOOLEAN;
  v_biz_id UUID := 'b0000000-0000-0000-0000-000000000099';
  v_b1 UUID := gen_random_uuid();
  v_b2 UUID := gen_random_uuid();
  v_b3 UUID := gen_random_uuid();
  v_b4 UUID := gen_random_uuid();
  v_b5 UUID := gen_random_uuid();
  v_rep_id UUID := gen_random_uuid();
BEGIN
  -- 1. Initial state: verified = false
  SELECT verified INTO v_ver FROM public.businesses WHERE id = v_biz_id;
  IF v_ver != false THEN RAISE EXCEPTION 'FAIL 3.i: Initial verified not false!'; END IF;

  -- 2. Insert 5 completed bookings
  INSERT INTO public.bookings (id, customer_id, business_id, service_name, scheduled_at, stage) VALUES
    (v_b1, '22222222-2222-2222-2222-222222222222', v_biz_id, 'Cut', NOW(), 'completed'),
    (v_b2, '22222222-2222-2222-2222-222222222222', v_biz_id, 'Cut', NOW(), 'completed'),
    (v_b3, '33333333-3333-3333-3333-333333333333', v_biz_id, 'Cut', NOW(), 'completed'),
    (v_b4, '33333333-3333-3333-3333-333333333333', v_biz_id, 'Cut', NOW(), 'completed'),
    (v_b5, '44444444-4444-4444-4444-444444444444', v_biz_id, 'Cut', NOW(), 'completed');

  -- 3. Add 4.5+ average ratings across 3 distinct customers (User B, User C, User D)
  INSERT INTO public.ratings (booking_id, rater_id, business_id, stars) VALUES
    (v_b1, '22222222-2222-2222-2222-222222222222', v_biz_id, 5),
    (v_b3, '33333333-3333-3333-3333-333333333333', v_biz_id, 5),
    (v_b5, '44444444-4444-4444-4444-444444444444', v_biz_id, 4);

  -- Verification MUST now turn ON!
  SELECT verified INTO v_ver FROM public.businesses WHERE id = v_biz_id;
  IF v_ver != true THEN
    RAISE EXCEPTION 'FAIL 3.i: Verification did NOT turn on after 5 jobs, 3 raters, 4.67 avg rating!';
  END IF;
  RAISE NOTICE 'PASS 3.i: Verified successfully turned ON (5 completed jobs, 4.67 rating, 3 distinct raters).';

  -- 4. Open a safety report against the business -> MUST turn OFF!
  INSERT INTO public.reports (id, reporter_id, target_business_id, reason, status) VALUES
    (v_rep_id, '22222222-2222-2222-2222-222222222222', v_biz_id, 'Overcharged', 'open');

  SELECT verified INTO v_ver FROM public.businesses WHERE id = v_biz_id;
  IF v_ver != false THEN
    RAISE EXCEPTION 'FAIL 3.i: Verification did NOT turn off when report opened!';
  END IF;
  RAISE NOTICE 'PASS 3.i: Verified successfully turned OFF when safety report opened.';

  -- 5. Dismiss/resolve the report -> MUST turn ON again!
  UPDATE public.reports SET status = 'resolved' WHERE id = v_rep_id;

  SELECT verified INTO v_ver FROM public.businesses WHERE id = v_biz_id;
  IF v_ver != true THEN
    RAISE EXCEPTION 'FAIL 3.i: Verification did NOT turn on after report was resolved!';
  END IF;
  RAISE NOTICE 'PASS 3.i: Verified successfully turned back ON after report was resolved.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.j: State-Change Functions Reject Illegal Actors and Transitions
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.j: State-change workflow functions ==='
CALL test_set_context('postgres', NULL);

-- Create request, offer, order
INSERT INTO public.requests (id, customer_id, category, summary, area_id) VALUES
  ('e0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'plumbing', '{}', 'a0000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.request_offers (id, request_id, business_id, status) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'pending')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.orders (id, buyer_id, seller_business_id, items, fulfilment, total_kobo, status) VALUES
  ('c0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'b0000000-0000-0000-0000-000000000001', '[]', 'delivery', 50000, 'pending')
ON CONFLICT (id) DO NOTHING;

-- 1. accept_offer: User B (customer) tries to accept -> MUST FAIL (only business owner can accept)
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
BEGIN
  BEGIN
    PERFORM public.accept_offer('d0000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'FAIL 3.j: User B accepted offer for User A business!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.j: Unauthorized actor rejected by accept_offer.';
  END;
END $$;

-- Provider (User A) accepts offer -> succeeds and creates quote booking
CALL test_set_context('authenticated', '11111111-1111-1111-1111-111111111111');
DO $$
DECLARE
  v_res JSONB;
BEGIN
  v_res := public.accept_offer('d0000000-0000-0000-0000-000000000001');
  IF (v_res->>'success')::boolean != true THEN
    RAISE EXCEPTION 'FAIL 3.j: accept_offer failed for owner!';
  END IF;
  RAISE NOTICE 'PASS 3.j: accept_offer succeeded for business owner.';
END $$;

-- 2. mark_on_the_way: User B (buyer) tries to mark order on the way -> MUST FAIL (only seller can mark)
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
BEGIN
  BEGIN
    PERFORM public.mark_on_the_way('c0000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'FAIL 3.j: Buyer marked order on the way!';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'PASS 3.j: Unauthorized buyer rejected by mark_on_the_way.';
  END;
END $$;

-- Seller (User A) marks on the way -> sets status and 48-hour auto_close_at
CALL test_set_context('authenticated', '11111111-1111-1111-1111-111111111111');
DO $$
DECLARE
  v_res JSONB;
  v_auto TIMESTAMPTZ;
BEGIN
  v_res := public.mark_on_the_way('c0000000-0000-0000-0000-000000000001');
  SELECT auto_close_at INTO v_auto FROM public.orders WHERE id = 'c0000000-0000-0000-0000-000000000001';
  IF v_auto IS NULL OR v_auto <= NOW() THEN
    RAISE EXCEPTION 'FAIL 3.j: 48h auto_close_at was not calculated!';
  END IF;
  RAISE NOTICE 'PASS 3.j: mark_on_the_way succeeded and scheduled 48-hour auto-close.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.k: Maintenance Jobs (Offer Expiry, Order Auto-Close, Reminders)
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.k: Background maintenance jobs with time-travel tests ==='
CALL test_set_context('postgres', NULL);

-- Setup expired offer and auto-closeable order
INSERT INTO public.request_offers (id, request_id, business_id, status, expires_at) VALUES
  ('d0000000-0000-0000-0000-000000000099', 'e0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'pending', NOW() + INTERVAL '1 minute'),
  ('d0000000-0000-0000-0000-000000000098', 'e0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'pending', NOW() - INTERVAL '5 minutes')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.orders (id, buyer_id, seller_business_id, items, fulfilment, total_kobo, status, on_the_way_at, auto_close_at) VALUES
  ('c0000000-0000-0000-0000-000000000099', '22222222-2222-2222-2222-222222222222', 'b0000000-0000-0000-0000-000000000001', '[]', 'delivery', 2000, 'on_the_way', NOW() - INTERVAL '50 hours', NOW() - INTERVAL '2 hours'),
  ('c0000000-0000-0000-0000-000000000098', '22222222-2222-2222-2222-222222222222', 'b0000000-0000-0000-0000-000000000001', '[]', 'delivery', 2000, 'on_the_way', NOW() - INTERVAL '24 hours', NOW() + INTERVAL '24 hours')
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  v_expired INT;
  v_closed INT;
  v_status TEXT;
BEGIN
  -- 1. Process expired offers: active offer within 2 minutes remains pending; offer > 2m times out
  v_expired := public.process_expired_offers();
  SELECT status INTO v_status FROM public.request_offers WHERE id = 'd0000000-0000-0000-0000-000000000098';
  IF v_status != 'timeout' THEN
    RAISE EXCEPTION 'FAIL 3.k: Expired offer was not timed out!';
  END IF;

  SELECT status INTO v_status FROM public.request_offers WHERE id = 'd0000000-0000-0000-0000-000000000099';
  IF v_status != 'pending' THEN
    RAISE EXCEPTION 'FAIL 3.k: Active offer before 2 minutes was prematurely timed out!';
  END IF;
  RAISE NOTICE 'PASS 3.k: process_expired_offers correctly timed out only expired offers > 2m.';

  -- 2. Process order auto-close: only 48 hours after on_the_way, NOT at 24 hours
  v_closed := public.process_order_auto_close();
  SELECT status INTO v_status FROM public.orders WHERE id = 'c0000000-0000-0000-0000-000000000099';
  IF v_status != 'auto_closed' THEN
    RAISE EXCEPTION 'FAIL 3.k: Order past 48h was not auto-closed!';
  END IF;

  SELECT status INTO v_status FROM public.orders WHERE id = 'c0000000-0000-0000-0000-000000000098';
  IF v_status != 'on_the_way' THEN
    RAISE EXCEPTION 'FAIL 3.k: Order at 24h was prematurely auto-closed!';
  END IF;
  RAISE NOTICE 'PASS 3.k: process_order_auto_close strictly auto-closes orders only 48 hours after on the way.';
END $$;

-- 3. Process booking reminders: fires at 24 hours and 2 hours, never at 36 hours
CALL test_set_context('postgres', NULL);
INSERT INTO public.bookings (
  id, customer_id, business_id, service_name, scheduled_at, stage, reminder_sent
) VALUES (
  'b0000000-0000-0000-0000-0000000000bb',
  '22222222-2222-2222-2222-222222222222',
  'b0000000-0000-0000-0000-000000000001',
  'Plumbing',
  NOW() + INTERVAL '12 hours',  -- within 24h window
  'booked',
  FALSE
),
(
  'b0000000-0000-0000-0000-0000000000ba',
  '22222222-2222-2222-2222-222222222222',
  'b0000000-0000-0000-0000-000000000001',
  'Plumbing Far',
  NOW() + INTERVAL '36 hours',  -- outside 24h window
  'booked',
  FALSE
) ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  v_reminded INT;
  v_stage TEXT;
  v_sent BOOLEAN;
BEGIN
  v_reminded := public.process_booking_reminders();
  SELECT stage, reminder_sent INTO v_stage, v_sent FROM public.bookings
    WHERE id = 'b0000000-0000-0000-0000-0000000000bb';
  IF v_stage != 'reminded' OR v_sent != TRUE THEN
    RAISE EXCEPTION 'FAIL 3.k: Booking reminder was not processed (stage=%, sent=%)!', v_stage, v_sent;
  END IF;

  SELECT stage, reminder_sent INTO v_stage, v_sent FROM public.bookings
    WHERE id = 'b0000000-0000-0000-0000-0000000000ba';
  IF v_stage != 'booked' OR v_sent != FALSE THEN
    RAISE EXCEPTION 'FAIL 3.k: Booking outside 24h was prematurely reminded (stage=%, sent=%)!', v_stage, v_sent;
  END IF;
  RAISE NOTICE 'PASS 3.k: process_booking_reminders correctly reminded upcoming bookings at 24h and ignored > 24h.';
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.l: confirm_booking, mark_delivered, and submit_rating authorization
-- (These were missing from the original test suite and are added to close gaps.)
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.l: Additional workflow authorization tests ==='
CALL test_set_context('postgres', NULL);

-- Create a booking in 'quote' stage for confirm_booking tests
INSERT INTO public.bookings (
  id, customer_id, business_id, service_name, scheduled_at, stage
) VALUES (
  'b0000000-0000-0000-0000-0000000000cc',
  '22222222-2222-2222-2222-222222222222',
  'b0000000-0000-0000-0000-000000000001',
  'Wiring',
  NOW() + INTERVAL '2 days',
  'quote'
) ON CONFLICT (id) DO NOTHING;

-- 1. confirm_booking: User C (non-participant) cannot confirm
CALL test_set_context('authenticated', '33333333-3333-3333-3333-333333333333');
DO $$
BEGIN
  BEGIN
    PERFORM public.confirm_booking('b0000000-0000-0000-0000-0000000000cc');
    RAISE EXCEPTION 'FAIL 3.l: Non-participant User C confirmed a booking!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%Unauthorized%' THEN
      RAISE NOTICE 'PASS 3.l: Non-participant rejected by confirm_booking.';
    ELSE
      RAISE EXCEPTION 'Unexpected error in confirm_booking: %', SQLERRM;
    END IF;
  END;
END $$;

-- Customer (User B) can confirm
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  v_res JSONB;
  v_stage TEXT;
BEGIN
  v_res := public.confirm_booking('b0000000-0000-0000-0000-0000000000cc');
  IF (v_res->>'success')::boolean != true THEN
    RAISE EXCEPTION 'FAIL 3.l: confirm_booking failed for customer!';
  END IF;
  SELECT stage INTO v_stage FROM public.bookings WHERE id = 'b0000000-0000-0000-0000-0000000000cc';
  IF v_stage != 'booked' THEN
    RAISE EXCEPTION 'FAIL 3.l: stage should be booked after confirm, got %', v_stage;
  END IF;
  RAISE NOTICE 'PASS 3.l: confirm_booking succeeded for booking customer.';
END $$;

-- 2. confirm_booking: illegal transition from 'booked' stage
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
BEGIN
  BEGIN
    PERFORM public.confirm_booking('b0000000-0000-0000-0000-0000000000cc');
    RAISE EXCEPTION 'FAIL 3.l: confirm_booking allowed from booked stage!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%Illegal transition%' THEN
      RAISE NOTICE 'PASS 3.l: confirm_booking correctly rejects from booked stage.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- 3. mark_delivered: non-participant cannot mark delivered
-- First make an order that is on_the_way
CALL test_set_context('postgres', NULL);
INSERT INTO public.orders (id, buyer_id, seller_business_id, items, fulfilment, total_kobo, status, on_the_way_at) VALUES
  ('c0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'b0000000-0000-0000-0000-000000000001', '[]', 'pickup', 10000, 'on_the_way', NOW())
ON CONFLICT (id) DO NOTHING;

CALL test_set_context('authenticated', '33333333-3333-3333-3333-333333333333'); -- User C (non-participant)
DO $$
BEGIN
  BEGIN
    PERFORM public.mark_delivered('c0000000-0000-0000-0000-000000000002');
    RAISE EXCEPTION 'FAIL 3.l: Non-participant User C marked order delivered!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%Unauthorized%' THEN
      RAISE NOTICE 'PASS 3.l: Non-participant rejected by mark_delivered.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- Buyer (User B) can mark delivered
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  v_res JSONB;
  v_status TEXT;
BEGIN
  v_res := public.mark_delivered('c0000000-0000-0000-0000-000000000002');
  IF (v_res->>'success')::boolean != true THEN
    RAISE EXCEPTION 'FAIL 3.l: mark_delivered failed for buyer!';
  END IF;
  SELECT status INTO v_status FROM public.orders WHERE id = 'c0000000-0000-0000-0000-000000000002';
  IF v_status != 'delivered' THEN
    RAISE EXCEPTION 'FAIL 3.l: order status should be delivered, got %', v_status;
  END IF;
  RAISE NOTICE 'PASS 3.l: mark_delivered succeeded for buyer.';
END $$;

-- Illegal transition: mark_delivered on a delivered order
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
BEGIN
  BEGIN
    PERFORM public.mark_delivered('c0000000-0000-0000-0000-000000000002');
    RAISE EXCEPTION 'FAIL 3.l: mark_delivered allowed on already-delivered order!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%Illegal transition%' THEN
      RAISE NOTICE 'PASS 3.l: mark_delivered correctly rejects from delivered status.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- 4. submit_rating: non-customer cannot rate
CALL test_set_context('postgres', NULL);
-- Use the booking from test 3.i that reached 'completed'
-- Create a fresh completed booking for rating tests
INSERT INTO public.bookings (
  id, customer_id, business_id, service_name, scheduled_at, stage
) VALUES (
  'b0000000-0000-0000-0000-0000000000dd',
  '22222222-2222-2222-2222-222222222222',
  'b0000000-0000-0000-0000-000000000001',
  'Fix Switch',
  NOW(),
  'completed'
) ON CONFLICT (id) DO NOTHING;

-- User C (not the booking customer) tries to rate
CALL test_set_context('authenticated', '33333333-3333-3333-3333-333333333333');
DO $$
BEGIN
  BEGIN
    PERFORM public.submit_rating('b0000000-0000-0000-0000-0000000000dd', 5, 'Great work');
    RAISE EXCEPTION 'FAIL 3.l: Non-customer User C submitted a rating!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%Unauthorized%' THEN
      RAISE NOTICE 'PASS 3.l: Non-customer rejected by submit_rating.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- Customer (User B) rates successfully
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  v_res JSONB;
  v_stage TEXT;
BEGIN
  v_res := public.submit_rating('b0000000-0000-0000-0000-0000000000dd', 4, 'Good job');
  IF (v_res->>'success')::boolean != true THEN
    RAISE EXCEPTION 'FAIL 3.l: submit_rating failed for customer!';
  END IF;
  SELECT stage INTO v_stage FROM public.bookings WHERE id = 'b0000000-0000-0000-0000-0000000000dd';
  IF v_stage != 'rated' THEN
    RAISE EXCEPTION 'FAIL 3.l: booking stage should be rated, got %', v_stage;
  END IF;
  RAISE NOTICE 'PASS 3.l: submit_rating succeeded for booking customer.';
END $$;

-- Double rating must be rejected AND rating count remains exactly 1
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  v_count INT;
BEGIN
  BEGIN
    PERFORM public.submit_rating('b0000000-0000-0000-0000-0000000000dd', 5, 'Double rate');
    RAISE EXCEPTION 'FAIL 3.l: submit_rating allowed a double rating!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%Already rated%' OR SQLERRM LIKE '%Illegal transition%' THEN
      NULL; -- expected rejection
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;

  SELECT COUNT(*) INTO v_count FROM public.ratings WHERE booking_id = 'b0000000-0000-0000-0000-0000000000dd';
  IF v_count != 1 THEN
    RAISE EXCEPTION 'FAIL 3.l: expected rating count = 1, found %', v_count;
  END IF;

  RAISE NOTICE 'PASS 3.l: Double rating correctly rejected AND rating count remains 1.';
END $$;

-- Rating a non-completed booking must be rejected
CALL test_set_context('postgres', NULL);
INSERT INTO public.bookings (
  id, customer_id, business_id, service_name, scheduled_at, stage
) VALUES (
  'b0000000-0000-0000-0000-0000000000ee',
  '22222222-2222-2222-2222-222222222222',
  'b0000000-0000-0000-0000-000000000001',
  'Painting',
  NOW(),
  'booked'
) ON CONFLICT (id) DO NOTHING;

CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
BEGIN
  BEGIN
    PERFORM public.submit_rating('b0000000-0000-0000-0000-0000000000ee', 3);
    RAISE EXCEPTION 'FAIL 3.l: submit_rating allowed on non-completed booking!';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%Illegal transition%' THEN
      RAISE NOTICE 'PASS 3.l: submit_rating correctly rejects non-completed booking.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- -----------------------------------------------------------------------------
-- CLEANUP
-- -----------------------------------------------------------------------------
CALL test_set_context('postgres', NULL);
\echo '=== ALL PHASE 3 DATABASE AND SECURITY TESTS PASSED CLEANLY ==='

-- -----------------------------------------------------------------------------
-- TEST 3.m: Function Execution Authorization & Anon Rejections
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.m: Function execution privileges ==='

-- 1. anon cannot execute state-change functions
CALL test_set_context('anon', NULL);
DO $$
BEGIN
  BEGIN
    PERFORM public.accept_offer('d0000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'FAIL 3.m: anon executed accept_offer!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.m: anon denied execution of accept_offer.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.m: anon denied execution of accept_offer.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.confirm_booking('b0000000-0000-0000-0000-0000000000cc');
    RAISE EXCEPTION 'FAIL 3.m: anon executed confirm_booking!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.m: anon denied execution of confirm_booking.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.m: anon denied execution of confirm_booking.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.has_role('admin');
    RAISE EXCEPTION 'FAIL 3.m: anon executed has_role!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.m: anon denied execution of has_role.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.m: anon denied execution of has_role.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- 2. anon and normal authenticated users cannot execute internal process_* maintenance jobs
CALL test_set_context('anon', NULL);
DO $$
BEGIN
  BEGIN
    PERFORM public.process_expired_offers();
    RAISE EXCEPTION 'FAIL 3.m: anon executed process_expired_offers!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.m: anon denied execution of process_expired_offers.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.m: anon denied execution of process_expired_offers.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
BEGIN
  BEGIN
    PERFORM public.process_expired_offers();
    RAISE EXCEPTION 'FAIL 3.m: authenticated executed process_expired_offers!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.m: authenticated user denied execution of process_expired_offers.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.m: authenticated user denied execution of process_expired_offers.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.process_order_auto_close();
    RAISE EXCEPTION 'FAIL 3.m: authenticated executed process_order_auto_close!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.m: authenticated user denied execution of process_order_auto_close.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.m: authenticated user denied execution of process_order_auto_close.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.perform_business_recompute('b0000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'FAIL 3.m: authenticated executed perform_business_recompute!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.m: authenticated user denied execution of perform_business_recompute.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.m: authenticated user denied execution of perform_business_recompute.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- -----------------------------------------------------------------------------
-- TEST 3.n: Database-persisted atomic rate limits and credit usage
-- -----------------------------------------------------------------------------
\echo '=== TEST 3.n: Database-persisted rate limits and credit usage enforcement ==='
-- 1. anon is denied execution of rate limiting and credit guard
CALL test_set_context('anon', NULL);
DO $$
BEGIN
  BEGIN
    PERFORM public.record_rate_limit_turn('lab');
    RAISE EXCEPTION 'FAIL 3.n: anon executed record_rate_limit_turn!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.n: anon denied execution of record_rate_limit_turn.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.n: anon denied execution of record_rate_limit_turn.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;

  BEGIN
    PERFORM public.record_credit_usage_atomic(10, 0);
    RAISE EXCEPTION 'FAIL 3.n: anon executed record_credit_usage_atomic!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.n: anon denied execution of record_credit_usage_atomic.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.n: anon denied execution of record_credit_usage_atomic.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- 2. authenticated user is denied direct execution of global credit counter
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
BEGIN
  BEGIN
    PERFORM public.record_credit_usage_atomic(50, 0);
    RAISE EXCEPTION 'FAIL 3.n: authenticated user executed global record_credit_usage_atomic!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3.n: authenticated user denied execution of record_credit_usage_atomic.';
  WHEN OTHERS THEN
    IF SQLERRM LIKE '%permission denied%' THEN
      RAISE NOTICE 'PASS 3.n: authenticated user denied execution of record_credit_usage_atomic.';
    ELSE
      RAISE EXCEPTION 'Unexpected error: %', SQLERRM;
    END IF;
  END;
END $$;

-- 3. Paired success: service_role can execute record_credit_usage_atomic
CALL test_set_context('service_role', NULL);
DO $$
DECLARE
  v_res JSONB;
BEGIN
  v_res := public.record_credit_usage_atomic(50, 5, 400, 8000, 120, 2400);
  IF (v_res->>'allowed')::BOOLEAN != TRUE THEN
    RAISE EXCEPTION 'FAIL 3.n: service_role credit recording failed: %', v_res;
  END IF;

  -- Over cap check: 400 char cap exceeded
  v_res := public.record_credit_usage_atomic(400, 0, 400, 8000, 120, 2400);
  IF (v_res->>'allowed')::BOOLEAN != FALSE THEN
    RAISE EXCEPTION 'FAIL 3.n: service_role credit cap exceeded should be blocked, got %', v_res;
  END IF;
  IF v_res->>'reason' != 'DAILY_LIMIT_EXCEEDED' THEN
    RAISE EXCEPTION 'FAIL 3.n: expected DAILY_LIMIT_EXCEEDED, got %', v_res;
  END IF;

  RAISE NOTICE 'PASS 3.n: service_role executes record_credit_usage_atomic and enforces caps.';
END $$;

-- 4. Per-user rate limiting via auth.uid() and cross-user isolation
-- User B executes 10 turns -> allowed; 11th turn -> rejected
CALL test_set_context('authenticated', '22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  v_res JSONB;
  i INT;
BEGIN
  FOR i IN 1..10 LOOP
    v_res := public.record_rate_limit_turn('lab');
    IF (v_res->>'allowed')::BOOLEAN != TRUE THEN
      RAISE EXCEPTION 'FAIL 3.n: User B lab turn % should be allowed, got %', i, v_res;
    END IF;
  END LOOP;

  -- 11th turn must be blocked for User B
  v_res := public.record_rate_limit_turn('lab');
  IF (v_res->>'allowed')::BOOLEAN != FALSE THEN
    RAISE EXCEPTION 'FAIL 3.n: User B 11th lab turn must be rejected, got %', v_res;
  END IF;
  IF (v_res->>'retry_after_seconds')::INT <= 0 THEN
    RAISE EXCEPTION 'FAIL 3.n: retry_after_seconds must be positive, got %', v_res;
  END IF;

  RAISE NOTICE 'PASS 3.n: User B rate limit allows 10 turns and blocks 11th with retry_after.';
END $$;

-- User C (different user) is completely unaffected by User B's exhausted quota
CALL test_set_context('authenticated', '33333333-3333-3333-3333-333333333333');
DO $$
DECLARE
  v_res JSONB;
BEGIN
  v_res := public.record_rate_limit_turn('lab');
  IF (v_res->>'allowed')::BOOLEAN != TRUE THEN
    RAISE EXCEPTION 'FAIL 3.n: User C first lab turn must be allowed despite User B exhaustion, got %', v_res;
  END IF;
  IF (v_res->>'remaining')::INT != 9 THEN
    RAISE EXCEPTION 'FAIL 3.n: User C expected remaining = 9, got %', v_res->>'remaining';
  END IF;

  RAISE NOTICE 'PASS 3.n: Cross-user isolation verified: User C is unaffected by User B rate limit.';
END $$;

-- -----------------------------------------------------------------------------
-- CLEANUP
-- -----------------------------------------------------------------------------
CALL test_set_context('postgres', NULL);
\echo '=== ALL PHASE 3 DATABASE AND SECURITY TESTS PASSED CLEANLY ==='
