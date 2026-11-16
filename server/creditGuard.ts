import fs from 'node:fs';
import path from 'node:path';

/**
 * Persistent Credit Guard for ElevenLabs.
 * Caps daily characters at 400 and monthly characters at 8,000 (configurable).
 * Persists counters to .voice-lab/credit-guard.json so restarts do not bypass limits.
 */

const STORAGE_DIR = path.resolve(process.cwd(), '.voice-lab');
const STORAGE_FILE = path.join(STORAGE_DIR, 'credit-guard.json');

export interface CreditGuardState {
  dailyChars: number;
  monthlyChars: number;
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
        lastDay: parsed.lastDay || day,
        lastMonth: parsed.lastMonth || month,
        isQuotaExceeded: Boolean(parsed.isQuotaExceeded),
      };
    }
  } catch {
    // If corrupt, fall back to fresh state
  }

  // Handle month rollover
  if (state.lastMonth !== month) {
    state.monthlyChars = 0;
    state.lastMonth = month;
    state.isQuotaExceeded = false;
  }

  // Handle day rollover
  if (state.lastDay !== day) {
    state.dailyChars = 0;
    state.lastDay = day;
    // Don't reset isQuotaExceeded on day rollover if it was upstream 402, but reset daily cap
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
    // Non-fatal if filesystem is readonly in special test runner
  }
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

export function recordSynthesizedChars(charCount: number): void {
  const state = loadCreditGuardState();
  state.dailyChars += charCount;
  state.monthlyChars += charCount;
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
  isQuotaExceeded: boolean;
} {
  const state = loadCreditGuardState();
  return {
    dailyChars: state.dailyChars,
    maxDailyChars: getDailyCap(),
    monthlyChars: state.monthlyChars,
    maxMonthlyChars: getMonthlyCap(),
    isQuotaExceeded: state.isQuotaExceeded,
  };
}
