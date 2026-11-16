import { z } from 'zod';

export type AdminCheckCode =
  | 'missing_token'
  | 'not_admin'
  | 'not_configured'
  | 'schema_missing'
  | 'upstream_error';

export class AdminCheckError extends Error {
  constructor(
    public readonly code: AdminCheckCode,
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'AdminCheckError';
  }
}

const SupabaseUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().optional(),
  app_metadata: z
    .object({
      role: z.string().optional(),
      is_admin: z.boolean().optional(),
    })
    .optional(),
  user_metadata: z
    .object({
      role: z.string().optional(),
      is_admin: z.boolean().optional(),
    })
    .optional(),
});

const ProfileRowSchema = z.object({ is_admin: z.boolean().nullable() });
const UserRoleRowSchema = z.object({ role: z.string() });

function bearerToken(authorization: string | undefined): string | null {
  if (!authorization) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  return match ? match[1].trim() : null;
}

export function supabaseConfig(): { url: string; anonKey: string } {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const anonKey = process.env.SUPABASE_ANON_KEY || '';
  if (!url || !anonKey) {
    throw new AdminCheckError(
      'not_configured',
      503,
      'Admin checks are not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY on the server.'
    );
  }
  return { url, anonKey };
}

/**
 * Validates the caller's JWT against Supabase Auth.
 * Used to lock down voice endpoints to signed-in users.
 */
export async function verifyUser(authorization: string | undefined): Promise<{ id: string; email?: string }> {
  const token = bearerToken(authorization);
  if (!token) {
    throw new AdminCheckError('missing_token', 401, 'Sign-in is required to use voice services.');
  }

  const { url, anonKey } = supabaseConfig();
  const headers = { apikey: anonKey, Authorization: `Bearer ${token}` };

  let response: Response;
  try {
    response = await fetch(`${url}/auth/v1/user`, { headers });
  } catch {
    throw new AdminCheckError('upstream_error', 502, 'Could not reach Supabase auth.');
  }

  if (!response.ok) {
    throw new AdminCheckError('missing_token', 401, 'Your session has expired. Please sign in again.');
  }

  const parsed = SupabaseUserSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    throw new AdminCheckError('upstream_error', 502, 'Invalid auth user response.');
  }

  return { id: parsed.data.id, email: parsed.data.email };
}

/**
 * Verifies admin privileges using:
 * 1. public.has_role(role) security definer RPC function (preferred)
 * 2. public.user_roles table
 * 3. public.profiles.is_admin column (legacy migration v2 fallback)
 * 4. user auth metadata role ('admin')
 */
export async function requireAdmin(authorization: string | undefined): Promise<void> {
  const token = bearerToken(authorization);
  if (!token) {
    throw new AdminCheckError('missing_token', 401, 'Admin sign-in is required.');
  }

  const { url, anonKey } = supabaseConfig();
  const headers = { apikey: anonKey, Authorization: `Bearer ${token}` };

  let userResponse: Response;
  try {
    userResponse = await fetch(`${url}/auth/v1/user`, { headers });
  } catch {
    throw new AdminCheckError('upstream_error', 502, 'The admin check could not reach Supabase.');
  }

  if (!userResponse.ok) {
    throw new AdminCheckError('missing_token', 401, 'The admin session is not valid.');
  }

  const user = SupabaseUserSchema.safeParse(await userResponse.json().catch(() => null));
  if (!user.success) {
    throw new AdminCheckError('upstream_error', 502, 'The admin check returned an unexpected response.');
  }

  // Check 1: User auth metadata role
  if (
    user.data.app_metadata?.role === 'admin' ||
    user.data.app_metadata?.is_admin === true ||
    user.data.user_metadata?.role === 'admin' ||
    user.data.user_metadata?.is_admin === true
  ) {
    return;
  }

  // Check 2: has_role security definer RPC
  try {
    const rpcResponse = await fetch(`${url}/rest/v1/rpc/has_role`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'admin' }),
    });
    if (rpcResponse.ok) {
      const isRoleAdmin = await rpcResponse.json().catch(() => false);
      if (isRoleAdmin === true) return;
    }
  } catch {
    // Continue to next check if RPC fails
  }

  // Check 3: user_roles table
  let userRolesMissing = false;
  try {
    const rolesResponse = await fetch(
      `${url}/rest/v1/user_roles?select=role&user_id=eq.${encodeURIComponent(user.data.id)}&role=eq.admin`,
      { headers }
    );
    if (rolesResponse.ok) {
      const rows = z.array(UserRoleRowSchema).safeParse(await rolesResponse.json().catch(() => null));
      if (rows.success && rows.data.some((r) => r.role === 'admin')) {
        return;
      }
    } else if (rolesResponse.status === 404) {
      userRolesMissing = true;
    }
  } catch {
    // Continue to profiles check
  }

  // Check 4: profiles table is_admin
  let profilesMissing = false;
  try {
    const profileResponse = await fetch(
      `${url}/rest/v1/profiles?select=is_admin&id=eq.${encodeURIComponent(user.data.id)}`,
      { headers }
    );
    if (profileResponse.ok) {
      const rows = z.array(ProfileRowSchema).safeParse(await profileResponse.json().catch(() => null));
      if (rows.success && rows.data.some((row) => row.is_admin === true)) {
        return;
      }
      throw new AdminCheckError('not_admin', 403, 'This page is for administrators only.');
    } else if (profileResponse.status === 404) {
      profilesMissing = true;
    }
  } catch (err) {
    if (err instanceof AdminCheckError) throw err;
  }

  if (userRolesMissing && profilesMissing) {
    throw new AdminCheckError(
      'schema_missing',
      503,
      'Database tables (user_roles / profiles) do not exist yet in Supabase. Please apply the migration.'
    );
  }

  throw new AdminCheckError('not_admin', 403, 'This page is for administrators only.');
}
