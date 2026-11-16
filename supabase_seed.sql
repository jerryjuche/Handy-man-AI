-- ==============================================================================
-- HANDY MAN: SUPABASE SEED DATA [Sample]
-- Pilot Area Seeds & Sample Businesses for Ikorodu, Lagos
-- ==============================================================================

-- 1. Pilot Areas
INSERT INTO public.areas (id, name, lga, centroid_lat, centroid_lng) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'Ikorodu Central / Garage', 'Ikorodu', 6.619400, 3.510500),
  ('a1000000-0000-0000-0000-000000000002', 'Agric / Asolo', 'Ikorodu', 6.612000, 3.498000),
  ('a1000000-0000-0000-0000-000000000003', 'Benson / Lagos Road', 'Ikorodu', 6.615000, 3.504000),
  ('a1000000-0000-0000-0000-000000000004', 'Ebute / Ipakodo', 'Ikorodu', 6.610000, 3.518000),
  ('a1000000-0000-0000-0000-000000000005', 'Sabo Market', 'Ikorodu', 6.623000, 3.513000)
ON CONFLICT (name) DO NOTHING;

-- 2. Demo/Sample Provider Profiles [Sample]
INSERT INTO auth.users (id, email) VALUES
  ('b1000000-0000-0000-0000-000000000001', 'sample_barber@handyman.local'),
  ('b1000000-0000-0000-0000-000000000002', 'sample_plumber@handyman.local'),
  ('b1000000-0000-0000-0000-000000000003', 'sample_generator@handyman.local')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, username, display_name, language, area_id) VALUES
  ('b1000000-0000-0000-0000-000000000001', 'sample_barber', '[Sample] Ade Cuts Barbershop', 'en', 'a1000000-0000-0000-0000-000000000001'),
  ('b1000000-0000-0000-0000-000000000002', 'sample_plumber', '[Sample] Baba Ikorodu Plumbing', 'pcm', 'a1000000-0000-0000-0000-000000000002'),
  ('b1000000-0000-0000-0000-000000000003', 'sample_generator', '[Sample] Top Gen Repairs & Sales', 'ha', 'a1000000-0000-0000-0000-000000000003')
ON CONFLICT (id) DO NOTHING;

-- 3. Demo Businesses [Sample]
INSERT INTO public.businesses (
  id, owner_id, brand_name, kind, categories, location_mode, public_area_id, reveal_exact, building_type, status, verified, completed_jobs, rating_avg, rating_count, distinct_raters_count
) VALUES
  (
    'c1000000-0000-0000-0000-000000000001',
    'b1000000-0000-0000-0000-000000000001',
    '[Sample] Ade Clean Fades',
    'service',
    ARRAY['barber'],
    'exact',
    'a1000000-0000-0000-0000-000000000001',
    true,
    'barbershop',
    'available',
    true,
    8,
    4.9,
    8,
    6
  ),
  (
    'c1000000-0000-0000-0000-000000000002',
    'b1000000-0000-0000-0000-000000000002',
    '[Sample] Ikorodu Pipe Specialists',
    'service',
    ARRAY['plumber'],
    'area_only',
    'a1000000-0000-0000-0000-000000000002',
    false,
    'workshop',
    'available',
    true,
    14,
    4.8,
    12,
    9
  ),
  (
    'c1000000-0000-0000-0000-000000000003',
    'b1000000-0000-0000-0000-000000000003',
    '[Sample] Ikorodu Heavy Gen Repair',
    'both',
    ARRAY['generator_repair', 'electrical'],
    'exact',
    'a1000000-0000-0000-0000-000000000003',
    true,
    'generator_shop',
    'available',
    false,
    2,
    4.5,
    2,
    2
  )
ON CONFLICT (id) DO NOTHING;

-- 4. Sample Business Locations (Owner private coordinates) [Sample]
INSERT INTO public.business_locations (business_id, owner_id, lat, lng) VALUES
  ('c1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 6.619550, 3.510800),
  ('c1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000002', 6.612100, 3.498400),
  ('c1000000-0000-0000-0000-000000000003', 'b1000000-0000-0000-0000-000000000003', 6.615200, 3.504300)
ON CONFLICT (business_id) DO NOTHING;
