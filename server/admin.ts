import { z } from 'zod';

export type AdminCheckCode =
  | 'missing_token'
  | 'not_admin'
  | 'not_configured'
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

const SupabaseUserSchema = z.object({ id: z.string().min(1) });
const ProfileRowSchema = z.object({ is_admin: z.boolean().nullable() });

function bearerToken(authorization: string | undefined): string | null {
  if (!authorization) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  return match ? match[1].trim() : null;
}

function supabaseConfig(): { url: string; anonKey: string } {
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
 * Verifies the caller against profiles.is_admin in Supabase. There is deliberately
 * no local override: without Supabase configuration the lab stays closed.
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
    throw new AdminCheckError(
      'upstream_error',
      502,
      'The admin check could not reach Supabase.'
    );
  }

  if (!userResponse.ok) {
    throw new AdminCheckError('missing_token', 401, 'The admin session is not valid.');
  }

  const user = SupabaseUserSchema.safeParse(await userResponse.json().catch(() => null));
  if (!user.success) {
    throw new AdminCheckError('upstream_error', 502, 'The admin check returned an unexpected response.');
  }

  let profileResponse: Response;
  try {
    profileResponse = await fetch(
      `${url}/rest/v1/profiles?select=is_admin&id=eq.${encodeURIComponent(user.data.id)}`,
      { headers }
    );
  } catch {
    throw new AdminCheckError(
      'upstream_error',
      502,
      'The admin check could not reach Supabase.'
    );
  }

  if (!profileResponse.ok) {
    throw new AdminCheckError('upstream_error', 502, 'The admin role could not be read.');
  }

  const rows = z.array(ProfileRowSchema).safeParse(await profileResponse.json().catch(() => null));
  if (!rows.success) {
    throw new AdminCheckError('upstream_error', 502, 'The admin role could not be read.');
  }

  const isAdmin = rows.data.some((row) => row.is_admin === true);
  if (!isAdmin) {
    throw new AdminCheckError('not_admin', 403, 'This page is for administrators only.');
  }
}
