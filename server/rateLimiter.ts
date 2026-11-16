/**
 * Per-user rate limiting for voice endpoints.
 * Tightened to protect against abuse and respect the 400 daily character cap.
 */

interface RateLimitBucket {
  timestamps: number[];
}

const userBuckets = new Map<string, RateLimitBucket>();

// 10 requests per 10 minutes per user
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 10;

export function checkUserRateLimit(userId: string): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  let bucket = userBuckets.get(userId);
  if (!bucket) {
    bucket = { timestamps: [] };
    userBuckets.set(userId, bucket);
  }

  // Filter out timestamps outside the sliding window
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < WINDOW_MS);

  if (bucket.timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldestTimestamp = bucket.timestamps[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestTimestamp + WINDOW_MS - now) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  bucket.timestamps.push(now);
  return {
    allowed: true,
    remaining: MAX_REQUESTS_PER_WINDOW - bucket.timestamps.length,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitsForTests(): void {
  userBuckets.clear();
}
