import type { SafetyStatus } from '../types';

export type ThermalZone = 'hot' | 'chilled' | 'danger';

export interface HubInspectionInput {
  measuredTempC: number;
  startTempC: number;
  spoilageStatus: SafetyStatus;
  safeTimeLeftMinutes: number;
  dangerMinutes: number;
  routeEtaMinutes: number;
  visualOk: boolean;
  packagingOk: boolean;
  verifiedServings: number;
}

export interface HubInspectionEvaluation {
  thermalZone: ThermalZone;
  tempDelta: number;
  dropOffMarginMin: number;
  canApprove: boolean;
  blockReason: string | null;
}

export function classifyThermalZone(tempC: number): ThermalZone {
  if (tempC >= 60) return 'hot';
  if (tempC <= 5) return 'chilled';
  return 'danger';
}

export function evaluateHubInspection(
  input: HubInspectionInput,
): HubInspectionEvaluation {
  const thermalZone = classifyThermalZone(input.measuredTempC);
  const tempDelta = Number((input.measuredTempC - input.startTempC).toFixed(1));
  const dropOffMarginMin = input.safeTimeLeftMinutes - input.routeEtaMinutes;

  const canApprove =
    input.spoilageStatus !== 'DO_NOT_SERVE' &&
    input.visualOk &&
    input.packagingOk &&
    input.verifiedServings >= 1 &&
    dropOffMarginMin > 0 &&
    (thermalZone !== 'danger' || input.dangerMinutes < 180);

  let blockReason: string | null = null;
  if (input.spoilageStatus === 'DO_NOT_SERVE') {
    blockReason =
      'Spoilage threshold exceeded (>240m danger zone or high VOC gas) — reject batch.';
  } else if (!input.visualOk) {
    blockReason = 'Sensory check flagged concern — batch cannot be dispatched.';
  } else if (!input.packagingOk) {
    blockReason = 'Packaging seal damaged/tampered — reject for food safety.';
  } else if (dropOffMarginMin <= 0) {
    blockReason = `Remaining safe time (${input.safeTimeLeftMinutes}m) is shorter than Leg-2 ride (${input.routeEtaMinutes}m).`;
  } else if (thermalZone === 'danger' && input.dangerMinutes >= 180) {
    blockReason = 'Danger zone exposure near limit — reject batch.';
  }

  return {
    thermalZone,
    tempDelta,
    dropOffMarginMin,
    canApprove,
    blockReason,
  };
}
