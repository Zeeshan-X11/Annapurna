import assert from 'node:assert/strict';
import test from 'node:test';
import { computeSpoilage, getBatchScaleMode, getCoolingK } from './spoilageEngine';

test('getBatchScaleMode maps quantities cleanly across all 4 3D scale tiers', () => {
  assert.equal(getBatchScaleMode(1), 'sample');
  assert.equal(getBatchScaleMode(5), 'sample');
  assert.equal(getBatchScaleMode(6), 'kitchen');
  assert.equal(getBatchScaleMode(40), 'kitchen');
  assert.equal(getBatchScaleMode(59), 'kitchen');
  assert.equal(getBatchScaleMode(60), 'catering');
  assert.equal(getBatchScaleMode(120), 'catering');
  assert.equal(getBatchScaleMode(219), 'catering');
  assert.equal(getBatchScaleMode(220), 'mega');
  assert.equal(getBatchScaleMode(350), 'mega');
  assert.equal(getBatchScaleMode(600), 'mega');
});

test('getCoolingK slows cooling monotonically up to mega depot batch sizes', () => {
  const kSample = getCoolingK(true, 1, 'covered');
  const kKitchen = getCoolingK(true, 40, 'covered');
  const kCatering = getCoolingK(true, 120, 'covered');
  const kMega = getCoolingK(true, 350, 'covered');
  const kJumbo = getCoolingK(true, 600, 'covered');

  assert.ok(kSample > kKitchen);
  assert.ok(kKitchen > kCatering);
  assert.ok(kCatering > kMega);
  assert.ok(kMega > kJumbo);
});

test('computeSpoilage returns mega scaleMode and retains higher core heat for mega batches', () => {
  const catering = computeSpoilage({
    foodCategory: 'Rice & Sambar',
    startTempC: 84,
    roomTempC: 27,
    humidity: 60,
    covered: true,
    storageMethod: 'covered',
    servingsCount: 120,
    elapsedMinutes: 120,
  });
  const mega = computeSpoilage({
    foodCategory: 'Rice & Sambar',
    startTempC: 84,
    roomTempC: 27,
    humidity: 60,
    covered: true,
    storageMethod: 'covered',
    servingsCount: 350,
    elapsedMinutes: 120,
  });

  assert.equal(catering.scaleMode, 'catering');
  assert.equal(mega.scaleMode, 'mega');
  assert.ok(mega.tempC > catering.tempC);
});
