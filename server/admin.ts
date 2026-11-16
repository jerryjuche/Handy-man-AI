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

export interface RequestContext {
  remoteAddress?: string;
}

// User schema from Supabase Auth:
// Note: user_metadata is intentionally NOT checked because it is client-editable in Supabase!
// app_metadata is secure and can only be set via the service role / SQL.
const SupabaseUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().optional(),
  app_metadata: z
    .object({
      role: z.string().optional(),
      is_admin: z.boolean().optional(),
    })
    .optional(),
});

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
 * Checks whether a request qualifies for the dev-only local bypass.
 * STRICT:
 * 1. ALLOW_DEV_BYPASS=1
 * 2. NODE_ENV=development
 * 3. Uses ONLY socket remoteAddress (strictly loopback 127.0.0.1, ::1, ::ffff:127.0.0.1)
 * Never reads Host or X-Forwarded-For headers to prevent spoofing.
 */
export function isLocalhostDevRequest(context?: RequestContext): boolean {
  if (process.env.ALLOW_DEV_BYPASS !== '1') {
    return false;
  }
  if (process.env.NODE_ENV !== 'development') {
    return false;
  }
  if (!context?.remoteAddress) {
    return false;
  }

  const addr = context.remoteAddress;
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

export function getDevBypassToken(): string | null {
  const token = process.env.DEV_BYPASS_TOKEN;
  if (!token || token.trim().length === 0) {
    return null;
  }
  return token.trim();
}

/**
 * Validates caller identity:
 * - In local development: accepts random DEV_BYPASS_TOKEN if requested from localhost socket.
 * - Otherwise: validates JWT with Supabase Auth (/auth/v1/user).
 */
export async function verifyUser(
  authorization: string | undefined,
  context?: RequestContext
): Promise<{ id: string; email?: string }> {
  const token = bearerToken(authorization);
  if (!token) {
    throw new AdminCheckError('missing_token', 401, 'Sign-in is required to use voice services.');
  }

  // Dev-only bypass for localhost during development using random DEV_BYPASS_TOKEN from env
  const devToken = getDevBypassToken();
  if (devToken && token === devToken && isLocalhostDevRequest(context)) {
    return { id: 'dev-admin-id', email: 'dev-admin@localhost' };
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
 * Enforces admin authorization.
 * Strict rules:
 * 1. Dev-only localhost bypass (DEV_BYPASS_TOKEN) when ALLOW_DEV_BYPASS=1 and NODE_ENV=development.
 * 2. Supabase Auth app_metadata (set only by server/service role, NOT client user_metadata).
 * 3. Security definer public.has_role(role) RPC.
 * 4. public.user_roles table.
 * NO client-editable user_metadata or profiles.is_admin fallback.
 */
export async function requireAdmin(
  authorization: string | undefined,
  context?: RequestContext
): Promise<void> {
  const token = bearerToken(authorization);
  if (!token) {
    throw new AdminCheckError('missing_token', 401, 'Admin sign-in is required.');
  }

  // Check 1: Dev-only localhost bypass
  const devToken = getDevBypassToken();
  if (devToken && token === devToken && isLocalhostDevRequest(context)) {
    return;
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

  // Check 2: Secure app_metadata (managed strictly server-side / service_role)
  if (user.data.app_metadata?.role === 'admin' || user.data.app_metadata?.is_admin === true) {
    return;
  }

  // Check 3: Security-definer has_role function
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
    // Continue to user_roles check
  }

  // Check 4: user_roles table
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
      throw new AdminCheckError(
        'schema_missing',
        503,
        'Database table user_roles does not exist yet in Supabase. Please apply the migration.'
      );
    }
  } catch (err) {
    if (err instanceof AdminCheckError) throw err;
  }

  throw new AdminCheckError('not_admin', 403, 'This page is for administrators only.');
}
