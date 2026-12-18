import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Camera,
  CheckCircle2,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  ImagePlus,
  Lock,
  Printer,
  QrCode,
  Receipt,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useAnnaSeva } from '../store/useAnnaSevaStore';
import { TRANSLATIONS } from '../i18n/translations';
import {
  buildRescueBill,
  decodeQrFromImageFile,
  decodeQrFromVideoElement,
  tamperBillQrToken,
  verifySignedBillQr,
} from '../lib/billQrEngine';
import { QrCodeBox } from './QrCodeBox';
import { StatusIndicator } from './StatusIndicator';

interface BillQrModalProps {
  batchId: string | null;
  jobId?: string | null;
  initialTab?: 'bill' | 'verify';
  onClose: () => void;
}

export const BillQrModal: React.FC<BillQrModalProps> = ({
  batchId,
  jobId,
  initialTab = 'bill',
  onClose,
}) => {
  const { state, referenceTimeMs, pushToast } = useAnnaSeva();
  const t = TRANSLATIONS[state.language];

  const isVerifyOnly = batchId === '__VERIFY__';
  const [activeTab, setActiveTab] = useState<'bill' | 'verify'>(
    isVerifyOnly ? 'verify' : initialTab,
  );
  const [verifyInput, setVerifyInput] = useState<string>('');
  const [verifyError, setVerifyError] = useState<string>('');
  const [copiedToken, setCopiedToken] = useState<boolean>(false);

  // Camera live scanner state for Verify tab
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraMsg, setCameraMsg] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!batchId) {
      stopCamera();
      return;
    }
    setActiveTab(batchId === '__VERIFY__' ? 'verify' : initialTab);
    setVerifyError('');
    setCameraMsg('');
    return () => stopCamera();
  }, [batchId, initialTab]);

  const targetBatch = useMemo(() => {
    if (!batchId || batchId === '__VERIFY__') return null;
    return state.batches.find((b) => b.id === batchId) ?? null;
  }, [state.batches, batchId]);

  const bill = useMemo(() => {
    if (!targetBatch) return null;
    const restaurant = state.restaurants.find((r) => r.id === targetBatch.restaurantId);
    const hub = state.hubs.find((h) => h.areaId === targetBatch.areaId) ?? state.hubs[0];
    const linkedJob =
      (jobId ? state.deliveries.find((j) => j.id === jobId) : undefined) ??
      state.deliveries.find(
        (j) => j.batchId === targetBatch.id && j.status !== 'Cancelled',
      );
    return buildRescueBill({
      batch: targetBatch,
      restaurant,
      hub,
      job: linkedJob,
      custodyEvents: state.custodyEvents ?? [],
      referenceTimeMs,
    });
  }, [targetBatch, state.restaurants, state.hubs, state.deliveries, state.custodyEvents, jobId, referenceTimeMs]);

  // Seed Verify input with current signed QR token when opened on a specific batch
  useEffect(() => {
    if (bill && !verifyInput) {
      setVerifyInput(bill.crypto.qrToken);
    }
  }, [bill, verifyInput]);

  const verification = useMemo(() => {
    if (!verifyInput.trim()) return null;
    return verifySignedBillQr(
      verifyInput,
      state.batches,
      state.custodyEvents ?? [],
      referenceTimeMs,
    );
  }, [verifyInput, state.batches, state.custodyEvents, referenceTimeMs]);

  if (!batchId) return null;

  const handleCopyToken = async () => {
    if (!bill) return;
    try {
      await navigator.clipboard.writeText(bill.crypto.qrToken);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      setCopiedToken(false);
    }
  };

  const handleDownloadQrPng = async () => {
    if (!bill) return;
    try {
      const dataUrl = await QRCode.toDataURL(bill.crypto.qrToken, {
        width: 520,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#09090B', light: '#FFFFFF' },
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${bill.billNo}-signed-qr.png`;
      a.click();
    } catch {
      pushToast({
        title: 'QR Export Error',
        message: 'Could not generate downloadable QR PNG.',
        tone: 'warning',
      });
    }
  };

  const handleDownloadSignedJson = () => {
    if (!bill) return;
    const blob = new Blob([JSON.stringify(bill, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bill.billNo}-proof.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTestTamper = () => {
    if (!bill) return;
    const forged = tamperBillQrToken(bill.crypto.qrToken);
    setVerifyInput(forged);
    setVerifyError('');
    setActiveTab('verify');
  };

  const handleLoadSampleToken = () => {
    if (bill) {
      setVerifyInput(bill.crypto.qrToken);
      setVerifyError('');
      return;
    }
    const firstBatch = state.batches[0];
    if (!firstBatch) return;
    const rest = state.restaurants.find((r) => r.id === firstBatch.restaurantId);
    const hub = state.hubs.find((h) => h.areaId === firstBatch.areaId) ?? state.hubs[0];
    const doc = buildRescueBill({
      batch: firstBatch,
      restaurant: rest,
      hub,
      custodyEvents: state.custodyEvents ?? [],
      referenceTimeMs,
    });
    setVerifyInput(doc.crypto.qrToken);
    setVerifyError('');
  };

  const handleUploadQrImage = async (file?: File) => {
    if (!file) return;
    setVerifyError('');
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setVerifyError('No QR code detected inside the uploaded image.');
        return;
      }
      setVerifyInput(decoded);
      pushToast({
        title: 'QR Image Decoded',
        message: `Scanned ${decoded.startsWith('AS1.') ? 'Signed AS1 Bill QR' : decoded}.`,
        tone: 'info',
      });
    } catch {
      setVerifyError('Could not read QR image file.');
    }
  };

  const startCameraScan = async () => {
    stopCamera();
    setCameraMsg('');
    setVerifyError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMsg('Camera unavailable in this browser — upload a QR PNG or paste a token.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      }, 60);

      scanTimerRef.current = window.setInterval(() => {
        if (!videoRef.current || !canvasRef.current) return;
        const decoded = decodeQrFromVideoElement(videoRef.current, canvasRef.current);
        if (decoded) {
          setVerifyInput(decoded);
          stopCamera();
          pushToast({
            title: 'Camera QR Scanned',
            message: 'Cryptographic signature verification complete.',
            tone: 'success',
          });
        }
      }, 280);
    } catch {
      setCameraMsg('Camera permission denied — use Upload QR PNG or paste token.');
      stopCamera();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={bill ? `Bill & Signed QR · ${bill.billNo}` : t.extras.verifyBillQrBtn}
    >
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#FBF9F5] border border-[#EAE6DD] rounded-2xl shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div className="no-print bg-white border-b border-[#EAE6DD] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-[#EFF7F4] border border-[#C6E6DA] text-[#154334] flex items-center justify-center shrink-0">
              <Receipt className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-[#6B7280] truncate">
                {bill ? `${bill.billNo} · HSN/SAC ${bill.hsnSacCode}` : 'RFC 2104 HMAC-SHA256 + Merkle Tree'}
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#2A2F38] truncate">
                {bill ? `${bill.issuer.name} — Food Rescue Bill & Signed QR` : t.extras.verifyBillQrBtn}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {bill && (
              <div className="inline-flex p-0.5 rounded-lg bg-[#F5F1E9] border border-[#EAE6DD]">
                <button
                  type="button"
                  onClick={() => setActiveTab('bill')}
                  className={`min-h-[32px] px-3 rounded-md text-xs font-semibold cursor-pointer ${
                    activeTab === 'bill'
                      ? 'bg-white text-[#154334] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#2A2F38]'
                  }`}
                >
                  Rescue Bill &amp; QR
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('verify')}
                  className={`min-h-[32px] px-3 rounded-md text-xs font-semibold cursor-pointer ${
                    activeTab === 'verify'
                      ? 'bg-white text-[#154334] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#2A2F38]'
                  }`}
                >
                  {t.extras.verifyBillQrBtn}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg border border-[#EAE6DD] bg-white hover:bg-[#FAF8F3] flex items-center justify-center text-[#52525B] cursor-pointer"
              aria-label={t.extras.closeBtn}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
          {activeTab === 'bill' && bill ? (
            <>
              {/* Action Toolbar */}
              <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-white border border-[#EAE6DD] rounded-xl p-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-[#154334] hover:bg-[#0E3125] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / PDF Bill</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadQrPng}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-[#D8D1C2] bg-[#FAF8F3] hover:bg-[#F3EFE6] text-[#17231D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#139A78]" />
                    <span>Download QR PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSignedJson}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-[#EAE6DD] bg-white hover:bg-[#FAF8F3] text-[#2A2F38] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5 text-[#154334]" />
                    <span>Signed JSON Proof</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyToken}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-[#EAE6DD] bg-white hover:bg-[#FAF8F3] text-[#2A2F38] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#4C5D54]" />
                    <span>{copiedToken ? 'Copied AS1 Token' : 'Copy QR Token'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleTestTamper}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <TriangleAlert className="w-3.5 h-3.5" />
                  <span>Simulate Tamper Test</span>
                </button>
              </div>

              {/* Printable GST-Exempt Surplus Transfer Bill & Cryptographic Voucher */}
              <div
                id="bill-print-sheet"
                className="bg-white border border-[#EAE6DD] rounded-xl p-4 sm:p-6 space-y-4"
              >
                {/* Voucher Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-dashed border-[#D8D1C2]">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#139A78]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Annapurna · Signed Surplus Rescue Voucher</span>
                    </div>
                    <h4 className="font-display text-lg sm:text-xl font-bold text-[#154334]">
                      {bill.issuer.name}
                    </h4>
                    <div className="text-xs text-[#52525B] space-y-0.5 font-mono tabular-nums">
                      <div>
                        GSTIN: <strong className="text-[#2A2F38]">{bill.issuer.gstin}</strong> · HSN/SAC:{' '}
                        <strong className="text-[#2A2F38]">{bill.hsnSacCode}</strong>
                      </div>
                      <div>
                        {bill.fssaiRef}
                        {bill.issuer.posBillRef ? ` · POS Ref: ${bill.issuer.posBillRef}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="text-left sm:text-right text-xs font-mono space-y-0.5 shrink-0 tabular-nums">
                    <div className="font-bold text-sm text-[#154334]">{bill.billNo}</div>
                    <div className="text-[#6B7280]">
                      Issued: {new Date(bill.issuedAt).toLocaleString()}
                    </div>
                    <div className="text-[#139A78] font-semibold">Batch {targetBatch?.id}</div>
                  </div>
                </div>

                {/* Party & Telemetry Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-lg bg-[#FAF8F3] border border-[#EAE6DD] p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Donor Kitchen
                    </div>
                    <div className="font-semibold text-[#2A2F38]">{bill.issuer.name}</div>
                    <div className="text-[#52525B]">{bill.issuer.neighbourhood}</div>
                    <div className="text-[11px] font-mono text-[#6B7280]">{bill.issuer.phone}</div>
                  </div>

                  <div className="rounded-lg bg-[#FAF8F3] border border-[#EAE6DD] p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Recipient &amp; Fleet
                    </div>
                    <div className="font-semibold text-[#2A2F38]">{bill.recipient.name}</div>
                    <div className="text-[#52525B]">{bill.logistics.routeMode}</div>
                    <div className="text-[11px] text-[#6B7280]">
                      {bill.logistics.driverName} ({bill.logistics.vehicleLabel})
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#FAF8F3] border border-[#EAE6DD] p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Cold-Chain Gate
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusIndicator status={bill.telemetry.status} compact />
                    </div>
                    <div className="font-mono text-[11px] text-[#2A2F38] tabular-nums">
                      {bill.telemetry.tempC}°C · Danger {bill.telemetry.dangerMinutes}m · Safe left{' '}
                      {bill.telemetry.safeTimeLeftMinutes}m
                    </div>
                  </div>
                </div>

                {/* Itemized Line Items + Signed QR Code */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-8 overflow-x-auto border border-[#EAE6DD] rounded-xl">
                    <table className="w-full text-xs text-left border-collapse tabular-nums">
                      <thead className="bg-[#FAF8F3] border-b border-[#EAE6DD] text-[11px] font-bold text-[#4C5D54]">
                        <tr>
                          <th className="py-2.5 px-3">Dish / Surplus Item</th>
                          <th className="py-2.5 px-2 text-right">Qty</th>
                          <th className="py-2.5 px-2 text-right">Rate (₹)</th>
                          <th className="py-2.5 px-3 text-right">Value (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAE6DD]">
                        {bill.lineItems.map((li, idx) => (
                          <tr key={`${li.dish}-${idx}`}>
                            <td className="py-2 px-3 font-medium text-[#2A2F38]">{li.dish}</td>
                            <td className="py-2 px-2 text-right font-mono">{li.qty}</td>
                            <td className="py-2 px-2 text-right font-mono">₹{li.rateInr}</td>
                            <td className="py-2 px-3 text-right font-mono font-semibold text-[#154334]">
                              ₹{li.amountInr.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-[#FAF8F3] border-t border-[#EAE6DD] font-mono">
                        <tr>
                          <td colSpan={3} className="py-2 px-3 text-right text-[11px] text-[#52525B]">
                            Total Servings ({bill.totalServings} meals) · Charitable Valuation
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-[#2A2F38]">
                            ₹{bill.taxableValueInr.toLocaleString('en-IN')}
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={3} className="py-1.5 px-3 text-right text-[11px] text-[#154334]">
                            {bill.gstStatus}
                          </td>
                          <td className="py-1.5 px-3 text-right font-semibold text-[#139A78]">
                            ₹0
                          </td>
                        </tr>
                        <tr className="border-t border-[#EAE6DD]">
                          <td colSpan={3} className="py-2.5 px-3 text-right font-bold text-[#154334]">
                            Net 80G / CSR Food Rescue Voucher Value
                          </td>
                          <td className="py-2.5 px-3 text-right text-sm font-bold text-[#154334]">
                            ₹{bill.fairRescueValueInr.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Signed Cryptographic QR Box */}
                  <div className="md:col-span-4 bg-[#FAF8F3] border border-[#EAE6DD] rounded-xl p-3.5 flex flex-col items-center text-center gap-2">
                    <QrCodeBox
                      value={bill.crypto.qrToken}
                      size={168}
                      errorCorrectionLevel="M"
                      label={bill.billNo}
                    />
                    <div className="text-[11px] font-semibold text-[#154334] inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#139A78]" />
                      <span>HMAC-SHA256 Signed QR</span>
                    </div>
                    <p className="text-[10px] font-mono text-[#6B7280] break-all line-clamp-2">
                      SIG {bill.crypto.hmacShort}… · MERKLE {bill.crypto.merkleRoot.slice(0, 12)}…
                    </p>
                  </div>
                </div>

                {/* Cryptographic Merkle Tree & Signature Audit Strip */}
                <div className="rounded-xl bg-[#EFF7F4] border border-[#C6E6DA] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#154334] inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#139A78]" />
                      <span>Cryptographic Proof &amp; Merkle Tree Verification</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#154334] font-semibold tabular-nums">
                      {bill.crypto.eventCount} Custody Hops · Chain {bill.crypto.chainValid ? 'VERIFIED' : 'BROKEN'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px] text-[#2A2F38]">
                    <div className="bg-white border border-[#EAE6DD] rounded-lg px-2.5 py-2 truncate">
                      <span className="text-[#6B7280]">Merkle Root: </span>
                      <strong>{bill.crypto.merkleRoot}</strong>
                    </div>
                    <div className="bg-white border border-[#EAE6DD] rounded-lg px-2.5 py-2 truncate">
                      <span className="text-[#6B7280]">RFC2104 HMAC: </span>
                      <strong>{bill.crypto.hmacFull}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* VERIFY SIGNED BILL QR TAB */
            <div className="space-y-4">
              <div className="bg-white border border-[#EAE6DD] rounded-xl p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-base font-bold text-[#2A2F38] inline-flex items-center gap-1.5">
                      <ScanLine className="w-4.5 h-4.5 text-[#139A78]" />
                      <span>Verify Signed Bill QR (Offline &amp; Tamper Check)</span>
                    </h4>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      Scan any downloaded QR PNG, use live camera, or paste an <span className="font-mono">AS1.</span> signed token.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadSampleToken}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-[#C6E6DA] bg-[#EFF7F4] hover:bg-[#DFF0EA] text-[#154334] text-xs font-semibold cursor-pointer"
                    >
                      Load Valid Signed QR
                    </button>
                    {bill && (
                      <button
                        type="button"
                        onClick={handleTestTamper}
                        className="min-h-[34px] px-3 py-1 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold cursor-pointer"
                      >
                        Load Tampered QR
                      </button>
                    )}
                  </div>
                </div>

                {/* Camera / Upload QR Image Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => (cameraActive ? stopCamera() : startCameraScan())}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#154334] hover:bg-[#0E3125] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{cameraActive ? 'Stop Camera' : t.extras.scanCameraQr}</span>
                  </button>

                  <label className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#D8D1C2] bg-[#FAF8F3] hover:bg-[#F3EFE6] text-[#17231D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-[#139A78]" />
                    <span>Upload Bill QR Image (PNG/JPG)</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleUploadQrImage(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {cameraActive && (
                  <div className="relative rounded-xl overflow-hidden border border-[#154334] bg-black">
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className="w-full h-48 object-cover"
                    />
                    <canvas ref={canvasRef} className="hidden" />
                    <button
                      type="button"
                      onClick={stopCamera}
                      aria-label="Stop QR scanner"
                      className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/70 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {cameraMsg && (
                  <p className="text-xs font-medium text-[#B45309]">{cameraMsg}</p>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#4C5D54] mb-1">
                    QR Token / Batch ID Payload
                  </label>
                  <textarea
                    rows={3}
                    value={verifyInput}
                    onChange={(e) => {
                      setVerifyInput(e.target.value);
                      setVerifyError('');
                    }}
                    placeholder="Paste AS1.<base64url>.<hmac16> or Batch ID (e.g. B-101)"
                    className="w-full p-3 rounded-xl border border-[#D8D1C2] bg-[#FAF8F3] font-mono text-xs text-[#2A2F38] break-all"
                  />
                </div>

                {verifyError && (
                  <div className="rounded-lg bg-[#FEF2F2] border border-[#FCA5A5] px-3 py-2 text-xs font-semibold text-[#B91C1C]">
                    {verifyError}
                  </div>
                )}
              </div>

              {/* 3-Layer Verification Result */}
              {verification && (
                <div
                  className={`rounded-xl border p-4 sm:p-5 space-y-4 ${
                    verification.overallTrusted
                      ? 'bg-[#EFF7F4] border-[#139A78]/40'
                      : 'bg-[#FEF2F2] border-[#FCA5A5]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {verification.overallTrusted ? (
                        <ShieldCheck className="w-5 h-5 text-[#139A78]" />
                      ) : (
                        <ShieldAlert className="w-5 h-5 text-[#B91C1C]" />
                      )}
                      <h5
                        className={`font-display text-base font-bold ${
                          verification.overallTrusted ? 'text-[#154334]' : 'text-[#991B1B]'
                        }`}
                      >
                        {verification.overallTrusted
                          ? 'AUTHENTIC · SAFE TO ACCEPT & DISTRIBUTE'
                          : 'VERIFICATION FAILED — DO NOT TRUST'}
                      </h5>
                    </div>
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-white border border-[#EAE6DD]">
                      {verification.format}
                    </span>
                  </div>

                  <p className="text-xs font-medium text-[#2A2F38]">
                    {verification.summaryReason}
                  </p>

                  {/* 3 Verification Sub-cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="bg-white border border-[#EAE6DD] rounded-lg p-3 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                        1. HMAC-SHA256 Check
                      </div>
                      <div
                        className={`font-bold inline-flex items-center gap-1 ${
                          verification.hmacValid ? 'text-[#139A78]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {verification.hmacValid ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Signature Authentic</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>Tampered / Invalid</span>
                          </>
                        )}
                      </div>
                      {verification.expectedHmacShort && (
                        <div className="font-mono text-[10px] text-[#6B7280] truncate">
                          Got {verification.rawHmacShort} · Exp {verification.expectedHmacShort}
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-[#EAE6DD] rounded-lg p-3 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                        2. Custody Merkle Tree
                      </div>
                      <div className="font-bold text-[#154334]">
                        {verification.merkleSync === 'matched'
                          ? 'Root Synchronized'
                          : verification.merkleSync === 'diverged'
                            ? 'Newer Hops Logged'
                            : 'Offline / Untracked'}
                      </div>
                      {verification.liveMerkleRoot && (
                        <div className="font-mono text-[10px] text-[#6B7280] truncate">
                          Root: {verification.liveMerkleRoot.slice(0, 16)}…
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-[#EAE6DD] rounded-lg p-3 space-y-1">
                      <div className="text-[10px] font-bold uppercase text-[#6B7280]">
                        3. Cold-Chain Window
                      </div>
                      <div
                        className={`font-bold ${
                          verification.expiryValid ? 'text-[#139A78]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {verification.expiryValid ? 'Cleared for Service' : 'Expired / Blocked'}
                      </div>
                      {verification.payload && (
                        <div className="font-mono text-[10px] text-[#6B7280] tabular-nums">
                          {verification.payload.tempC}°C · {verification.payload.safeMin}m safe
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Decoded Signed Bill Payload Details */}
                  {verification.payload && (
                    <div className="bg-white border border-[#EAE6DD] rounded-xl p-3.5 text-xs space-y-2 tabular-nums">
                      <div className="font-bold text-[#154334] inline-flex items-center gap-1.5">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#139A78]" />
                        <span>Decoded Signed Bill Metadata ({verification.payload.billNo})</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                        <div>
                          <span className="text-[#6B7280]">Batch: </span>
                          <strong>{verification.payload.batchId}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B7280]">Kitchen: </span>
                          <strong>{verification.payload.restName}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B7280]">Servings: </span>
                          <strong>{verification.payload.servings}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B7280]">Valuation: </span>
                          <strong>₹{verification.payload.inr.toLocaleString('en-IN')}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B7280]">GSTIN: </span>
                          <strong>{verification.payload.gstin}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B7280]">HSN: </span>
                          <strong>{verification.payload.hsn}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B7280]">Diet: </span>
                          <strong>{verification.payload.diet}</strong>
                        </div>
                        <div>
                          <span className="text-[#6B7280]">Custody Hops: </span>
                          <strong>{verification.payload.hops}</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
