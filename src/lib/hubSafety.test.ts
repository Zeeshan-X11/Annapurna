import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyThermalZone, evaluateHubInspection } from './hubSafety';

test('classifyThermalZone distinguishes hot, chilled, and danger temperatures', () => {
  assert.equal(classifyThermalZone(65), 'hot');
  assert.equal(classifyThermalZone(60), 'hot');
  assert.equal(classifyThermalZone(4), 'chilled');
  assert.equal(classifyThermalZone(5), 'chilled');
  assert.equal(classifyThermalZone(32), 'danger');
});

test('evaluateHubInspection approves hot intact batch with safe drop-off margin', () => {
  const res = evaluateHubInspection({
    measuredTempC: 66,
    startTempC: 80,
    spoilageStatus: 'SAFE',
    safeTimeLeftMinutes: 95,
    dangerMinutes: 30,
    routeEtaMinutes: 15,
    visualOk: true,
    packagingOk: true,
    verifiedServings: 30,
  });

  assert.equal(res.thermalZone, 'hot');
  assert.equal(res.tempDelta, -14);
  assert.equal(res.dropOffMarginMin, 80);
  assert.equal(res.canApprove, true);
  assert.equal(res.blockReason, null);
});

test('evaluateHubInspection blocks damaged packaging or spoiled batches', () => {
  const damaged = evaluateHubInspection({
    measuredTempC: 64,
    startTempC: 80,
    spoilageStatus: 'SAFE',
    safeTimeLeftMinutes: 90,
    dangerMinutes: 20,
    routeEtaMinutes: 14,
    visualOk: true,
    packagingOk: false,
    verifiedServings: 20,
  });
  assert.equal(damaged.canApprove, false);
  assert.match(damaged.blockReason ?? '', /seal/i);

  const expiredWindow = evaluateHubInspection({
    measuredTempC: 62,
    startTempC: 80,
    spoilageStatus: 'USE_NOW',
    safeTimeLeftMinutes: 10,
    dangerMinutes: 120,
    routeEtaMinutes: 15,
    visualOk: true,
    packagingOk: true,
    verifiedServings: 20,
  });
  assert.equal(expiredWindow.canApprove, false);
  assert.match(expiredWindow.blockReason ?? '', /shorter/i);
});
