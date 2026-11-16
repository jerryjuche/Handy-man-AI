/**
 * Global credit guard for ElevenLabs.
 * Prevents runaway credit consumption and tracks quota depletion (HTTP 402).
 */

const MAX_DAILY_CHARACTERS = 50_000;
let dailyCharsSynthesized = 0;
let lastResetDate = new Date().toDateString();
let isQuotaExceeded = false;

function checkReset(): void {
  const today = new Date().toDateString();
  if (today !== lastResetDate) {
    dailyCharsSynthesized = 0;
    lastResetDate = today;
    isQuotaExceeded = false;
  }
}

export function checkCreditGuard(charCount = 0): void {
  checkReset();
  if (isQuotaExceeded) {
    throw new Error('QUOTA_EXCEEDED');
  }
  if (dailyCharsSynthesized + charCount > MAX_DAILY_CHARACTERS) {
    throw new Error('DAILY_LIMIT_EXCEEDED');
  }
}

export function recordSynthesizedChars(charCount: number): void {
  checkReset();
  dailyCharsSynthesized += charCount;
}

export function markQuotaExceeded(): void {
  isQuotaExceeded = true;
}

export function getCreditGuardStatus(): {
  dailyChars: number;
  maxDailyChars: number;
  isQuotaExceeded: boolean;
} {
  checkReset();
  return {
    dailyChars: dailyCharsSynthesized,
    maxDailyChars: MAX_DAILY_CHARACTERS,
    isQuotaExceeded,
  };
}
