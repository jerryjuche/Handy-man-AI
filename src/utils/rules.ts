import { BuildingSize } from '../types';

/**
 * Calculates building height based on verified completed jobs
 * small: 0 to 4 completed jobs
 * medium: 5 to 19 completed jobs
 * tall: 20 or more completed jobs
 */
export function calculateBuildingSize(completedJobs: number): BuildingSize {
  if (completedJobs >= 20) return 'tall';
  if (completedJobs >= 5) return 'medium';
  return 'small';
}

/**
 * Verified Rule:
 * verified = true only when completed_jobs >= 5 AND rating_avg >= 4.0 AND open_reports == 0
 */
export function isVerifiedBusiness(
  completedJobs: number,
  ratingAvg: number,
  openReportsCount: number = 0
): boolean {
  return completedJobs >= 5 && ratingAvg >= 4.0 && openReportsCount === 0;
}

/**
 * Privacy Rule:
 * If reveal_exact is false, fuzzed coordinates apply a deterministic jitter ~400m
 * to safeguard exact artisan / home workshop addresses while showing local area presence.
 */
export function getFuzzedCoordinates(
  lat: number,
  lng: number,
  revealExact: boolean,
  jitterSeed: number = 42
): { lat: number; lng: number } {
  if (revealExact) {
    return { lat, lng };
  }
  // Deterministic pseudo-random offset (approx 0.0035 degrees ~= 380-400 meters)
  const angle = ((jitterSeed * 137.5) % 360) * (Math.PI / 180);
  const deltaLat = Math.sin(angle) * 0.0035;
  const deltaLng = Math.cos(angle) * 0.0035;
  return {
    lat: Number((lat + deltaLat).toFixed(5)),
    lng: Number((lng + deltaLng).toFixed(5)),
  };
}

/**
 * Voice tap rate limiter:
 * 3 taps per hour for customer role to prevent LLM quota exhaustion
 */
export function checkVoiceLimit(
  tapsUsedThisHour: number,
  limit: number = 3
): { allowed: boolean; remaining: number } {
  const remaining = Math.max(0, limit - tapsUsedThisHour);
  return {
    allowed: remaining > 0,
    remaining,
  };
}

/**
 * Trust & Rating Rule:
 * Only customers with an accepted and completed job/order through the app can rate
 */
export function canCustomerRate(hasCompletedJob: boolean): boolean {
  return Boolean(hasCompletedJob);
}

/**
 * Category cap rule:
 * Anyone can be provider and seller, up to 2 categories per profile.
 */
export function canAddCategory(currentCategories: string[], newCategory: string): boolean {
  if (currentCategories.includes(newCategory)) return true;
  return currentCategories.length < 2;
}

/**
 * Format currency in Nigerian Naira
 */
export function formatNaira(amountNaira: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amountNaira);
}

/**
 * Verification progress helper: caps display at target of 5/5
 */
export function formatVerificationProgress(completedJobs: number, target: number = 5): string {
  return `${Math.min(target, Math.max(0, completedJobs))}/${target}`;
}

