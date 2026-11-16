-- ==============================================================================
-- HANDY MAN: MIGRATION V3 (USER ROLES & SECURITY DEFINER HAS_ROLE)
-- Replaces single-table boolean with standard role-based access control (RBAC).
-- ==============================================================================

-- 1. Create user_roles table
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'customer', 'provider', 'seller')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, role)
);

-- 2. Enable Row Level Security
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. RLS Policies
-- Users can view their own roles
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
CREATE POLICY "Users can view their own roles"
  ON public.user_roles
  FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can view all roles
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
CREATE POLICY "Admins can view all roles"
  ON public.user_roles
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role = 'admin'
    )
  );

-- 4. Security-definer has_role function
-- Executes with owner privileges so it can safely verify roles without giving clients direct write grants.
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
GRANT EXECUTE ON FUNCTION public.has_role(text) TO anon;

-- 5. Helper trigger to automatically give the first signed-up user (or specified email) the admin role if needed
-- To grant a specific user admin access in Supabase SQL editor:
-- INSERT INTO public.user_roles (user_id, role) VALUES ('<USER_UUID>', 'admin') ON CONFLICT DO NOTHING;
