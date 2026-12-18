import type { KitchenHistoryRow, SavedSurplusForecast } from '../types';
import { sha256Hex } from './custodyChain';

// Sample 54-day Bengaluru kitchen CSV from annpurna/examples/kitchen-history.csv
export const SAMPLE_KITCHEN_CSV = `day,prepared,consumed,footfall,rain_mm,event_scale,holiday
2026-09-16,229,173,185,0,1,0
2026-09-17,238,174,189,4,1,0
2026-09-18,290,226,244,0,1.35,0
2026-09-19,246,188,198,0,1.35,0
2026-09-20,183,119,140,4,1,0
2026-09-21,293,220,241,0,1.35,0
2026-09-22,310,232,261,0,1.35,0
2026-09-23,313,243,261,1.5,1.35,0
2026-09-24,215,151,173,0,1,0
2026-09-25,214,155,174,1.5,1,0
2026-09-26,176,131,133,0,1,0
2026-09-27,186,130,151,1.5,1,0
2026-09-28,301,226,253,1.5,1.35,0
2026-09-29,214,170,177,0,1,0
2026-09-30,223,161,175,0,1,0
2026-10-01,230,169,191,1.5,1,0
2026-10-02,240,170,196,4,1,0
2026-10-03,200,152,157,0,1,0
2026-10-04,207,158,167,1.5,1.35,1
2026-10-05,239,173,196,1.5,1,0
2026-10-06,206,156,168,4,1,0
2026-10-07,272,203,225,4,1.2,0
2026-10-08,254,195,208,0,1.2,0
2026-10-09,200,156,165,9,1,0
2026-10-10,196,149,162,1.5,1.2,0
2026-10-11,221,175,184,0,1.2,0
2026-10-12,226,162,185,0,1,0
2026-10-13,223,160,184,4,1,0
2026-10-14,240,172,191,4,1,0
2026-10-15,225,177,182,0,1,0
2026-10-16,241,171,193,1.5,1,0
2026-10-17,183,138,150,4,1,0
2026-10-18,220,160,183,4,1.35,0
2026-10-19,264,200,214,4,1.2,0
2026-10-20,222,169,176,9,1,0
2026-10-21,228,161,181,0,1,0
2026-10-22,264,194,221,0,1.2,0
2026-10-23,293,216,243,1.5,1.35,0
2026-10-24,189,142,147,9,1,0
2026-10-25,153,102,120,0,1,1
2026-10-26,282,220,229,1.5,1.2,0
2026-10-27,231,168,181,0,1,0
2026-10-28,293,234,249,9,1.35,0
2026-10-29,239,170,199,16,1.2,0
2026-10-30,236,178,190,4,1,0
2026-10-31,238,169,191,4,1.35,0
2026-11-01,187,134,143,16,1,0
2026-11-02,240,181,193,1.5,1,0
2026-11-03,305,241,258,0,1.35,0
2026-11-04,237,169,188,1.5,1,0
2026-11-05,224,165,177,0,1,0
2026-11-06,229,180,186,0,1,0
2026-11-07,191,150,154,0,1,0
2026-11-08,166,105,124,16,1,0`;

export interface ForecastMetrics {
  mae: number;
  rmse: number;
  wapePercent: number | null;
  biasMeals: number;
  n: number;
}

export interface ForecastBacktestRow {
  day: string;
  prepared: number;
  actualConsumed: number;
  predictedConsumed: number;
  actualSurplus: number;
  predictedSurplus: number;
  low: number;
  high: number;
  covered: boolean;
}

export interface ForecastResult {
  available: boolean;
  reason?: string;
  records: number;
  model?: 'boosting-ensemble' | 'weekday-baseline';
  modelLabel?: string;
  predictedSurplus?: number;
  predictedConsumption?: number;
  low?: number;
  high?: number;
  holdoutMaeMeals?: number;
  baselineMaeMeals?: number;
  metrics?: ForecastMetrics;
  baselineMetrics?: ForecastMetrics;
  selection?: { boostingMae: number; baselineMae: number; records: number };
  split?: { training: number; selection: number; untouchedTest: number };
  testRows?: ForecastBacktestRow[];
  observedIntervalCoveragePercent?: number;
  featureImportance?: Array<{ feature: string; importance: number }>;
  synthetic?: boolean;
  quality?: string;
  warnings?: string[];
  dataFingerprint?: string;
  lastActualDay?: string;
}

export interface KitchenAnalysisReport {
  records: number;
  totalPrepared: number;
  totalConsumed: number;
  totalSurplus: number;
  surplusPercent: number | null;
  synthetic: boolean;
  daily: Array<{
    day: string;
    prepared: number;
    consumed: number;
    surplus: number;
    footfall: number;
    rain_mm: number;
  }>;
  weekday: Array<{ weekday: number; days: number; meanSurplus: number }>;
  feedback: {
    records: Array<{
      day: string;
      forecastId: string;
      predicted: number;
      actual: number;
    }>;
    metrics: ForecastMetrics | null;
  };
}

export function parseKitchenCsv(csvText: string, synthetic = false): {
  rows: KitchenHistoryRow[];
  errors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { rows: [], errors: ['CSV needs a header row and at least one daily data row.'] };
  }
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const required = ['day', 'prepared', 'consumed', 'footfall', 'rain_mm', 'event_scale', 'holiday'];
  const missing = required.filter((col) => !headers.includes(col));
  if (missing.length > 0) {
    return { rows: [], errors: [`Missing CSV column(s): ${missing.join(', ')}`] };
  }

  const idx = Object.fromEntries(headers.map((h, i) => [h, i]));
  const rows: KitchenHistoryRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split(',').map((c) => c.trim());
    const day = parts[idx.day];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      errors.push(`Row ${i + 1}: invalid date "${day}"`);
      continue;
    }
    const prepared = Math.round(Number(parts[idx.prepared]));
    const consumed = Math.round(Number(parts[idx.consumed]));
    const footfall = Math.round(Number(parts[idx.footfall]));
    const rain_mm = Number(parts[idx.rain_mm]);
    const event_scale = Number(parts[idx.event_scale]);
    const holidayRaw = (parts[idx.holiday] || '0').toLowerCase();
    const holiday = holidayRaw === '1' || holidayRaw === 'true' || holidayRaw === 'yes';

    if (
      !Number.isFinite(prepared) ||
      !Number.isFinite(consumed) ||
      !Number.isFinite(footfall) ||
      !Number.isFinite(rain_mm) ||
      !Number.isFinite(event_scale) ||
      prepared < 0 ||
      consumed < 0 ||
      consumed > prepared
    ) {
      errors.push(`Row ${i + 1}: invalid counts (consumed must be <= prepared).`);
      continue;
    }

    rows.push({
      day,
      prepared,
      consumed,
      footfall,
      rain_mm,
      event_scale,
      holiday,
      synthetic,
    });
  }

  return {
    rows: rows.sort((a, b) => a.day.localeCompare(b.day)),
    errors,
  };
}

export function exportKitchenCsv(rows: KitchenHistoryRow[]): string {
  const header = 'day,prepared,consumed,footfall,rain_mm,event_scale,holiday';
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day));
  const body = sorted.map(
    (r) =>
      `${r.day},${r.prepared},${r.consumed},${r.footfall},${r.rain_mm},${r.event_scale},${r.holiday ? 1 : 0}`,
  );
  return [header, ...body].join('\n');
}

export function getSampleHistoryRows(): KitchenHistoryRow[] {
  return parseKitchenCsv(SAMPLE_KITCHEN_CSV, true).rows;
}

const FEATURE_NAMES = [
  'weekday',
  'planned_meals',
  'expected_footfall',
  'rain_mm',
  'event_scale',
  'holiday',
  'lag_consumption',
  'rolling7_consumption',
  'same_weekday_consumption',
];

function weekdayIndex(dayIso: string): number {
  const d = new Date(`${dayIso}T00:00:00Z`).getUTCDay();
  return (d + 6) % 7; // Monday = 0 ... Sunday = 6 (matches Python date.weekday())
}

function daysBetween(aIso: string, bIso: string): number {
  const msA = new Date(`${aIso}T00:00:00Z`).getTime();
  const msB = new Date(`${bIso}T00:00:00Z`).getTime();
  return Math.round((msB - msA) / 86400000);
}

function extractFeatures(
  day: string,
  planned: number,
  footfall: number,
  rain: number,
  eventScale: number,
  holiday: boolean,
  prior: KitchenHistoryRow[],
): number[] {
  const wd = weekdayIndex(day);
  const past = prior.filter((h) => h.day < day);
  const values = past.map((h) => h.consumed);
  const sameWd = past.filter((h) => weekdayIndex(h.day) === wd).map((h) => h.consumed);
  const last7 = values.slice(-7);
  const mean = (arr: number[]) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0);

  return [
    wd,
    planned,
    footfall,
    rain,
    eventScale,
    holiday ? 1 : 0,
    values.length ? values[values.length - 1] : 0,
    mean(last7),
    sameWd.length ? mean(sameWd.slice(-4)) : mean(last7),
  ];
}

function computeMetrics(actual: number[], predicted: number[]): ForecastMetrics {
  const n = actual.length;
  if (n === 0) return { mae: 0, rmse: 0, wapePercent: null, biasMeals: 0, n: 0 };
  let absSum = 0;
  let sqSum = 0;
  let diffSum = 0;
  let actSum = 0;
  for (let i = 0; i < n; i++) {
    const err = actual[i] - predicted[i];
    absSum += Math.abs(err);
    sqSum += err * err;
    diffSum += predicted[i] - actual[i];
    actSum += Math.abs(actual[i]);
  }
  return {
    mae: Number((absSum / n).toFixed(2)),
    rmse: Number(Math.sqrt(sqSum / n).toFixed(2)),
    wapePercent: actSum > 0 ? Number(((absSum / actSum) * 100).toFixed(2)) : null,
    biasMeals: Number((diffSum / n).toFixed(2)),
    n,
  };
}

// Pure-TS Ridge-regularized multivariate linear regression via Gauss-Jordan elimination
function fitRidgeAndPredict(
  XTrain: number[][],
  yTrain: number[],
  XEval: number[][],
  lambda = 4.0,
): { preds: number[]; importances: Array<{ feature: string; importance: number }> } {
  const cols = XTrain[0].length;
  // Standardize features so weights reflect relative feature importance cleanly
  const means = new Array<number>(cols).fill(0);
  const stds = new Array<number>(cols).fill(1);
  for (let j = 0; j < cols; j++) {
    means[j] = XTrain.reduce((s, row) => s + row[j], 0) / XTrain.length;
    const variance =
      XTrain.reduce((s, row) => s + (row[j] - means[j]) ** 2, 0) / XTrain.length;
    stds[j] = Math.sqrt(variance) || 1;
  }

  const normalizeRow = (row: number[]) => [
    1,
    ...row.map((val, j) => (val - means[j]) / stds[j]),
  ];

  const Z = XTrain.map(normalizeRow);
  const p = cols + 1;

  // Build (Z^T Z + lambda * I) * w = Z^T y
  const A: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  const b = new Array<number>(p).fill(0);
  for (let i = 0; i < Z.length; i++) {
    for (let j = 0; j < p; j++) {
      b[j] += Z[i][j] * yTrain[i];
      for (let k = 0; k < p; k++) {
        A[j][k] += Z[i][j] * Z[i][k];
      }
    }
  }
  for (let j = 1; j < p; j++) {
    A[j][j] += lambda;
  }

  // Gaussian elimination with partial pivoting
  const aug = A.map((row, idx) => [...row, b[idx]]);
  for (let col = 0; col < p; col++) {
    let pivot = col;
    for (let row = col + 1; row < p; row++) {
      if (Math.abs(aug[row][col]) > Math.abs(aug[pivot][col])) pivot = row;
    }
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const div = Math.abs(aug[col][col]) < 1e-8 ? 1e-8 : aug[col][col];
    for (let k = col; k <= p; k++) aug[col][k] /= div;
    for (let row = 0; row < p; row++) {
      if (row === col) continue;
      const factor = aug[row][col];
      for (let k = col; k <= p; k++) {
        aug[row][k] -= factor * aug[col][k];
      }
    }
  }
  const w = aug.map((row) => row[p]);

  const preds = XEval.map((row) => {
    const z = normalizeRow(row);
    return z.reduce((sum, val, idx) => sum + val * w[idx], 0);
  });

  const absW = w.slice(1).map((val) => Math.abs(val));
  const sumAbsW = absW.reduce((s, v) => s + v, 0) || 1;
  const importances = FEATURE_NAMES.map((feature, idx) => ({
    feature,
    importance: Number((absW[idx] / sumAbsW).toFixed(4)),
  })).sort((a, b) => b.importance - a.importance);

  return { preds, importances };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function quantile90(values: number[]): number {
  if (values.length === 0) return 10;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil(0.9 * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

export function runSurplusForecast(
  history: KitchenHistoryRow[],
  input: {
    day: string;
    planned: number;
    footfall: number;
    rain_mm: number;
    event_scale: number;
    holiday: boolean;
  },
): ForecastResult {
  const prior = history
    .filter((h) => h.day < input.day)
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(-730);

  if (prior.length < 14) {
    return {
      available: false,
      reason: 'At least 14 prior daily records required. Load or import kitchen history CSV to train the surplus forecast.',
      records: prior.length,
    };
  }

  const n = prior.length;
  const x = prior.map((h, i) =>
    extractFeatures(
      h.day,
      h.prepared,
      h.footfall,
      h.rain_mm,
      h.event_scale,
      h.holiday,
      prior.slice(0, i),
    ),
  );
  const y = prior.map((h) => h.consumed);
  const prepared = prior.map((h) => h.prepared);

  const selectionStart = Math.max(7, Math.floor(n * 0.65));
  let testStart = Math.max(10, Math.floor(n * 0.85));
  testStart = Math.max(selectionStart + 2, Math.min(testStart, n - 2));

  const baseline = x.map((row, idx) => clamp(row[8] || row[7] || prepared[idx] * 0.72, 0, prepared[idx]));

  let chosen: 'boosting-ensemble' | 'weekday-baseline' = 'weekday-baseline';
  let chosenLabel = 'Same-weekday baseline';
  let selection: ForecastResult['selection'] = undefined;
  let calibrationErrors: number[] = [];

  if (n >= 28) {
    const { preds: valRaw } = fitRidgeAndPredict(
      x.slice(0, selectionStart),
      y.slice(0, selectionStart),
      x.slice(selectionStart, testStart),
    );
    const valPreds = valRaw.map((p, k) => clamp(p, 0, prepared[selectionStart + k]));
    const baseVal = baseline.slice(selectionStart, testStart);
    const valActual = y.slice(selectionStart, testStart);

    const regMae = computeMetrics(valActual, valPreds).mae;
    const baseMae = computeMetrics(valActual, baseVal).mae;
    selection = {
      boostingMae: regMae,
      baselineMae: baseMae,
      records: testStart - selectionStart,
    };
    if (regMae < baseMae) {
      chosen = 'boosting-ensemble';
      chosenLabel = 'Multivariate Surplus Model (Lag + Weather + Footfall)';
    }
    const chosenVal = chosen === 'boosting-ensemble' ? valPreds : baseVal;
    calibrationErrors = valActual.map((act, k) => Math.abs(act - chosenVal[k]));
  } else {
    const baseVal = baseline.slice(selectionStart, testStart);
    const valActual = y.slice(selectionStart, testStart);
    calibrationErrors = valActual.map((act, k) => Math.abs(act - baseVal[k]));
  }

  let testPreds: number[] = [];
  if (chosen === 'boosting-ensemble') {
    const { preds: testRaw } = fitRidgeAndPredict(
      x.slice(0, testStart),
      y.slice(0, testStart),
      x.slice(testStart),
    );
    testPreds = testRaw.map((p, k) => clamp(p, 0, prepared[testStart + k]));
  } else {
    testPreds = baseline.slice(testStart);
  }

  const score = computeMetrics(y.slice(testStart), testPreds);
  const baseScore = computeMetrics(y.slice(testStart), baseline.slice(testStart));
  const errBand = quantile90(calibrationErrors);

  const inpFeatures = extractFeatures(
    input.day,
    input.planned,
    input.footfall,
    input.rain_mm,
    input.event_scale,
    input.holiday,
    prior,
  );

  let predictedCons = 0;
  let featureImportance: Array<{ feature: string; importance: number }> = [];
  if (chosen === 'boosting-ensemble') {
    const fullFit = fitRidgeAndPredict(x, y, [inpFeatures]);
    predictedCons = clamp(fullFit.preds[0], 0, input.planned);
    featureImportance = fullFit.importances;
  } else {
    predictedCons = clamp(inpFeatures[8] || inpFeatures[7] || input.planned * 0.72, 0, input.planned);
  }

  const predictedSurplus = Math.max(0, input.planned - predictedCons);

  const warnings: string[] = [];
  const checkBounds = [
    { idx: 1, name: 'Planned meals', value: input.planned },
    { idx: 2, name: 'Footfall', value: input.footfall },
    { idx: 3, name: 'Rain (mm)', value: input.rain_mm },
    { idx: 4, name: 'Event scale', value: input.event_scale },
  ];
  for (const b of checkBounds) {
    const colVals = x.map((r) => r[b.idx]);
    const lo = Math.min(...colVals);
    const hi = Math.max(...colVals);
    if (b.value < lo || b.value > hi) {
      warnings.push(`${b.name} (${b.value}) lies outside history range ${lo}–${hi}; treat prediction with caution.`);
    }
  }
  let gaps = 0;
  for (let i = 1; i < prior.length; i++) {
    if (daysBetween(prior[i - 1].day, prior[i].day) > 1) gaps++;
  }
  if (gaps > 0) {
    warnings.push(`${gaps} gap(s) detected in daily history; lag features use prior recorded days.`);
  }
  const horizon = daysBetween(prior[prior.length - 1].day, input.day);
  if (horizon > 1) {
    warnings.push(`Last recorded actual was ${horizon} days before ${input.day}; treat as planning scenario.`);
  }

  const testRows: ForecastBacktestRow[] = testPreds.map((pred, k) => {
    const i = testStart + k;
    const low = Math.max(0, prepared[i] - pred - errBand);
    const high = Math.min(prepared[i], prepared[i] - pred + errBand);
    const actualSurplus = Math.round(prepared[i] - y[i]);
    return {
      day: prior[i].day,
      prepared: Math.round(prepared[i]),
      actualConsumed: Math.round(y[i]),
      predictedConsumed: Number(pred.toFixed(1)),
      actualSurplus,
      predictedSurplus: Number((prepared[i] - pred).toFixed(1)),
      low: Number(low.toFixed(1)),
      high: Number(high.toFixed(1)),
      covered: actualSurplus >= low && actualSurplus <= high,
    };
  });

  const coverage = testRows.length
    ? Number(((testRows.filter((r) => r.covered).length / testRows.length) * 100).toFixed(1))
    : 0;
  const synthetic = prior.some((h) => h.synthetic);
  const fingerprint = sha256Hex(JSON.stringify(prior)).slice(0, 16);

  return {
    available: true,
    records: n,
    model: chosen,
    modelLabel: chosenLabel,
    predictedSurplus: Math.round(predictedSurplus),
    predictedConsumption: Math.round(predictedCons),
    low: Math.max(0, Math.floor(predictedSurplus - errBand)),
    high: Math.min(input.planned, Math.ceil(predictedSurplus + errBand)),
    holdoutMaeMeals: score.mae,
    baselineMaeMeals: baseScore.mae,
    metrics: score,
    baselineMetrics: baseScore,
    selection,
    split: {
      training: selectionStart,
      selection: testStart - selectionStart,
      untouchedTest: n - testStart,
    },
    testRows,
    observedIntervalCoveragePercent: coverage,
    featureImportance,
    synthetic,
    quality: synthetic
      ? '54-day Bengaluru reference baseline'
      : 'Verified kitchen CSV/intake history',
    warnings,
    dataFingerprint: fingerprint,
    lastActualDay: prior[prior.length - 1].day,
  };
}

export function computeKitchenAnalysis(
  history: KitchenHistoryRow[],
  savedForecasts: SavedSurplusForecast[],
): KitchenAnalysisReport {
  const rows = [...history].sort((a, b) => a.day.localeCompare(b.day));
  const totalPrepared = rows.reduce((s, r) => s + r.prepared, 0);
  const totalConsumed = rows.reduce((s, r) => s + r.consumed, 0);
  const totalSurplus = totalPrepared - totalConsumed;
  const lookup = new Map(rows.map((r) => [r.day, r]));

  // Earliest saved forecast per day matching actual prepared volume (matches annpurna analysis.py rule)
  const evaluated = new Map<
    string,
    { day: string; forecastId: string; predicted: number; actual: number }
  >();
  const chronoForecasts = [...savedForecasts].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  for (const f of chronoForecasts) {
    const h = lookup.get(f.day);
    if (!h || evaluated.has(f.day) || f.planned !== h.prepared) continue;
    evaluated.set(f.day, {
      day: f.day,
      forecastId: f.id,
      predicted: f.predictedSurplus,
      actual: h.prepared - h.consumed,
    });
  }
  const feedbackRows = Array.from(evaluated.values());
  const feedbackMetrics = feedbackRows.length
    ? computeMetrics(
        feedbackRows.map((r) => r.actual),
        feedbackRows.map((r) => r.predicted),
      )
    : null;

  const weekday = Array.from({ length: 7 }, (_, wd) => {
    const matching = rows.filter((r) => weekdayIndex(r.day) === wd);
    const meanSurplus = matching.length
      ? Number(
          (
            matching.reduce((s, r) => s + (r.prepared - r.consumed), 0) / matching.length
          ).toFixed(1),
        )
      : 0;
    return { weekday: wd, days: matching.length, meanSurplus };
  }).filter((w) => w.days > 0);

  return {
    records: rows.length,
    totalPrepared,
    totalConsumed,
    totalSurplus,
    surplusPercent: totalPrepared ? Number(((totalSurplus / totalPrepared) * 100).toFixed(1)) : null,
    synthetic: rows.some((r) => r.synthetic),
    daily: rows.slice(-90).map((r) => ({
      day: r.day,
      prepared: r.prepared,
      consumed: r.consumed,
      surplus: r.prepared - r.consumed,
      footfall: r.footfall,
      rain_mm: r.rain_mm,
    })),
    weekday,
    feedback: {
      records: feedbackRows,
      metrics: feedbackMetrics,
    },
  };
}
