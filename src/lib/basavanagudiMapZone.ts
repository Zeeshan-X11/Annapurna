import type { LatLng } from '../types';

export const BASAVANAGUDI_JAYANAGAR_ID = 'basavanagudi-jayanagar';

export interface ZoneBoundsLiteral {
  north: number;
  south: number;
  west: number;
  east: number;
}

export type SubZoneKey = 'full' | 'basavanagudi' | 'jayanagar';

export interface SubZonePreset {
  key: SubZoneKey;
  label: string;
  center: LatLng;
  zoom: number;
}

export const BASAVANAGUDI_JAYANAGAR_CENTER: LatLng = {
  lat: 12.9368,
  lng: 77.5778,
};

/**
 * Geographic bounds enclosing Basavanagudi, Gandhi Bazaar, VV Puram,
 * Hanumanthanagar, NR Colony, South End Circle, and Jayanagar 1st–9th Blocks.
 */
export const BASAVANAGUDI_JAYANAGAR_BOUNDS: ZoneBoundsLiteral = {
  north: 12.9585,
  south: 12.9155,
  west: 77.5545,
  east: 77.6005,
};

export const SUBZONE_PRESETS: Record<SubZoneKey, SubZonePreset> = {
  full: {
    key: 'full',
    label: 'Basavanagudi – Jayanagar',
    center: BASAVANAGUDI_JAYANAGAR_CENTER,
    zoom: 14,
  },
  basavanagudi: {
    key: 'basavanagudi',
    label: 'Basavanagudi',
    center: { lat: 12.9435, lng: 77.5712 },
    zoom: 15,
  },
  jayanagar: {
    key: 'jayanagar',
    label: 'Jayanagar',
    center: { lat: 12.9288, lng: 77.5838 },
    zoom: 15,
  },
};

/**
 * Clean service-corridor boundary enclosing Basavanagudi and Jayanagar operational pins.
 */
export const BASAVANAGUDI_JAYANAGAR_CORRIDOR_RING: LatLng[] = [
  { lat: 12.9535, lng: 77.5612 },
  { lat: 12.9535, lng: 77.5895 },
  { lat: 12.9410, lng: 77.5948 },
  { lat: 12.9172, lng: 77.5948 },
  { lat: 12.9172, lng: 77.5612 },
  { lat: 12.9405, lng: 77.5598 },
  { lat: 12.9535, lng: 77.5612 },
];

export function isLocationInZoneBounds(
  loc: LatLng,
  bounds: ZoneBoundsLiteral = BASAVANAGUDI_JAYANAGAR_BOUNDS,
): boolean {
  return (
    loc.lat >= bounds.south &&
    loc.lat <= bounds.north &&
    loc.lng >= bounds.west &&
    loc.lng <= bounds.east
  );
}

/**
 * Generates a smooth quadratic Bezier path in Google Maps LatLngLiteral format
 * so overlapping hub pool flows remain visually distinct.
 */
export function buildArcPath(
  from: LatLng,
  to: LatLng,
  curveFactor = 0.14,
  steps = 20,
): LatLng[] {
  const midLat = (from.lat + to.lat) / 2;
  const midLng = (from.lng + to.lng) / 2;
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;
  const ctrlLat = midLat - dLng * curveFactor;
  const ctrlLng = midLng + dLat * curveFactor;

  const points: LatLng[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const lat = inv * inv * from.lat + 2 * inv * t * ctrlLat + t * t * to.lat;
    const lng = inv * inv * from.lng + 2 * inv * t * ctrlLng + t * t * to.lng;
    points.push({ lat, lng });
  }
  return points;
}

export function bearingDegrees(from: LatLng, to: LatLng): number {
  const dLng = to.lng - from.lng;
  const dLat = to.lat - from.lat;
  const rad = Math.atan2(dLng, dLat);
  return (rad * 180) / Math.PI;
}

/**
 * Detects Maps Platform quota exhaustion errors cleanly without false positives
 * on empty search results or generic transient failures.
 */
export function isGoogleMapsQuotaError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    if (record.status === 429 || record.code === 429) return true;
    const statusStr = String(record.status ?? record.code ?? '').toUpperCase();
    if (
      statusStr === 'RESOURCE_EXHAUSTED' ||
      statusStr === 'OVER_QUERY_LIMIT' ||
      statusStr === 'OVERQUOTAMAPERROR'
    ) {
      return true;
    }
  }
  const msg = String(
    typeof error === 'object' && error !== null && 'message' in error
      ? (error as { message: unknown }).message
      : error,
  );
  return (
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    /\b429\b/.test(msg)
  );
}
