import type { DeliveryJob } from '../types';

export type DriverRouteBucket = 'active' | 'hubhold' | 'completed';

export interface PartitionedDriverJobs {
  alerts: DeliveryJob[];
  active: DeliveryJob[];
  hubhold: DeliveryJob[];
  completed: DeliveryJob[];
}

export function partitionDriverJobs(
  deliveries: DeliveryJob[],
  selectedDriverId: string,
): PartitionedDriverJobs {
  const nonCancelled = deliveries.filter((job) => job.status !== 'Cancelled');
  const scoped =
    selectedDriverId === '__ALL__'
      ? nonCancelled
      : nonCancelled.filter((job) => job.driverId === selectedDriverId);

  return {
    alerts: scoped.filter((j) => j.status === 'Awaiting Driver'),
    active: scoped.filter(
      (j) =>
        j.status === 'Accepted' ||
        j.status === 'Picked Up' ||
        j.status === 'Out for Delivery',
    ),
    hubhold: scoped.filter((j) => j.status === 'At Hub'),
    completed: scoped.filter((j) => j.status === 'Delivered'),
  };
}

export function formatResponseCountdown(deadlineMs: number, nowMs: number): string {
  const remSec = Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
  const m = Math.floor(remSec / 60);
  const s = remSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
