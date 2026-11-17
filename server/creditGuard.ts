import fs from 'node:fs';
import path from 'node:path';

/**
 * Persistent Credit Guard for ElevenLabs.
 * Enforces caps on:
 * 1. Speech characters (daily & monthly)
 * 2. Transcription duration in seconds (daily & monthly)
 * Persists counters to .voice-lab/credit-guard.json for lab/dev,
 * with database sync capability in production.
 */

const STORAGE_DIR = path.resolve(process.cwd(), '.voice-lab');
const STORAGE_FILE = path.join(STORAGE_DIR, 'credit-guard.json');

export interface CreditGuardState {
  dailyChars: number;
  monthlyChars: number;
  dailyAudioSec: number;
  monthlyAudioSec: number;
  lastDay: string; // YYYY-MM-DD
  lastMonth: string; // YYYY-MM
  isQuotaExceeded: boolean;
}

export function getDailyCap(): number {
  const envVal = process.env.VOICE_DAILY_CHAR_CAP;
  return envVal ? parseInt(envVal, 10) || 400 : 400;
}

export function getMonthlyCap(): number {
  const envVal = process.env.VOICE_MONTHLY_CHAR_CAP;
  return envVal ? parseInt(envVal, 10) || 8000 : 8000;
}

export function getDailyAudioSecCap(): number {
  const envVal = process.env.VOICE_DAILY_AUDIO_SEC_CAP;
  return envVal ? parseInt(envVal, 10) || 120 : 120; // 2 minutes / day
}

export function getMonthlyAudioSecCap(): number {
  const envVal = process.env.VOICE_MONTHLY_AUDIO_SEC_CAP;
  return envVal ? parseInt(envVal, 10) || 2400 : 2400; // 40 minutes / month
}

function todayKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function thisMonthKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function loadCreditGuardState(): CreditGuardState {
  const day = todayKey();
  const month = thisMonthKey();

  let state: CreditGuardState = {
    dailyChars: 0,
    monthlyChars: 0,
    dailyAudioSec: 0,
    monthlyAudioSec: 0,
    lastDay: day,
    lastMonth: month,
    isQuotaExceeded: false,
  };

  try {
    if (fs.existsSync(STORAGE_FILE)) {
      const raw = fs.readFileSync(STORAGE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<CreditGuardState>;
      state = {
        dailyChars: typeof parsed.dailyChars === 'number' ? parsed.dailyChars : 0,
        monthlyChars: typeof parsed.monthlyChars === 'number' ? parsed.monthlyChars : 0,
        dailyAudioSec: typeof parsed.dailyAudioSec === 'number' ? parsed.dailyAudioSec : 0,
        monthlyAudioSec: typeof parsed.monthlyAudioSec === 'number' ? parsed.monthlyAudioSec : 0,
        lastDay: parsed.lastDay || day,
        lastMonth: parsed.lastMonth || month,
        isQuotaExceeded: Boolean(parsed.isQuotaExceeded),
      };
    }
  } catch {
    // Fall back to clean state
  }

  // Handle month rollover
  if (state.lastMonth !== month) {
    state.monthlyChars = 0;
    state.monthlyAudioSec = 0;
    state.lastMonth = month;
    state.isQuotaExceeded = false;
  }

  // Handle day rollover
  if (state.lastDay !== day) {
    state.dailyChars = 0;
    state.dailyAudioSec = 0;
    state.lastDay = day;
  }

  return state;
}

export function saveCreditGuardState(state: CreditGuardState): void {
  try {
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    fs.writeFileSync(STORAGE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Non-fatal if filesystem is restricted
  }

  // If in production with Supabase configured, attempt async sync
  if (process.env.NODE_ENV === 'production' && process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) {
    syncToDatabase(state).catch(() => {});
  }
}

async function syncToDatabase(state: CreditGuardState): Promise<void> {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return;

  await fetch(`${url}/rest/v1/credit_usage`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({
      day: state.lastDay,
      daily_chars: state.dailyChars,
      monthly_chars: state.monthlyChars,
      daily_audio_sec: state.dailyAudioSec,
      monthly_audio_sec: state.monthlyAudioSec,
      quota_exceeded: state.isQuotaExceeded,
      updated_at: new Date().toISOString(),
    }),
  }).catch(() => {});
}

export function checkCreditGuard(charCount = 0): void {
  const state = loadCreditGuardState();
  const dailyCap = getDailyCap();
  const monthlyCap = getMonthlyCap();

  if (state.isQuotaExceeded) {
    throw new Error('QUOTA_EXCEEDED');
  }

  if (state.dailyChars + charCount > dailyCap) {
    throw new Error('DAILY_LIMIT_EXCEEDED');
  }

  if (state.monthlyChars + charCount > monthlyCap) {
    throw new Error('MONTHLY_LIMIT_EXCEEDED');
  }
}

export function checkSttCreditGuard(audioSec = 0): void {
  const state = loadCreditGuardState();
  const dailyCap = getDailyAudioSecCap();
  const monthlyCap = getMonthlyAudioSecCap();

  if (state.isQuotaExceeded) {
    throw new Error('QUOTA_EXCEEDED');
  }

  if (state.dailyAudioSec + audioSec > dailyCap) {
    throw new Error('DAILY_AUDIO_LIMIT_EXCEEDED');
  }

  if (state.monthlyAudioSec + audioSec > monthlyCap) {
    throw new Error('MONTHLY_AUDIO_LIMIT_EXCEEDED');
  }
}

export function recordSynthesizedChars(charCount: number): void {
  const state = loadCreditGuardState();
  state.dailyChars += charCount;
  state.monthlyChars += charCount;
  saveCreditGuardState(state);
}

export function recordTranscribedSeconds(seconds: number): void {
  const state = loadCreditGuardState();
  state.dailyAudioSec += Math.ceil(seconds);
  state.monthlyAudioSec += Math.ceil(seconds);
  saveCreditGuardState(state);
}

export function markQuotaExceeded(): void {
  const state = loadCreditGuardState();
  state.isQuotaExceeded = true;
  saveCreditGuardState(state);
}

export function resetCreditGuardForTests(override?: Partial<CreditGuardState>): void {
  const day = todayKey();
  const month = thisMonthKey();
  const state: CreditGuardState = {
    dailyChars: 0,
    monthlyChars: 0,
    dailyAudioSec: 0,
    monthlyAudioSec: 0,
    lastDay: day,
    lastMonth: month,
    isQuotaExceeded: false,
    ...override,
  };
  saveCreditGuardState(state);
}

export function getCreditGuardStatus(): {
  dailyChars: number;
  maxDailyChars: number;
  monthlyChars: number;
  maxMonthlyChars: number;
  dailyAudioSec: number;
  maxDailyAudioSec: number;
  monthlyAudioSec: number;
  maxMonthlyAudioSec: number;
  isQuotaExceeded: boolean;
} {
  const state = loadCreditGuardState();
  return {
    dailyChars: state.dailyChars,
    maxDailyChars: getDailyCap(),
    monthlyChars: state.monthlyChars,
    maxMonthlyChars: getMonthlyCap(),
    dailyAudioSec: state.dailyAudioSec,
    maxDailyAudioSec: getDailyAudioSecCap(),
    monthlyAudioSec: state.monthlyAudioSec,
    maxMonthlyAudioSec: getMonthlyAudioSecCap(),
    isQuotaExceeded: state.isQuotaExceeded,
  };
}

/**
 * Async credit guard that invokes Supabase atomic RPC with the service_role
 * key from server env (never the caller's token, never logged).
 * This is a GLOBAL counter — only the server may update it.
 * Falls back to local disk persistence when Supabase is not configured.
 * The disk fallback checks AND records atomically (same as the DB function).
 */
export async function recordCreditUsageAsync(
  chars = 0,
  audioSec = 0,
): Promise<{ allowed: boolean; reason?: string }> {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && serviceKey) {
    try {
      const res = await fetch(`${url}/rest/v1/rpc/record_credit_usage_atomic`, {
        method: 'POST',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_chars: chars,
          p_audio_sec: audioSec,
          p_daily_char_cap: getDailyCap(),
          p_monthly_char_cap: getMonthlyCap(),
          p_daily_audio_cap: getDailyAudioSecCap(),
          p_monthly_audio_cap: getMonthlyAudioSecCap(),
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        return {
          allowed: Boolean(data.allowed),
          reason: typeof data.reason === 'string' ? data.reason : undefined,
        };
      }
    } catch {
      // Fall back to local check on network/connection failure
    }
  }

  // Local fallback: check AND record atomically to match DB strictness
  const state = loadCreditGuardState();
  const dailyCap = getDailyCap();
  const monthlyCap = getMonthlyCap();
  const dailyAudioCap = getDailyAudioSecCap();
  const monthlyAudioCap = getMonthlyAudioSecCap();

  if (state.isQuotaExceeded) {
    return { allowed: false, reason: 'QUOTA_EXCEEDED' };
  }
  if (chars > 0 && state.dailyChars + chars > dailyCap) {
    return { allowed: false, reason: 'DAILY_LIMIT_EXCEEDED' };
  }
  if (chars > 0 && state.monthlyChars + chars > monthlyCap) {
    return { allowed: false, reason: 'MONTHLY_LIMIT_EXCEEDED' };
  }
  if (audioSec > 0 && state.dailyAudioSec + audioSec > dailyAudioCap) {
    return { allowed: false, reason: 'DAILY_AUDIO_LIMIT_EXCEEDED' };
  }
  if (audioSec > 0 && state.monthlyAudioSec + audioSec > monthlyAudioCap) {
    return { allowed: false, reason: 'MONTHLY_AUDIO_LIMIT_EXCEEDED' };
  }

  // Record usage atomically (check passed, now record)
  if (chars > 0) {
    state.dailyChars += chars;
    state.monthlyChars += chars;
  }
  if (audioSec > 0) {
    state.dailyAudioSec += Math.ceil(audioSec);
    state.monthlyAudioSec += Math.ceil(audioSec);
  }
  saveCreditGuardState(state);

  return { allowed: true };
}
