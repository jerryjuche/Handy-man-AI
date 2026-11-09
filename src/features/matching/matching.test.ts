import test from 'node:test';
import assert from 'node:assert';
import { matchArtisans } from './matchingEngine';
import { SEEDED_BUSINESSES } from '../../data/seedData';

test('CONTRACT: "bitter leaf" returns only produce sellers and NEVER returns a barber or salon', () => {
  const result = matchArtisans('bitter leaf', SEEDED_BUSINESSES);
  
  assert.strictEqual(result.isNoMatch, false, 'Expected bitter leaf to find matches');
  assert.ok(result.results.length > 0, 'Expected at least 1 match');

  for (const biz of result.results) {
    const isProduceOrMarket =
      biz.categories.includes('produce') ||
      biz.categories.includes('market_stall') ||
      biz.buildingType === 'market_stall';
    assert.strictEqual(
      isProduceOrMarket,
      true,
      `Expected produce seller, but got: ${biz.brandName} (${biz.buildingType})`
    );

    assert.notStrictEqual(biz.buildingType, 'barbershop', 'Barbershop MUST NOT match bitter leaf');
    assert.notStrictEqual(biz.buildingType, 'salon', 'Salon MUST NOT match bitter leaf');
  }
});

test('CONTRACT: "plumber" or "leaking pipe" returns plumber/workshop and NEVER returns a salon', () => {
  const result = matchArtisans('I need a plumber to fix leaking pipe in my bathroom', SEEDED_BUSINESSES);
  
  assert.strictEqual(result.isNoMatch, false, 'Expected plumber query to find matches');
  assert.ok(result.results.length > 0, 'Expected at least 1 plumber match');

  for (const biz of result.results) {
    assert.notStrictEqual(biz.buildingType, 'salon', 'Salon MUST NOT match a plumber query');
    assert.notStrictEqual(biz.buildingType, 'barbershop', 'Barbershop MUST NOT match a plumber query');
    
    const isPlumberOrWorkshop =
      biz.categories.includes('plumber') ||
      biz.buildingType === 'workshop';
    assert.strictEqual(
      isPlumberOrWorkshop,
      true,
      `Expected plumber or workshop, but got ${biz.brandName}`
    );
  }
});

test('CONTRACT: "50 kVA gen repair" returns generator shop', () => {
  const result = matchArtisans('repair my 50 kVA gen', SEEDED_BUSINESSES);
  
  assert.strictEqual(result.isNoMatch, false, 'Expected generator query to find matches');
  assert.ok(result.results.length > 0, 'Expected at least 1 generator match');
  assert.strictEqual(result.results[0].buildingType, 'generator_shop');
});

test('CONTRACT: Unknown/gibberish query returns empty results with no-match, NEVER fallback to first business', () => {
  const result = matchArtisans('xyzrandom gibberish 9999000 qwerty', SEEDED_BUSINESSES);
  
  assert.strictEqual(result.isNoMatch, true, 'Expected isNoMatch to be true');
  assert.strictEqual(result.results.length, 0, 'Expected results to be empty');
  assert.strictEqual(result.suggestEmptyArea, true, 'Expected suggestEmptyArea to be true');
});

test('CONTRACT: "clean fade haircut" returns barbershop', () => {
  const result = matchArtisans('clean fade haircut', SEEDED_BUSINESSES);
  
  assert.strictEqual(result.isNoMatch, false, 'Expected haircut query to find matches');
  assert.ok(result.results.length > 0, 'Expected at least 1 barber match');
  assert.strictEqual(result.results[0].buildingType, 'barbershop');
});

test('CONTRACT: "plumber in Egbeda" detects Egbeda location and prioritizes Egbeda specialist', () => {
  const result = matchArtisans('I am in Egbeda and I need a plumber for leaking pipe', SEEDED_BUSINESSES);
  
  assert.strictEqual(result.isNoMatch, false, 'Expected Egbeda plumber query to find matches');
  assert.strictEqual(result.detectedLocation, 'Egbeda', 'Expected detected location to be Egbeda');
  assert.strictEqual(result.isExpandedArea, true, 'Expected isExpandedArea to be true for Egbeda');
  assert.ok(result.results.length > 0, 'Expected at least 1 match');
  assert.ok(result.results[0].publicAreaName.includes('Egbeda'), 'Expected first match to be in Egbeda');
});
