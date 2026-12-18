import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Thermometer,
  X,
} from 'lucide-react';
import { useAnnaSeva } from '../store/useAnnaSevaStore';
import { TRANSLATIONS } from '../i18n/translations';
import { verifyCustodyChain } from '../lib/custodyChain';
import type { UserRole } from '../types';

interface CustodyModalProps {
  batchId: string | null;
  jobId?: string | null;
  actorRole?: UserRole;
  onClose: () => void;
}

export const CustodyModal: React.FC<CustodyModalProps> = ({
  batchId,
  jobId,
  actorRole = 'admin',
  onClose,
}) => {
  const { state, cancelDeliveryWithReason } = useAnnaSeva();
  const t = TRANSLATIONS[state.language];
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const batchEvents = useMemo(() => {
    if (!batchId) return [];
    return (state.custodyEvents ?? []).filter((e) => e.batchId === batchId);
  }, [state.custodyEvents, batchId]);

  const verification = useMemo(() => verifyCustodyChain(batchEvents), [batchEvents]);

  const activeJob = useMemo(() => {
    if (!batchId) return undefined;
    return state.deliveries.find(
      (j) =>
        (jobId ? j.id === jobId : j.batchId === batchId) &&
        j.status !== 'Delivered' &&
        j.status !== 'Cancelled',
    );
  }, [state.deliveries, batchId, jobId]);

  if (!batchId) return null;

  const handleConfirmCancel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob) return;
    cancelDeliveryWithReason(
      activeJob.id,
      cancelReason.trim() || 'Issue reported during custody check',
      actorRole,
    );
    setCancelReason('');
    setShowCancelForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`${t.extras.custodyAudit} · ${batchId}`}
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-[#FBF9F5] border border-[#EAE6DD] rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-[#EAE6DD] px-5 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-[#6B7280]">{batchId}</div>
            <h3 className="font-display text-base md:text-lg font-bold text-[#2A2F38] truncate">
              {t.extras.custodyAudit}
            </h3>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${
                verification.valid
                  ? 'bg-[#EFF7F4] text-[#154334] border-[#C6E6DA]'
                  : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FCA5A5]'
              }`}
            >
              {verification.valid ? (
                <ShieldCheck className="w-3.5 h-3.5 text-[#139A78]" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5" />
              )}
              <span>
                {verification.valid ? t.extras.chainVerified : t.extras.chainBroken} (
                {verification.checked})
              </span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-md border border-[#EAE6DD] bg-white hover:bg-[#F3EFE6] flex items-center justify-center text-[#52525B] cursor-pointer"
              aria-label={t.extras.closeBtn}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Plain-English Explanation of SHA-256 Chain */}
          <div className="bg-[#FAF8F3] border border-[#EAE6DD] rounded-lg px-3.5 py-2.5 text-xs text-[#4C5D54] flex items-start gap-2.5 leading-relaxed">
            <Lock className="w-3.5 h-3.5 text-[#154334] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#154334]">What this audit log is:</strong> Every food
              handover stamps a tamper-proof SHA-256 digital seal calculated from the action,
              temperature, and the previous step&apos;s seal (starting from{' '}
              <code className="font-mono text-[#154334]">00000000</code>). If any historical record
              is altered, the chain fails verification.
            </span>
          </div>

          {batchEvents.length === 0 ? (
            <div className="bg-white border border-[#EAE6DD] rounded-lg p-6 text-center text-xs text-[#6B7280]">
              No custody handover records logged yet for {batchId}.
            </div>
          ) : (
            <ol className="space-y-2.5">
              {batchEvents.map((ev, idx) => {
                const isBroken =
                  !verification.valid && verification.brokenAtIndex === idx;
                return (
                  <li
                    key={ev.id}
                    className={`bg-white border rounded-lg p-3.5 space-y-1.5 ${
                      isBroken ? 'border-[#FCA5A5] bg-[#FEF2F2]/60' : 'border-[#EAE6DD]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            isBroken ? 'text-[#B91C1C]' : 'text-[#139A78]'
                          }`}
                        />
                        <span className="font-bold text-[#2A2F38]">
                          {idx + 1}. {ev.action}
                        </span>
                        <span className="text-[#6B7280]">
                          · {ev.actor} ({ev.role})
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                        {new Date(ev.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="text-xs text-[#52525B] pl-6">{ev.notes}</p>

                    <div className="pl-6 flex flex-wrap items-center gap-3 text-[11px] text-[#6B7280] font-mono">
                      {typeof ev.tempC === 'number' && (
                        <span className="inline-flex items-center gap-1 text-[#154334] font-semibold">
                          <Thermometer className="w-3 h-3" />
                          {ev.tempC}°C
                        </span>
                      )}
                      <span className="truncate max-w-full">
                        Prev seal {ev.prevHash.slice(0, 8)} → Step seal{' '}
                        <strong className="text-[#2A2F38]">{ev.digest.slice(0, 14)}…</strong>
                      </span>
                    </div>

                    {ev.photoDataUrl && (
                      <div className="pl-6 pt-1">
                        <img
                          src={ev.photoDataUrl}
                          alt={`Evidence ${ev.action}`}
                          referrerPolicy="no-referrer"
                          className="h-20 w-28 object-cover rounded-md border border-[#EAE6DD]"
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          {/* Optional Cancel / Issue Report Action */}
          {activeJob && (
            <div className="pt-2 border-t border-[#EAE6DD]">
              {!showCancelForm ? (
                <button
                  type="button"
                  onClick={() => setShowCancelForm(true)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-md border border-[#FCA5A5] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{t.extras.reportCancel}</span>
                </button>
              ) : (
                <form
                  onSubmit={handleConfirmCancel}
                  className="bg-white border border-[#FCA5A5] rounded-lg p-3.5 space-y-2.5"
                >
                  <label className="block text-xs font-semibold text-[#991B1B]">
                    {t.extras.cancelReasonLabel} ({activeJob.id})
                  </label>
                  <input
                    type="text"
                    required
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. Container seal opened, temperature above limit, kitchen delay"
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-md border border-[#D8D1C2] bg-white text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="min-h-[36px] px-3.5 py-1.5 rounded-md bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
                    >
                      {t.extras.confirmCancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancelForm(false)}
                      className="min-h-[36px] px-3 py-1.5 rounded-md border border-[#EAE6DD] text-xs font-medium text-[#52525B] cursor-pointer"
                    >
                      {t.common.clear}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
