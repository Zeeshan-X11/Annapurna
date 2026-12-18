import type {
  Centre,
  CentreRequest,
  FoodBatch,
  Hub,
  Restaurant,
} from '../types';
import {
  computeMatchScore,
  evaluateHardRules,
  isDietCompatible,
  type HardRuleCheckResult,
} from './matchingEngine';
import type { SpoilageMetrics } from './spoilageEngine';

export interface EnrichedPoolBatch {
  batch: FoodBatch;
  spoilage: SpoilageMetrics;
}

export interface AreaPoolSummary {
  confirmedServings: number;
  allocatedServings: number;
  freeServings: number;
  openDemandServings: number;
}

export interface AreaPoolDetailedBreakdown {
  vegFreeServings: number;
  nonVegFreeServings: number;
  vegDemandServings: number;
  flexibleDemandServings: number;
  criticalBatchesCount: number; // < 60m safe left
  useNowBatchesCount: number;
  safeBatchesCount: number;
  atHubBatchesCount: number;
  matchedQueuedServings: number;
  demandCoveragePct: number;
}

export interface AllocationPreviewResult {
  hardCheck: HardRuleCheckResult;
  scoreTotal: number | null;
  maxAssignableServings: number;
  routeLabel: string;
}

const POOL_READY_STAGES = new Set<FoodBatch['stage']>([
  'Confirmed',
  'Matched',
  'Picked up',
  'At hub',
]);

export function selectPoolReadyBatches(
  enrichedBatches: EnrichedPoolBatch[],
): EnrichedPoolBatch[] {
  return enrichedBatches
    .filter(
      ({ batch, spoilage }) =>
        POOL_READY_STAGES.has(batch.stage) && spoilage.status !== 'DO_NOT_SERVE',
    )
    .sort((a, b) => a.spoilage.safeTimeLeftMinutes - b.spoilage.safeTimeLeftMinutes);
}

export function summarizeAreaPool(
  poolBatches: EnrichedPoolBatch[],
  requests: CentreRequest[],
): AreaPoolSummary {
  const confirmedServings = poolBatches.reduce(
    (sum, { batch }) => sum + batch.confirmedServings,
    0,
  );
  const allocatedServings = poolBatches.reduce(
    (sum, { batch }) => sum + batch.allocatedServings,
    0,
  );
  const freeServings = Math.max(0, confirmedServings - allocatedServings);
  const openDemandServings = requests
    .filter((r) => r.status !== 'Delivered')
    .reduce((sum, r) => sum + Math.max(0, r.servingsNeeded - r.servingsAllocated), 0);

  return {
    confirmedServings,
    allocatedServings,
    freeServings,
    openDemandServings,
  };
}

export function summarizeAreaPoolBreakdown(
  poolBatches: EnrichedPoolBatch[],
  requests: CentreRequest[],
): AreaPoolDetailedBreakdown {
  let vegFreeServings = 0;
  let nonVegFreeServings = 0;
  let criticalBatchesCount = 0;
  let useNowBatchesCount = 0;
  let safeBatchesCount = 0;
  let atHubBatchesCount = 0;
  let matchedQueuedServings = 0;

  for (const { batch, spoilage } of poolBatches) {
    const free = Math.max(0, batch.confirmedServings - batch.allocatedServings);
    if (batch.diet === 'veg') {
      vegFreeServings += free;
    } else {
      nonVegFreeServings += free;
    }
    if (spoilage.safeTimeLeftMinutes <= 60) {
      criticalBatchesCount += 1;
    }
    if (spoilage.status === 'USE_NOW') {
      useNowBatchesCount += 1;
    } else if (spoilage.status === 'SAFE') {
      safeBatchesCount += 1;
    }
    if (batch.stage === 'At hub') {
      atHubBatchesCount += 1;
    }
    if (batch.stage === 'Matched') {
      matchedQueuedServings += batch.allocatedServings;
    }
  }

  const openReqs = requests.filter((r) => r.status !== 'Delivered');
  let vegDemandServings = 0;
  let flexibleDemandServings = 0;
  let totalDemand = 0;

  for (const req of openReqs) {
    const need = Math.max(0, req.servingsNeeded - req.servingsAllocated);
    if (need <= 0) continue;
    totalDemand += need;
    if (req.dietNeed === 'non-veg-ok') {
      flexibleDemandServings += need;
    } else {
      vegDemandServings += need;
    }
  }

  const totalFree = vegFreeServings + nonVegFreeServings;
  const demandCoveragePct =
    totalDemand === 0
      ? 100
      : Math.min(100, Math.round((totalFree / Math.max(1, totalDemand)) * 100));

  return {
    vegFreeServings,
    nonVegFreeServings,
    vegDemandServings,
    flexibleDemandServings,
    criticalBatchesCount,
    useNowBatchesCount,
    safeBatchesCount,
    atHubBatchesCount,
    matchedQueuedServings,
    demandCoveragePct,
  };
}

export function filterPoolBatches(
  poolBatches: EnrichedPoolBatch[],
  dietFilter: 'all' | 'veg' | 'non-veg' | 'urgent',
  query: string,
): EnrichedPoolBatch[] {
  const q = query.trim().toLowerCase();
  return poolBatches.filter(({ batch, spoilage }) => {
    if (dietFilter === 'veg' && batch.diet !== 'veg') return false;
    if (dietFilter === 'non-veg' && batch.diet === 'veg') return false;
    if (dietFilter === 'urgent' && spoilage.safeTimeLeftMinutes > 90 && spoilage.status !== 'USE_NOW') {
      return false;
    }
    if (!q) return true;
    return (
      batch.id.toLowerCase().includes(q) ||
      batch.restaurantName.toLowerCase().includes(q) ||
      batch.dishSummary.toLowerCase().includes(q) ||
      (batch.sourceEventName?.toLowerCase().includes(q) ?? false)
    );
  });
}

export function previewAllocationCompatibility(params: {
  batch: FoodBatch | undefined;
  request: CentreRequest | undefined;
  restaurant: Restaurant | undefined;
  centre: Centre | undefined;
  hub: Hub | undefined;
  referenceTimeMs: number;
}): AllocationPreviewResult | null {
  const { batch, request, restaurant, centre, hub, referenceTimeMs } = params;
  if (!batch || !request || !restaurant || !centre) return null;

  const hardCheck = evaluateHardRules(
    batch,
    request,
    restaurant,
    centre,
    hub,
    referenceTimeMs,
  );
  const avail = Math.max(0, batch.confirmedServings - batch.allocatedServings);
  const need = Math.max(0, request.servingsNeeded - request.servingsAllocated);
  const maxAssignableServings = Math.min(avail, need);

  if (!hardCheck.allowed || !isDietCompatible(batch.diet, request.dietNeed)) {
    return {
      hardCheck,
      scoreTotal: null,
      maxAssignableServings: 0,
      routeLabel: 'Blocked',
    };
  }

  const score = computeMatchScore(
    request,
    avail,
    need,
    hardCheck.currentSafeTimeLeft,
    hardCheck.estimatedDistanceKm,
  );

  return {
    hardCheck,
    scoreTotal: score.total,
    maxAssignableServings,
    routeLabel:
      batch.stage === 'At hub'
        ? 'From Zone Hub'
        : hardCheck.routeMode === 'direct'
          ? 'Direct Express'
          : 'Via Zone Hub',
  };
}
