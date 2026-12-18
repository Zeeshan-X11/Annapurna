import React, { useEffect } from 'react';
import { Box, X } from 'lucide-react';
import { useAnnaSeva } from '../store/useAnnaSevaStore';
import { TRANSLATIONS } from '../i18n/translations';
import { FoodTwinModule } from './FoodTwinModule';

interface FoodTwinModalProps {
  open: boolean;
  onClose: () => void;
}

export const FoodTwinModal: React.FC<FoodTwinModalProps> = ({ open, onClose }) => {
  const { state } = useAnnaSeva();
  const t = TRANSLATIONS[state.language];

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-start justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t.tabs.foodTwin}
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl bg-[#FBF9F5] border border-[#EAE6DD] rounded-2xl shadow-2xl my-2 sm:my-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-white border-b border-[#EAE6DD] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 sticky top-0 z-10">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#EFF7F4] text-[#139A78] flex items-center justify-center shrink-0">
              <Box className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-sm sm:text-base font-bold text-[#2A2F38] truncate">
                {t.tabs.foodTwin} · {state.selectedTwinBatchId}
              </h3>
              <p className="text-[11px] text-[#6B7280] truncate">{t.extras.qualityTwinSub}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[34px] px-3 py-1 rounded-lg border border-[#E5DFD2] bg-white hover:bg-[#FAF8F3] text-xs font-semibold text-[#17231D] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t.extras.closeBtn}</span>
          </button>
        </div>

        <div className="p-3 sm:p-5">
          <FoodTwinModule />
        </div>
      </div>
    </div>
  );
};
