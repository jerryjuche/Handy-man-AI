import fs from 'node:fs';
import path from 'node:path';

/**
 * Rate Limiter by Purpose:
 * - lab: 10 requests per 10 minutes sliding window.
 * - conversation: up to 20 requests per session, with sessions capped at 3 per hour.
 * Persists counters to .voice-lab/rate-limits.json (and syncs to database if configured).
 */

const STORAGE_DIR = path.resolve(process.cwd(), '.voice-lab');
const STORAGE_FILE = path.join(STORAGE_DIR, 'rate-limits.json');

export type RateLimitPurpose = 'lab' | 'conversation';

interface UserUsageRecord {
  labTimestamps: number[];
  conversationSessions: {
    sessionId: string;
    startedAt: number;
    requestCount: number;
  }[];
}

interface PersistedRateLimits {
  users: Record<string, UserUsageRecord>;
}

// In-memory cache synced with disk
let store: PersistedRateLimits = { users: {} };

function loadStore(): void {
  try {
    if (fs.existsSync(STORAGE_FILE)) {
      const data = fs.readFileSync(STORAGE_FILE, 'utf-8');
      store = JSON.parse(data);
      if (!store.users) store.users = {};
    }
  } catch {
    store = { users: {} };
  }
}

function saveStore(): void {
  try {
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    fs.writeFileSync(STORAGE_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // Non-fatal
  }
}

loadStore();

const LAB_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const LAB_MAX_REQUESTS = 10;

const CONVERSATION_SESSION_MAX_REQUESTS = 20;
const CONVERSATION_MAX_SESSIONS_PER_HOUR = 3;
const HOUR_MS = 60 * 60 * 1000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  errorReason?: string;
}

export function checkUserRateLimit(
  userId: string,
  purpose: RateLimitPurpose = 'lab',
  sessionId?: string
): RateLimitResult {
  const now = Date.now();
  if (!store.users[userId]) {
    store.users[userId] = { labTimestamps: [], conversationSessions: [] };
  }
  const user = store.users[userId];

  if (purpose === 'lab') {
    // Clean timestamps older than 10 minutes
    user.labTimestamps = user.labTimestamps.filter((ts) => now - ts < LAB_WINDOW_MS);

    if (user.labTimestamps.length >= LAB_MAX_REQUESTS) {
      const oldest = user.labTimestamps[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + LAB_WINDOW_MS - now) / 1000));
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
        errorReason: `Voice Lab rate limit exceeded. Please wait ${retryAfterSeconds}s before retrying.`,
      };
    }

    user.labTimestamps.push(now);
    saveStore();
    return {
      allowed: true,
      remaining: LAB_MAX_REQUESTS - user.labTimestamps.length,
      retryAfterSeconds: 0,
    };
  }

  // Purpose: 'conversation'
  // Clean sessions older than 1 hour
  user.conversationSessions = user.conversationSessions.filter(
    (s) => now - s.startedAt < HOUR_MS
  );

  const activeSessionId = sessionId || `default-session-${userId}`;
  let session = user.conversationSessions.find((s) => s.sessionId === activeSessionId);

  if (!session) {
    // New session starting: check hourly cap of 3 sessions
    if (user.conversationSessions.length >= CONVERSATION_MAX_SESSIONS_PER_HOUR) {
      const oldestSession = user.conversationSessions[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestSession.startedAt + HOUR_MS - now) / 1000));
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
        errorReason: `Hourly conversation session limit (3/hr) exceeded. Wait ${retryAfterSeconds}s before starting a new session.`,
      };
    }

    session = { sessionId: activeSessionId, startedAt: now, requestCount: 0 };
    user.conversationSessions.push(session);
  }

  // Check request count within the session (max 20 requests)
  if (session.requestCount >= CONVERSATION_SESSION_MAX_REQUESTS) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
      errorReason: `Session voice turn limit (20 requests) reached. Please end this session or wait before beginning another.`,
    };
  }

  session.requestCount += 1;
  saveStore();

  return {
    allowed: true,
    remaining: CONVERSATION_SESSION_MAX_REQUESTS - session.requestCount,
    retryAfterSeconds: 0,
  };
}

/**
 * Async rate limiter that invokes Supabase atomic RPC when configured with caller's own token.
 * Falls back to local disk persistence for local development.
 */
export async function checkUserRateLimitAsync(
  userId: string,
  purpose: RateLimitPurpose = 'lab',
  sessionId?: string,
  authHeader?: string
): Promise<RateLimitResult> {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const anonKey = process.env.SUPABASE_ANON_KEY;

  if (url && anonKey && authHeader && !authHeader.includes('mock-random-dev-token')) {
    try {
      const res = await fetch(`${url}/rest/v1/rpc/record_rate_limit_turn`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_purpose: purpose,
          p_session_id: sessionId || '',
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as any;
        return {
          allowed: Boolean(data.allowed),
          remaining: Number(data.remaining) || 0,
          retryAfterSeconds: Number(data.retry_after_seconds) || 0,
          errorReason: data.allowed
            ? undefined
            : `Voice rate limit exceeded. Please wait ${data.retry_after_seconds}s before retrying.`,
        };
      }
    } catch {
      // Fallback to local storage on network/connection failure
    }
  }

  return checkUserRateLimit(userId, purpose, sessionId);
}

export function resetRateLimitsForTests(): void {
  store = { users: {} };
  saveStore();
}
