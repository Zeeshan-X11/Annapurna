import React from 'react';
import { ShieldCheck, AlertTriangle, OctagonAlert } from 'lucide-react';
import type { SafetyStatus } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { useAnnaSeva } from '../store/useAnnaSevaStore';

interface StatusIndicatorProps {
  status: SafetyStatus;
  compact?: boolean;
}

/**
 * Always conveys status via text + icon + color (never hue alone).
 * Styled with clean typographic clarity and accessible contrast.
 */
export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  compact = false,
}) => {
  const { state } = useAnnaSeva();
  const t = TRANSLATIONS[state.language];

  if (status === 'SAFE') {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-[#146C38] whitespace-nowrap shrink-0">
        <ShieldCheck className={compact ? 'w-4 h-4 shrink-0' : 'w-4.5 h-4.5 shrink-0'} aria-hidden="true" />
        <span className={compact ? 'text-xs' : 'text-sm'}>{t.status.SAFE}</span>
      </span>
    );
  }

  if (status === 'USE_NOW') {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309] whitespace-nowrap shrink-0">
        <AlertTriangle className={compact ? 'w-4 h-4 shrink-0' : 'w-4.5 h-4.5 shrink-0'} aria-hidden="true" />
        <span className={compact ? 'text-xs' : 'text-sm'}>{t.status.USE_NOW}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 font-bold text-[#B91C1C] whitespace-nowrap shrink-0">
      <OctagonAlert className={compact ? 'w-4 h-4 shrink-0' : 'w-4.5 h-4.5 shrink-0'} aria-hidden="true" />
      <span className={compact ? 'text-xs' : 'text-sm'}>{t.status.DO_NOT_SERVE}</span>
    </span>
  );
};
