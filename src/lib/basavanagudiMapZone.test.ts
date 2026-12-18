import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASAVANAGUDI_JAYANAGAR_BOUNDS,
  BASAVANAGUDI_JAYANAGAR_CENTER,
  SUBZONE_PRESETS,
  bearingDegrees,
  buildArcPath,
  isGoogleMapsQuotaError,
  isLocationInZoneBounds,
} from './basavanagudiMapZone';

test('Basavanagudi and Jayanagar seed coordinates stay within operational Google Maps bounds', () => {
  const keyLandmarks = [
    BASAVANAGUDI_JAYANAGAR_CENTER,
    SUBZONE_PRESETS.basavanagudi.center,
    SUBZONE_PRESETS.jayanagar.center,
    { lat: 12.9452, lng: 77.5718 }, // Vidya Bhavan Tiffins, Gandhi Bazaar
    { lat: 12.9415, lng: 77.5742 }, // Basavanagudi Cold-Chain Hub
    { lat: 12.9296, lng: 77.5841 }, // Jayanagar 4th Block
    { lat: 12.9188, lng: 77.5924 }, // Jayanagar 9th Block
    { lat: 12.9498, lng: 77.5756 }, // VV Puram
  ];

  for (const pt of keyLandmarks) {
    assert.equal(
      isLocationInZoneBounds(pt, BASAVANAGUDI_JAYANAGAR_BOUNDS),
      true,
      `Expected ${pt.lat},${pt.lng} to be inside Basavanagudi–Jayanagar bounds`,
    );
  }

  // Outside corridor (e.g. Indiranagar / Malleshwaram) should be excluded
  assert.equal(isLocationInZoneBounds({ lat: 12.9718, lng: 77.6412 }), false);
  assert.equal(isLocationInZoneBounds({ lat: 13.0056, lng: 77.5692 }), false);
});

test('buildArcPath generates continuous curved LatLngLiteral polyline points', () => {
  const path = buildArcPath(
    { lat: 12.9452, lng: 77.5718 },
    { lat: 12.9415, lng: 77.5742 },
    0.15,
    12,
  );
  assert.equal(path.length, 13);
  assert.deepEqual(path[0], { lat: 12.9452, lng: 77.5718 });
  assert.deepEqual(path[12], { lat: 12.9415, lng: 77.5742 });
});

test('bearingDegrees computes cardinal directions accurately', () => {
  const north = bearingDegrees({ lat: 12.93, lng: 77.57 }, { lat: 12.95, lng: 77.57 });
  const east = bearingDegrees({ lat: 12.93, lng: 77.57 }, { lat: 12.93, lng: 77.59 });
  assert.ok(Math.abs(north - 0) < 0.01);
  assert.ok(Math.abs(east - 90) < 0.01);
});

test('isGoogleMapsQuotaError identifies 429 and quota exhaustion without false positives', () => {
  assert.equal(isGoogleMapsQuotaError({ status: 429 }), true);
  assert.equal(isGoogleMapsQuotaError({ status: 'RESOURCE_EXHAUSTED' }), true);
  assert.equal(isGoogleMapsQuotaError(new Error('OverQuotaMapError: limit reached')), true);
  assert.equal(isGoogleMapsQuotaError(new Error('OVER_QUERY_LIMIT')), true);
  assert.equal(isGoogleMapsQuotaError(new Error('ZERO_RESULTS')), false);
  assert.equal(isGoogleMapsQuotaError(new Error('Network offline')), false);
});
