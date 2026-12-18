import { useEffect, useState } from 'react';
import type { KitchenHistoryRow } from '../types';
import { runSurplusForecast, type ForecastInput, type ForecastResult } from './kitchenForecast';

// Invalidate the previous result immediately when inputs change; debounce rapid edits.
export function useKitchenForecast(history: KitchenHistoryRow[], input: ForecastInput | null): ForecastResult {
  const key = JSON.stringify({ history, input });
  const [completed, setCompleted] = useState<{ key: string; result: ForecastResult } | null>(null);
  useEffect(() => {
    const request = JSON.parse(key) as { history: KitchenHistoryRow[]; input: ForecastInput | null };
    if (!request.input) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await runSurplusForecast(request.history, request.input!, controller.signal);
        if (!controller.signal.aborted) setCompleted({ key, result });
      } catch (error) {
        if (!controller.signal.aborted) setCompleted({ key, result: {
          available: false, records: request.history.length,
          reason: error instanceof Error ? error.message : 'Forecast service unavailable.',
        } });
      }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key]);
  return completed?.key === key ? completed.result : {
    available: false, records: history.length, reason: 'Calculating surplus forecast…',
  };
}
