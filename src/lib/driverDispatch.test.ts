import test from 'node:test';
import assert from 'node:assert/strict';
import type { DeliveryJob } from '../types';
import { formatResponseCountdown, partitionDriverJobs } from './driverDispatch';

function makeJob(overrides: Partial<DeliveryJob> = {}): DeliveryJob {
  return {
    id: 'DEL-1',
    matchId: 'M-1',
    batchId: 'B-1',
    requestId: 'R-1',
    restaurantId: 'R-MTR',
    centreId: 'C-1',
    driverId: 'D-01',
    driverName: 'Priya K',
    driverPartnerType: 'NGO Volunteer',
    declinedDriverIds: [],
    restaurantName: 'MTR',
    centreName: 'Sneha Ashram',
    servings: 30,
    routeMode: 'direct',
    leg: 1,
    stops: [],
    status: 'Awaiting Driver',
    assignedAt: '2026-12-17T06:00:00Z',
    alertedAtMs: 900_000,
    responseDeadlineMs: 1_000_000,
    estimatedDistanceKm: 3.2,
    estimatedMinutes: 14,
    progress: 0,
    ...overrides,
  } as DeliveryJob;
}

test('partitionDriverJobs groups alerts, active routes, hub holds, and completed trips cleanly', () => {
  const jobs: DeliveryJob[] = [
    makeJob({ id: '1', driverId: 'D-01', status: 'Awaiting Driver' }),
    makeJob({ id: '2', driverId: 'D-02', status: 'Awaiting Driver' }),
    makeJob({ id: '3', driverId: 'D-01', status: 'Picked Up' }),
    makeJob({ id: '4', driverId: 'D-01', status: 'At Hub' }),
    makeJob({ id: '5', driverId: 'D-01', status: 'Delivered' }),
    makeJob({ id: '6', driverId: 'D-01', status: 'Cancelled' }),
  ];

  const all = partitionDriverJobs(jobs, '__ALL__');
  assert.equal(all.alerts.length, 2);
  assert.equal(all.active.length, 1);
  assert.equal(all.hubhold.length, 1);
  assert.equal(all.completed.length, 1);

  const d1 = partitionDriverJobs(jobs, 'D-01');
  assert.equal(d1.alerts.length, 1);
  assert.equal(d1.active.length, 1);
});

test('formatResponseCountdown clamps at 0:00 and pads seconds', () => {
  assert.equal(formatResponseCountdown(125_000, 0), '2:05');
  assert.equal(formatResponseCountdown(10_000, 25_000), '0:00');
});
