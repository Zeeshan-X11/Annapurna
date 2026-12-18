import type {
  FoodBatch,
  FoodCategory,
  LiveSensorReading,
  ReheatEvent,
  SafetyStatus,
  StorageMethod,
} from '../types';

export type BatchScaleMode = 'sample' | 'kitchen' | 'catering' | 'mega';

export interface SpoilageInput {
  foodCategory: FoodCategory;
  startTempC: number;
  roomTempC: number;
  humidity: number; // 0..100
  covered: boolean;
  storageMethod?: StorageMethod;
  servingsCount?: number; // thermal mass scaling (1 = sample plate, 40 = GN pan, 120 = catering fleet, 220+ = mega annadana depot)
  elapsedMinutes: number; // 0..720
  reheatEvents?: ReheatEvent[];
  sensorMode?: 'simulated' | 'live';
  liveSensor?: LiveSensorReading;
}

export interface SpoilageMetrics {
  tempC: number;
  humidity: number;
  dangerMinutes: number;
  gasIndex: number; // 0..100
  status: SafetyStatus;
  safeTimeLeftMinutes: number;
  steamIntensity: number; // 0..1
  spoilageVisualProgress: number; // 0..1
  mouldProgress: number; // 0..1 (only > 0 in late stages)
  statusReason: string;
  effectiveK: number;
  scaleMode: BatchScaleMode;
}

export interface TimeSeriesPoint {
  minute: number;
  tempC: number;
  gasIndex: number;
  dangerMinutes: number;
}

const FOOD_SENSITIVITY: Record<FoodCategory, number> = {
  'South Indian Thali (Rice, Dal, Sabzi, Roti)': 1.0,
  'Rice & Sambar': 1.08,
  'Biryani / Pulav': 1.12,
  'Non-Veg Curry & Rice': 1.25,
  'Dry Sabzi & Chapati': 0.85,
  'Curd Rice & Sides': 1.15,
};

export function getBatchScaleMode(servingsCount = 1): BatchScaleMode {
  const s = Math.max(1, Math.round(servingsCount));
  if (s <= 5) return 'sample';
  if (s < 60) return 'kitchen';
  if (s < 220) return 'catering';
  return 'mega';
}

/**
 * Cooling constant k per minute:
 * Base rate: uncovered = 0.020, covered = 0.012, insulated-hotbox = 0.0068
 * Scaled by thermal mass attenuation for bulk vessel quantities (servingsCount).
 */
export function getCoolingK(
  covered: boolean,
  servingsCount = 1,
  storageMethod?: StorageMethod,
): number {
  const effectiveMethod: StorageMethod =
    storageMethod ?? (covered ? 'covered' : 'uncovered');
  const baseK =
    effectiveMethod === 'uncovered'
      ? 0.02
      : effectiveMethod === 'insulated-hotbox'
        ? 0.0068
        : 0.012;

  const clampedServings = Math.max(1, Math.min(1000, servingsCount));
  const massFactor =
    clampedServings <= 1 ? 1.0 : 1 / (1 + 0.14 * Math.log2(clampedServings));

  return Number((baseK * massFactor).toFixed(5));
}

/**
 * Computes exact temperature T(t) = Troom + (Tstart - Troom) * e^(-k*t)
 * while supporting discrete reheat events (which jump T back up without resetting danger clock).
 */
export function temperatureAtMinute(
  minute: number,
  startTempC: number,
  roomTempC: number,
  covered: boolean,
  reheatEvents: ReheatEvent[] = [],
  servingsCount = 1,
  storageMethod?: StorageMethod,
): number {
  const k = getCoolingK(covered, servingsCount, storageMethod);
  const sortedReheats = [...reheatEvents]
    .filter((ev) => ev.atElapsedMinutes <= minute && ev.atElapsedMinutes > 0)
    .sort((a, b) => a.atElapsedMinutes - b.atElapsedMinutes);

  if (sortedReheats.length === 0) {
    return roomTempC + (startTempC - roomTempC) * Math.exp(-k * Math.max(0, minute));
  }

  const last = sortedReheats[sortedReheats.length - 1];
  const dt = Math.max(0, minute - last.atElapsedMinutes);
  return roomTempC + (last.reheatedToC - roomTempC) * Math.exp(-k * dt);
}

/**
 * Integrates danger clock (total minutes between 5°C and 60°C) and simulated VOC gas index (0..100).
 * Reheating NEVER resets danger minutes.
 */
export function computeSpoilage(input: SpoilageInput): SpoilageMetrics {
  const {
    foodCategory,
    startTempC,
    roomTempC,
    humidity,
    covered,
    storageMethod,
    servingsCount = 1,
    elapsedMinutes,
    reheatEvents = [],
    sensorMode = 'simulated',
    liveSensor,
  } = input;

  const effectiveCovered = storageMethod ? storageMethod !== 'uncovered' : covered;
  const effectiveK = getCoolingK(effectiveCovered, servingsCount, storageMethod);
  const scaleMode = getBatchScaleMode(servingsCount);

  const clampedElapsed = Math.max(0, Math.min(720, elapsedMinutes));
  const sensitivity = FOOD_SENSITIVITY[foodCategory] ?? 1.0;

  let dangerMinutes = 0;
  let gasAccum = 2; // clean baseline
  const step = 1; // 1-minute resolution for exact danger clock

  for (let m = 1; m <= Math.floor(clampedElapsed); m += step) {
    const t = temperatureAtMinute(
      m,
      startTempC,
      roomTempC,
      effectiveCovered,
      reheatEvents,
      servingsCount,
      storageMethod,
    );
    const inDanger = t >= 5 && t <= 60;
    if (inDanger) {
      dangerMinutes += step;
      // Gas rises with danger minutes, faster when warm (22-45°C peak) and humid (>50%)
      const warmthFactor =
        t >= 20 && t <= 48
          ? 1.0 + ((t - 20) / 28) * 0.65
          : t > 48
            ? 0.55
            : 0.4;
      const humidityFactor = 0.7 + Math.max(0, Math.min(100, humidity)) / 100;
      const acceleration = 1 + dangerMinutes / 260;
      gasAccum += 0.145 * sensitivity * warmthFactor * humidityFactor * acceleration;
    } else {
      // Minimal passive volatile release when very hot (>60°C)
      gasAccum += 0.012;
    }
  }

  // Handle fractional minute smoothly
  const frac = clampedElapsed - Math.floor(clampedElapsed);
  if (frac > 0) {
    const tFrac = temperatureAtMinute(
      clampedElapsed,
      startTempC,
      roomTempC,
      effectiveCovered,
      reheatEvents,
      servingsCount,
      storageMethod,
    );
    if (tFrac >= 5 && tFrac <= 60) {
      dangerMinutes += frac;
    }
  }

  const simulatedTemp = temperatureAtMinute(
    clampedElapsed,
    startTempC,
    roomTempC,
    effectiveCovered,
    reheatEvents,
    servingsCount,
    storageMethod,
  );
  const simulatedGas = Math.min(100, Math.max(0, Number(gasAccum.toFixed(1))));

  // If live device mode is active with a valid reading, merge live telemetry.
  // Live sensor temp/humidity/gas are displayed directly, and high gas can ONLY make status worse.
  const activeTemp =
    sensorMode === 'live' && liveSensor ? liveSensor.tempC : simulatedTemp;
  const activeHumidity =
    sensorMode === 'live' && liveSensor ? liveSensor.humidity : humidity;
  const activeGas =
    sensorMode === 'live' && liveSensor
      ? Math.max(0, Math.min(100, liveSensor.gasIndex))
      : simulatedGas;

  // Base status strictly from danger minutes:
  // SAFE: < 120 min | USE NOW: 120..240 min | DO NOT SERVE: > 240 min
  let status: SafetyStatus = 'SAFE';
  let statusReason = 'Under 120 minutes in danger zone (5°C–60°C).';

  if (dangerMinutes > 240) {
    status = 'DO_NOT_SERVE';
    statusReason = 'Exceeded 240 minutes in 5°C–60°C danger zone.';
  } else if (dangerMinutes >= 120) {
    status = 'USE_NOW';
    statusReason = 'Between 120 and 240 minutes in danger zone—serve promptly.';
  }

  // High gas index can make status WORSE, NEVER better
  if (activeGas >= 65) {
    status = 'DO_NOT_SERVE';
    statusReason =
      dangerMinutes > 240
        ? 'Danger clock > 240 min and critical VOC gas reading.'
        : `Elevated VOC gas index (${activeGas.toFixed(0)}/100) triggered DO NOT SERVE.`;
  } else if (activeGas >= 38 && status === 'SAFE') {
    status = 'USE_NOW';
    statusReason = `Rising VOC gas index (${activeGas.toFixed(0)}/100) escalated status to USE NOW.`;
  }

  // Calculate safe time left until crossing 240 danger minutes (or 0 if already DO_NOT_SERVE)
  let safeTimeLeftMinutes = 0;
  if (status !== 'DO_NOT_SERVE') {
    let simDanger = dangerMinutes;
    let simGas = activeGas;
    let extra = 0;
    while (extra < 720 && simDanger < 240 && simGas < 65) {
      extra += 1;
      const futureT = temperatureAtMinute(
        clampedElapsed + extra,
        startTempC,
        roomTempC,
        effectiveCovered,
        reheatEvents,
        servingsCount,
        storageMethod,
      );
      if (futureT >= 5 && futureT <= 60) {
        simDanger += 1;
        const wF = futureT >= 20 && futureT <= 48 ? 1.0 + ((futureT - 20) / 28) * 0.65 : 0.55;
        const hF = 0.7 + Math.max(0, Math.min(100, activeHumidity)) / 100;
        simGas += 0.145 * sensitivity * wF * hF * (1 + simDanger / 260);
      }
    }
    safeTimeLeftMinutes = extra;
  }

  const steamIntensity = Math.max(0, Math.min(1, (activeTemp - 42) / 38));
  const spoilageVisualProgress = Math.max(
    0,
    Math.min(1, Math.max(dangerMinutes / 320, activeGas / 95)),
  );
  // Mould appears ONLY in late stages (danger > 210 min or gas > 62)
  const mouldRaw = Math.max((dangerMinutes - 210) / 140, (activeGas - 62) / 35);
  const mouldProgress = Math.max(0, Math.min(1, mouldRaw));

  return {
    tempC: Number(activeTemp.toFixed(1)),
    humidity: Math.round(activeHumidity),
    dangerMinutes: Math.round(dangerMinutes),
    gasIndex: Number(activeGas.toFixed(1)),
    status,
    safeTimeLeftMinutes: Math.round(safeTimeLeftMinutes),
    steamIntensity,
    spoilageVisualProgress,
    mouldProgress,
    statusReason,
    effectiveK,
    scaleMode,
  };
}

/**
 * Generates 0–12h (every 15 min) curve points for Temperature and Gas Index charts.
 */
export function generateSpoilageSeries(
  input: Omit<SpoilageInput, 'elapsedMinutes'>,
): TimeSeriesPoint[] {
  const points: TimeSeriesPoint[] = [];
  for (let m = 0; m <= 720; m += 15) {
    const res = computeSpoilage({
      ...input,
      elapsedMinutes: m,
      sensorMode: 'simulated',
    });
    points.push({
      minute: m,
      tempC: res.tempC,
      gasIndex: res.gasIndex,
      dangerMinutes: res.dangerMinutes,
    });
  }
  return points;
}

/**
 * Helper to compute live metrics for a FoodBatch at the current simulated clock.
 */
export function evaluateBatchSpoilage(
  batch: FoodBatch,
  referenceTimeMs: number,
  extraMinutesAhead = 0,
): SpoilageMetrics {
  const cookedMs = new Date(batch.cookedAt).getTime();
  const elapsedMinutes = Math.max(
    0,
    (referenceTimeMs - cookedMs) / 60000 + extraMinutesAhead,
  );
  return computeSpoilage({
    foodCategory: batch.foodCategory,
    startTempC: batch.startTempC,
    roomTempC: batch.roomTempC,
    humidity: batch.humidity,
    covered: batch.covered,
    storageMethod: batch.storageMethod,
    servingsCount: batch.confirmedServings || batch.expectedServings || 1,
    elapsedMinutes,
    reheatEvents: batch.reheatEvents,
    sensorMode: extraMinutesAhead === 0 ? batch.sensorMode : 'simulated',
    liveSensor: extraMinutesAhead === 0 ? batch.liveSensor : undefined,
  });
}

export function parseLiveSensorJson(raw: string): {
  reading?: LiveSensorReading;
  error?: string;
} {
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (
      typeof obj.deviceId !== 'string' ||
      typeof obj.batchId !== 'string' ||
      typeof obj.tempC !== 'number' ||
      typeof obj.humidity !== 'number' ||
      typeof obj.gasIndex !== 'number'
    ) {
      return {
        error:
          'JSON must include deviceId (string), batchId (string), tempC (number), humidity (number), and gasIndex (number).',
      };
    }
    if (obj.tempC < -10 || obj.tempC > 130) {
      return { error: 'tempC must be between -10 and 130°C.' };
    }
    if (obj.humidity < 0 || obj.humidity > 100) {
      return { error: 'humidity must be between 0 and 100%.' };
    }
    if (obj.gasIndex < 0 || obj.gasIndex > 100) {
      return { error: 'gasIndex must be between 0 and 100.' };
    }
    return {
      reading: {
        deviceId: obj.deviceId,
        batchId: obj.batchId,
        tempC: obj.tempC,
        humidity: obj.humidity,
        gasIndex: obj.gasIndex,
        timestamp:
          typeof obj.timestamp === 'string' && obj.timestamp !== 'ISO-8601'
            ? obj.timestamp
            : new Date().toISOString(),
      },
    };
  } catch {
    return { error: 'Invalid JSON syntax. Please verify brackets and quotes.' };
  }
}
