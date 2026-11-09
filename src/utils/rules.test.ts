import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBuildingSize,
  isVerifiedBusiness,
  getFuzzedCoordinates,
  checkVoiceLimit,
  canCustomerRate,
  canAddCategory,
  formatVerificationProgress,
} from './rules.ts';

test('calculateBuildingSize assigns correct height tiers', () => {
  assert.equal(calculateBuildingSize(0), 'small');
  assert.equal(calculateBuildingSize(4), 'small');
  assert.equal(calculateBuildingSize(5), 'medium');
  assert.equal(calculateBuildingSize(19), 'medium');
  assert.equal(calculateBuildingSize(20), 'tall');
  assert.equal(calculateBuildingSize(100), 'tall');
});

test('isVerifiedBusiness strictly enforces 5+ jobs, 4.0+ rating, and 0 open reports', () => {
  // Passing criteria
  assert.equal(isVerifiedBusiness(5, 4.0, 0), true);
  assert.equal(isVerifiedBusiness(25, 4.8, 0), true);

  // Failing because of insufficient jobs
  assert.equal(isVerifiedBusiness(4, 5.0, 0), false);

  // Failing because of low rating
  assert.equal(isVerifiedBusiness(10, 3.9, 0), false);

  // Failing because of open reports
  assert.equal(isVerifiedBusiness(15, 4.9, 1), false);
});

test('getFuzzedCoordinates preserves exact when revealExact is true, and jitters when false', () => {
  const origin = { lat: 6.6184, lng: 3.5106 };
  const exact = getFuzzedCoordinates(origin.lat, origin.lng, true);
  assert.deepEqual(exact, origin);

  const fuzzed = getFuzzedCoordinates(origin.lat, origin.lng, false, 7);
  assert.notEqual(fuzzed.lat, origin.lat);
  assert.notEqual(fuzzed.lng, origin.lng);
  // Verify jitter is approximately 300-500m (less than 0.005 degrees)
  assert.ok(Math.abs(fuzzed.lat - origin.lat) < 0.005);
  assert.ok(Math.abs(fuzzed.lng - origin.lng) < 0.005);
});

test('checkVoiceLimit enforces hourly cap of 3 taps', () => {
  assert.deepEqual(checkVoiceLimit(0, 3), { allowed: true, remaining: 3 });
  assert.deepEqual(checkVoiceLimit(2, 3), { allowed: true, remaining: 1 });
  assert.deepEqual(checkVoiceLimit(3, 3), { allowed: false, remaining: 0 });
  assert.deepEqual(checkVoiceLimit(5, 3), { allowed: false, remaining: 0 });
});

test('canCustomerRate only allows completed jobs/orders', () => {
  assert.equal(canCustomerRate(true), true);
  assert.equal(canCustomerRate(false), false);
});

test('canAddCategory enforces maximum of 2 categories per profile', () => {
  assert.equal(canAddCategory(['barber'], 'barber'), true);
  assert.equal(canAddCategory(['barber'], 'electrician'), true);
  assert.equal(canAddCategory(['barber', 'electrician'], 'barber'), true);
  assert.equal(canAddCategory(['barber', 'electrician'], 'tailor'), false);
});

test('formatVerificationProgress caps completed jobs display at 5/5', () => {
  assert.equal(formatVerificationProgress(0), '0/5');
  assert.equal(formatVerificationProgress(3), '3/5');
  assert.equal(formatVerificationProgress(5), '5/5');
  assert.equal(formatVerificationProgress(28), '5/5');
  assert.equal(formatVerificationProgress(100), '5/5');
});
