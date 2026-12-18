import jsQR from 'jsqr';
import type {
  CustodyEvent,
  DeliveryJob,
  FoodBatch,
  FoodCategory,
  Hub,
  Restaurant,
  SafetyStatus,
  SourceBillLineItem,
} from '../types';
import {
  GENESIS_CUSTODY_HASH,
  computeMerkleRoot,
  hmacSha256Hex,
  sha256Hex,
  verifyCustodyChain,
} from './custodyChain';
import { evaluateBatchSpoilage } from './spoilageEngine';

// Public demo verification HMAC key scoped for client/field offline voucher audit
const ANNA_SEVA_LEDGER_KEY = 'ANNASEVA_BLR_CRYPTO_VOUCHER_V1_2026';

const CATEGORY_VALUATION_INR: Record<FoodCategory, number> = {
  'South Indian Thali (Rice, Dal, Sabzi, Roti)': 85,
  'Rice & Sambar': 65,
  'Biryani / Pulav': 115,
  'Non-Veg Curry & Rice': 110,
  'Dry Sabzi & Chapati': 70,
  'Curd Rice & Sides': 55,
};

export interface SignedBillQrPayload {
  v: 1;
  billNo: string;
  batchId: string;
  jobId?: string;
  restId: string;
  restName: string;
  gstin: string;
  posRef?: string;
  hsn: string;
  servings: number;
  inr: number;
  diet: string;
  tempC: number;
  safeMin: number;
  status: SafetyStatus;
  merkle: string; // 16-char Merkle root prefix
  hops: number;
  issuedAt: string;
}

export interface RescueBillDocument {
  billNo: string;
  issuedAt: string;
  hsnSacCode: string;
  gstStatus: string;
  fssaiRef: string;
  issuer: {
    name: string;
    neighbourhood: string;
    gstin: string;
    contactName: string;
    phone: string;
    posBillRef?: string;
  };
  logistics: {
    jobId?: string;
    routeMode: string;
    driverName: string;
    vehicleLabel: string;
    hubName: string;
  };
  recipient: {
    name: string;
    kind: string;
  };
  lineItems: SourceBillLineItem[];
  totalServings: number;
  taxableValueInr: number;
  gstAmountInr: number;
  fairRescueValueInr: number;
  telemetry: {
    tempC: number;
    dangerMinutes: number;
    safeTimeLeftMinutes: number;
    status: SafetyStatus;
    cookedAt: string;
  };
  crypto: {
    merkleRoot: string;
    merkleLevels: string[][];
    chainValid: boolean;
    eventCount: number;
    canonicalPayloadJson: string;
    hmacFull: string;
    hmacShort: string;
    qrToken: string; // AS1.<base64url>.<hmac16>
  };
}

export interface BillQrVerificationResult {
  format: 'signed-bill-qr' | 'legacy-batch-id' | 'invalid';
  batchId: string | null;
  hmacValid: boolean;
  merkleSync: 'matched' | 'diverged' | 'untracked';
  expiryValid: boolean;
  overallTrusted: boolean;
  summaryReason: string;
  payload: SignedBillQrPayload | null;
  rawHmacShort?: string;
  expectedHmacShort?: string;
  liveBatch?: FoodBatch;
  liveChainValid?: boolean;
  liveMerkleRoot?: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): string {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function deriveVendorGstin(restaurantId: string, name: string): string {
  const suffix = sha256Hex(`${restaurantId}:${name}`).slice(0, 4).toUpperCase();
  const num = restaurantId.replace(/\D/g, '').padStart(2, '0').slice(-2);
  return `29AAACA${num}${suffix}1Z5`;
}

export function buildRescueBill(params: {
  batch: FoodBatch;
  restaurant?: Restaurant;
  hub?: Hub;
  job?: DeliveryJob;
  custodyEvents: CustodyEvent[];
  referenceTimeMs: number;
}): RescueBillDocument {
  const { batch, restaurant, hub, job, custodyEvents, referenceTimeMs } = params;

  const servings = Math.max(
    1,
    job?.servings ?? (batch.confirmedServings || batch.expectedServings || 1),
  );
  const unitRate = CATEGORY_VALUATION_INR[batch.foodCategory] ?? 80;

  let lineItems: SourceBillLineItem[] = [];
  if (batch.sourceBillMeta?.lineItems && batch.sourceBillMeta.lineItems.length > 0) {
    lineItems = batch.sourceBillMeta.lineItems.map((li) => ({
      dish: li.dish,
      qty: Math.max(1, Math.round(li.qty)),
      rateInr: Math.max(10, Math.round(li.rateInr)),
      amountInr: Math.max(10, Math.round(li.amountInr || li.qty * li.rateInr)),
    }));
  } else {
    const dishes = batch.dishes.length > 0 ? batch.dishes : [batch.dishSummary];
    const perDishQty = Math.max(1, Math.floor(servings / dishes.length));
    const perDishRate = Math.max(15, Math.round(unitRate / dishes.length));
    lineItems = dishes.map((dish, idx) => {
      const qty = idx === 0 ? servings - perDishQty * (dishes.length - 1) : perDishQty;
      const rate = idx === 0 ? Math.max(perDishRate, unitRate - perDishRate * (dishes.length - 1)) : perDishRate;
      const amount = Math.round(qty * (unitRate / dishes.length));
      return {
        dish,
        qty: Math.max(1, qty),
        rateInr: Math.max(10, rate),
        amountInr: Math.max(10, amount),
      };
    });
  }

  const computedTotalInr =
    batch.sourceBillMeta?.grandTotalInr && batch.sourceBillMeta.grandTotalInr > 0
      ? Math.round(batch.sourceBillMeta.grandTotalInr)
      : servings * unitRate;

  const spoilage = evaluateBatchSpoilage(batch, referenceTimeMs);
  const batchEvents = custodyEvents.filter((e) => e.batchId === batch.id);
  const chainCheck = verifyCustodyChain(batchEvents);
  const merkle = computeMerkleRoot(batchEvents.map((e) => e.digest));

  const gstin =
    batch.sourceBillMeta?.vendorGstin ||
    deriveVendorGstin(batch.restaurantId, batch.restaurantName);

  const dateTag = new Date(batch.createdAt || referenceTimeMs)
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, '');
  const billNo = `AS-${dateTag}-${batch.id.replace(/[^A-Z0-9]/gi, '')}`;
  const issuedAt = new Date(referenceTimeMs).toISOString();
  const fssaiRef = `FSSAI-BLR-SURAKSHIT-${batch.restaurantId.replace(/[^A-Z0-9]/gi, '')}`;

  const payload: SignedBillQrPayload = {
    v: 1,
    billNo,
    batchId: batch.id,
    jobId: job?.id,
    restId: batch.restaurantId,
    restName: batch.restaurantName.slice(0, 42),
    gstin,
    posRef: batch.sourceBillMeta?.billNumber,
    hsn: batch.sourceBillMeta?.hsnSacCode || '996331',
    servings,
    inr: computedTotalInr,
    diet: batch.diet,
    tempC: Number(spoilage.tempC.toFixed(1)),
    safeMin: spoilage.safeTimeLeftMinutes,
    status: spoilage.status,
    merkle: merkle.root.slice(0, 16),
    hops: batchEvents.length,
    issuedAt,
  };

  const canonicalPayloadJson = JSON.stringify(payload);
  const encodedPayload = toBase64Url(canonicalPayloadJson);
  const hmacFull = hmacSha256Hex(ANNA_SEVA_LEDGER_KEY, encodedPayload);
  const hmacShort = hmacFull.slice(0, 16);
  const qrToken = `AS1.${encodedPayload}.${hmacShort}`;

  return {
    billNo,
    issuedAt,
    hsnSacCode: payload.hsn,
    gstStatus: '0% GST · Charitable Surplus Transfer (Notif. 12/2017 CGST)',
    fssaiRef,
    issuer: {
      name: batch.restaurantName,
      neighbourhood: restaurant?.neighbourhood ?? batch.areaId,
      gstin,
      contactName: restaurant?.contactName ?? 'Kitchen Duty Manager',
      phone: restaurant?.phone ?? '+91 80 4120 0000',
      posBillRef: batch.sourceBillMeta?.billNumber,
    },
    logistics: {
      jobId: job?.id,
      routeMode: job?.routeMode === 'direct' ? 'Direct Priority' : 'Via Zone Hub Recheck',
      driverName: job?.driverName ?? 'Pending Dispatch',
      vehicleLabel: job?.driverPartnerType ?? 'Verified Rescue Fleet',
      hubName: hub?.name ?? 'Bengaluru Zone Hub',
    },
    recipient: {
      name: job?.centreName ?? `${hub?.name ?? 'Bengaluru Zone'} Community Pool`,
      kind: job ? 'Matched Community Centre / Ashram' : 'Verified Zone Pool Reserve',
    },
    lineItems,
    totalServings: servings,
    taxableValueInr: computedTotalInr,
    gstAmountInr: 0,
    fairRescueValueInr: computedTotalInr,
    telemetry: {
      tempC: spoilage.tempC,
      dangerMinutes: spoilage.dangerMinutes,
      safeTimeLeftMinutes: spoilage.safeTimeLeftMinutes,
      status: spoilage.status,
      cookedAt: batch.cookedAt,
    },
    crypto: {
      merkleRoot: merkle.root,
      merkleLevels: merkle.levels,
      chainValid: chainCheck.valid,
      eventCount: batchEvents.length,
      canonicalPayloadJson,
      hmacFull,
      hmacShort,
      qrToken,
    },
  };
}

export function verifySignedBillQr(
  rawScannedText: string,
  batches: FoodBatch[],
  custodyEvents: CustodyEvent[],
  referenceTimeMs: number,
): BillQrVerificationResult {
  const trimmed = rawScannedText.trim();
  if (!trimmed) {
    return {
      format: 'invalid',
      batchId: null,
      hmacValid: false,
      merkleSync: 'untracked',
      expiryValid: false,
      overallTrusted: false,
      summaryReason: 'Empty QR input.',
      payload: null,
    };
  }

  // Case 1: Signed AS1.<base64url>.<hmac16> Bill QR token
  if (trimmed.startsWith('AS1.')) {
    const parts = trimmed.split('.');
    if (parts.length !== 3 || !parts[1] || !parts[2]) {
      return {
        format: 'invalid',
        batchId: null,
        hmacValid: false,
        merkleSync: 'untracked',
        expiryValid: false,
        overallTrusted: false,
        summaryReason: 'Malformed AS1 signed Bill QR structure.',
        payload: null,
      };
    }

    const [, encodedPayload, providedSig] = parts;
    const expectedHmac = hmacSha256Hex(ANNA_SEVA_LEDGER_KEY, encodedPayload).slice(0, 16);
    const hmacValid = expectedHmac === providedSig.toLowerCase();

    let payload: SignedBillQrPayload | null = null;
    try {
      payload = JSON.parse(fromBase64Url(encodedPayload)) as SignedBillQrPayload;
    } catch {
      return {
        format: 'invalid',
        batchId: null,
        hmacValid: false,
        merkleSync: 'untracked',
        expiryValid: false,
        overallTrusted: false,
        summaryReason: 'Corrupted Base64URL payload inside QR token.',
        payload: null,
        rawHmacShort: providedSig,
        expectedHmacShort: expectedHmac,
      };
    }

    const batchId = payload.batchId;
    const liveBatch = batches.find((b) => b.id.toUpperCase() === String(batchId).toUpperCase());
    const batchEvents = custodyEvents.filter((e) => e.batchId === batchId);
    const liveChain = verifyCustodyChain(batchEvents);
    const liveMerkle = computeMerkleRoot(batchEvents.map((e) => e.digest)).root;

    const merkleSync: 'matched' | 'diverged' | 'untracked' =
      batchEvents.length === 0 && payload.merkle === GENESIS_CUSTODY_HASH.slice(0, 16)
        ? 'matched'
        : batchEvents.length === 0
          ? 'untracked'
          : liveMerkle.slice(0, 16) === payload.merkle
            ? 'matched'
            : 'diverged';

    const liveSpoilage = liveBatch ? evaluateBatchSpoilage(liveBatch, referenceTimeMs) : null;
    const expiryValid = liveBatch
      ? liveBatch.stage !== 'Expired' && liveSpoilage?.status !== 'DO_NOT_SERVE'
      : payload.status !== 'DO_NOT_SERVE' && payload.safeMin > 0;

    const overallTrusted = hmacValid && expiryValid && (!liveBatch || liveChain.valid);

    let summaryReason = 'Cryptographic HMAC-SHA256 signature valid & batch cleared.';
    if (!hmacValid) {
      summaryReason = 'HMAC-SHA256 signature mismatch — QR payload was altered or forged!';
    } else if (!expiryValid) {
      summaryReason = 'Signature authentic, but food batch has crossed safe time-temperature threshold.';
    } else if (merkleSync === 'diverged') {
      summaryReason = 'Signature authentic; additional custody hops logged since this bill was printed.';
    }

    return {
      format: 'signed-bill-qr',
      batchId,
      hmacValid,
      merkleSync,
      expiryValid,
      overallTrusted,
      summaryReason,
      payload,
      rawHmacShort: providedSig,
      expectedHmacShort: expectedHmac,
      liveBatch,
      liveChainValid: liveChain.valid,
      liveMerkleRoot: liveMerkle,
    };
  }

  // Case 2: Legacy short batch ID string (e.g. "B-101")
  const matchedBatch = batches.find(
    (b) => b.id.toUpperCase() === trimmed.toUpperCase(),
  );
  if (matchedBatch) {
    const spoilage = evaluateBatchSpoilage(matchedBatch, referenceTimeMs);
    const batchEvents = custodyEvents.filter((e) => e.batchId === matchedBatch.id);
    const chain = verifyCustodyChain(batchEvents);
    const merkleRoot = computeMerkleRoot(batchEvents.map((e) => e.digest)).root;
    const expiryValid = matchedBatch.stage !== 'Expired' && spoilage.status !== 'DO_NOT_SERVE';

    return {
      format: 'legacy-batch-id',
      batchId: matchedBatch.id,
      hmacValid: true,
      merkleSync: 'matched',
      expiryValid,
      overallTrusted: expiryValid && chain.valid,
      summaryReason: expiryValid
        ? `Short batch QR (${matchedBatch.id}) matched against live ledger.`
        : `Batch ${matchedBatch.id} is expired / DO NOT SERVE.`,
      payload: null,
      liveBatch: matchedBatch,
      liveChainValid: chain.valid,
      liveMerkleRoot: merkleRoot,
    };
  }

  return {
    format: 'invalid',
    batchId: null,
    hmacValid: false,
    merkleSync: 'untracked',
    expiryValid: false,
    overallTrusted: false,
    summaryReason: `Unrecognized QR content "${trimmed.slice(0, 48)}".`,
    payload: null,
  };
}

export function tamperBillQrToken(token: string): string {
  if (!token.startsWith('AS1.')) return token;
  const parts = token.split('.');
  if (parts.length !== 3) return token;
  try {
    const decoded = JSON.parse(fromBase64Url(parts[1])) as SignedBillQrPayload;
    const tampered: SignedBillQrPayload = {
      ...decoded,
      servings: decoded.servings + 75,
      inr: decoded.inr + 6000,
    };
    const mutatedB64 = toBase64Url(JSON.stringify(tampered));
    return `AS1.${mutatedB64}.${parts[2]}`;
  } catch {
    return token;
  }
}

export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    const w = bitmap.width;
    const h = bitmap.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(bitmap, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
      if (decoded?.data) return decoded.data.trim();
    }

    const ctor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => {
          detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;
    if (ctor) {
      const detector = new ctor({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      const val = codes.find((c) => c.rawValue)?.rawValue?.trim();
      if (val) return val;
    }
    return null;
  } finally {
    bitmap.close();
  }
}

export function decodeQrFromVideoElement(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): string | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }
  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const code = jsQR(imgData.data, canvas.width, canvas.height, {
    inversionAttempts: 'dontInvert',
  });
  return code?.data?.trim() || null;
}

/**
 * Generates a realistic Indian restaurant POS Thermal Bill PNG Data URL
 * so chefs or evaluators can test the Gemini POS Bill OCR scanner cleanly in 1 click.
 */
export function generateSamplePosBillDataUrl(restaurantName = 'MTR Jayanagar'): string {
  const canvas = document.createElement('canvas');
  canvas.width = 520;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(restaurantName.toUpperCase(), 32, 48);

  ctx.font = '14px monospace';
  ctx.fillText('GSTIN: 29AAACA019F4A1Z5', 32, 74);
  ctx.fillText('HSN/SAC: 996331 · BENGALURU - 560011', 32, 96);
  ctx.fillText('------------------------------------------', 32, 120);
  ctx.font = 'bold 16px monospace';
  ctx.fillText('SURPLUS CLOSING KOT / BILL #KOT-8842', 32, 146);
  ctx.font = '14px monospace';
  ctx.fillText(`DATE: ${new Date().toISOString().slice(0, 10)}   TIME: 21:15 IST`, 32, 170);
  ctx.fillText('------------------------------------------', 32, 194);
  ctx.font = 'bold 14px monospace';
  ctx.fillText('ITEM                     QTY   RATE    AMT', 32, 220);
  ctx.font = '14px monospace';
  ctx.fillText('Steamed Sona Rice (bulk)  40    35    1400', 32, 250);
  ctx.fillText('Vegetable Sambar & Dal    40    25    1000', 32, 278);
  ctx.fillText('Beans Palya & Chapati     40    25    1000', 32, 306);
  ctx.fillText('------------------------------------------', 32, 336);
  ctx.fillText('SUBTOTAL (40 SERVINGS):          INR  3400', 32, 366);
  ctx.fillText('CGST 2.5% + SGST 2.5%:           INR   170', 32, 394);
  ctx.font = 'bold 18px monospace';
  ctx.fillText('TOTAL VALUATION:                 INR  3570', 32, 430);
  ctx.font = '13px monospace';
  ctx.fillText('------------------------------------------', 32, 460);
  ctx.fillText('DIET: PURE VEG · COOKED AT 20:25 IST', 32, 488);
  ctx.fillText('SEALED STAINLESS GN TRAY · HOT HOLD 80C', 32, 514);
  ctx.fillText('FOR ANNAPURNA CHARITABLE TRANSFER', 32, 540);

  return canvas.toDataURL('image/png');
}
