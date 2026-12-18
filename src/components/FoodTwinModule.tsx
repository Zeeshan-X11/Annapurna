import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Flame,
  AlertOctagon,
  Radio,
  Cpu,
  ArrowLeft,
  Camera,
  Thermometer,
  Square,
} from 'lucide-react';
import type { FoodCategory, LiveSensorReading, ReheatEvent, StorageMethod } from '../types';
import {
  computeSpoilage,
  generateSpoilageSeries,
  parseLiveSensorJson,
} from '../lib/spoilageEngine';
import { useAnnaSeva } from '../store/useAnnaSevaStore';
import {
  TRANSLATIONS,
  localizeDiet,
  localizeFoodCategory,
  localizeStage,
} from '../i18n/translations';
import { FoodTwin3D, type TwinCameraPreset } from './FoodTwin3D';
import { StatusIndicator } from './StatusIndicator';
import { QrCodeBox } from './QrCodeBox';

const FOOD_CATEGORIES: FoodCategory[] = [
  'South Indian Thali (Rice, Dal, Sabzi, Roti)',
  'Rice & Sambar',
  'Biryani / Pulav',
  'Non-Veg Curry & Rice',
  'Dry Sabzi & Chapati',
  'Curd Rice & Sides',
];

const DEFAULT_LIVE_JSON = JSON.stringify(
  {
    deviceId: 'AS-001',
    batchId: 'B-101',
    tempC: 54.2,
    humidity: 61,
    gasIndex: 22,
    timestamp: 'ISO-8601',
  },
  null,
  2,
);

function playAlarmBeep(audioCtxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(780, ctx.currentTime);
    osc.frequency.setValueAtTime(590, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
  } catch {
    // Audio playback blocked before interaction
  }
}

interface FoodTwinModuleProps {
  deskLabel?: string;
  onBackToDesk?: () => void;
}

export const FoodTwinModule: React.FC<FoodTwinModuleProps> = ({
  deskLabel,
  onBackToDesk,
}) => {
  const {
    state,
    referenceTimeMs,
    openBatchTwin,
    updateBatchSensorMode,
    updateBatchTwinParams,
    triggerRedAlarm,
  } = useAnnaSeva();
  const t = TRANSLATIONS[state.language];

  const availableBatches = useMemo(() => {
    if (state.activeRole === 'restaurant') {
      const restId =
        state.activeRestaurantId ??
        state.restaurants.find((r) => r.areaId === state.activeAreaId)?.id ??
        'R-01';
      return state.batches.filter((b) => b.restaurantId === restId);
    }
    if (state.activeRole === 'hub') {
      return state.batches.filter(
        (b) => b.areaId === state.activeAreaId || b.id === state.selectedTwinBatchId,
      );
    }
    return state.batches;
  }, [
    state.activeRole,
    state.activeRestaurantId,
    state.activeAreaId,
    state.selectedTwinBatchId,
    state.restaurants,
    state.batches,
  ]);

  const selectedBatch = useMemo(
    () =>
      availableBatches.find((b) => b.id === state.selectedTwinBatchId) ??
      availableBatches[0],
    [availableBatches, state.selectedTwinBatchId],
  );

  const [foodCategory, setFoodCategory] = useState<FoodCategory>(
    selectedBatch?.foodCategory ?? 'South Indian Thali (Rice, Dal, Sabzi, Roti)',
  );
  const [cookedTimeInput, setCookedTimeInput] = useState<string>('19:30');
  const [startTempC, setStartTempC] = useState<number>(selectedBatch?.startTempC ?? 80);
  const [roomTempC, setRoomTempC] = useState<number>(selectedBatch?.roomTempC ?? 27);
  const [humidity, setHumidity] = useState<number>(selectedBatch?.humidity ?? 61);
  const [storageMethod, setStorageMethod] = useState<StorageMethod>(
    selectedBatch?.storageMethod ?? 'covered',
  );
  const [servingsCount, setServingsCount] = useState<number>(
    selectedBatch?.confirmedServings || selectedBatch?.expectedServings || 40,
  );
  const covered = storageMethod !== 'uncovered';
  const [reheatEvents, setReheatEvents] = useState<ReheatEvent[]>([]);

  const [elapsedMinutes, setElapsedMinutes] = useState<number>(45);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 60 | 300>(60);
  const [muted, setMuted] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<TwinCameraPreset>('counter');
  const [thermalMode, setThermalMode] = useState<boolean>(false);
  const [readingAloud, setReadingAloud] = useState<boolean>(false);

  const [dataSource, setDataSource] = useState<'simulated' | 'live'>('simulated');
  const [liveJsonText, setLiveJsonText] = useState<string>(DEFAULT_LIVE_JSON);
  const [liveReading, setLiveReading] = useState<LiveSensorReading | undefined>(undefined);
  const [liveJsonError, setLiveJsonError] = useState<string>('');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const prevStatusRef = useRef<string>('SAFE');

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedBatch) return;
    setFoodCategory(selectedBatch.foodCategory);
    setStartTempC(selectedBatch.startTempC);
    setRoomTempC(selectedBatch.roomTempC);
    setHumidity(selectedBatch.humidity);
    setStorageMethod(
      selectedBatch.storageMethod ?? (selectedBatch.covered ? 'covered' : 'uncovered'),
    );
    setServingsCount(
      selectedBatch.confirmedServings || selectedBatch.expectedServings || 40,
    );
    setReheatEvents(selectedBatch.reheatEvents);
    setDataSource(selectedBatch.sensorMode);
    if (selectedBatch.liveSensor) {
      setLiveReading(selectedBatch.liveSensor);
      setLiveJsonText(JSON.stringify(selectedBatch.liveSensor, null, 2));
    } else {
      setLiveJsonText(
        JSON.stringify(
          {
            deviceId: 'AS-001',
            batchId: selectedBatch.id,
            tempC: 54.2,
            humidity: selectedBatch.humidity,
            gasIndex: 22,
            timestamp: 'ISO-8601',
          },
          null,
          2,
        ),
      );
    }
    const cookedDate = new Date(selectedBatch.cookedAt);
    const hh = String(cookedDate.getHours()).padStart(2, '0');
    const mm = String(cookedDate.getMinutes()).padStart(2, '0');
    setCookedTimeInput(`${hh}:${mm}`);
    const diffMin = Math.max(
      0,
      Math.min(720, Math.round((referenceTimeMs - cookedDate.getTime()) / 60000)),
    );
    setElapsedMinutes(diffMin);
    setIsPlaying(false);
  }, [selectedBatch?.id]);

  useEffect(() => {
    if (!isPlaying) return;
    const tickMs = 100;
    const id = window.setInterval(() => {
      setElapsedMinutes((prev) => {
        const deltaSimMin = (tickMs / 60000) * speedMultiplier;
        const next = prev + deltaSimMin;
        if (next >= 720) {
          setIsPlaying(false);
          return 720;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(id);
  }, [isPlaying, speedMultiplier]);

  const metrics = useMemo(
    () =>
      computeSpoilage({
        foodCategory,
        startTempC,
        roomTempC,
        humidity,
        covered,
        storageMethod,
        servingsCount,
        elapsedMinutes,
        reheatEvents,
        sensorMode: dataSource,
        liveSensor: liveReading,
      }),
    [
      foodCategory,
      startTempC,
      roomTempC,
      humidity,
      covered,
      storageMethod,
      servingsCount,
      elapsedMinutes,
      reheatEvents,
      dataSource,
      liveReading,
    ],
  );

  const series = useMemo(
    () =>
      generateSpoilageSeries({
        foodCategory,
        startTempC,
        roomTempC,
        humidity,
        covered,
        storageMethod,
        servingsCount,
        reheatEvents,
      }),
    [
      foodCategory,
      startTempC,
      roomTempC,
      humidity,
      covered,
      storageMethod,
      servingsCount,
      reheatEvents,
    ],
  );

  const coolingRatePerHr = useMemo(() => {
    const dt = 10;
    const mNext = computeSpoilage({
      foodCategory,
      startTempC,
      roomTempC,
      humidity,
      covered,
      storageMethod,
      servingsCount,
      elapsedMinutes: Math.min(720, elapsedMinutes + dt),
      reheatEvents,
      sensorMode: dataSource,
      liveSensor: liveReading,
    });
    return ((metrics.tempC - mNext.tempC) / dt) * 60;
  }, [
    foodCategory,
    startTempC,
    roomTempC,
    humidity,
    covered,
    storageMethod,
    servingsCount,
    elapsedMinutes,
    reheatEvents,
    dataSource,
    liveReading,
    metrics.tempC,
  ]);

  const milestones = useMemo(() => {
    const list: Array<{ label: string; minute: number; tempC: number }> = [];
    if (series.length > 0) {
      list.push({ label: '0h Cooked', minute: 0, tempC: series[0].tempC });
      const dangerEntry = series.find((p) => p.tempC <= 60 && p.tempC >= 5);
      if (dangerEntry) {
        list.push({ label: 'Enters <60°C', minute: dangerEntry.minute, tempC: dangerEntry.tempC });
      }
      const useNowPt = series.find((p) => p.dangerMinutes >= 120 || p.gasIndex >= 38);
      if (useNowPt) {
        list.push({ label: 'USE NOW (120m)', minute: useNowPt.minute, tempC: useNowPt.tempC });
      }
      const expirePt = series.find((p) => p.dangerMinutes > 240 || p.gasIndex >= 65);
      if (expirePt) {
        list.push({ label: 'Expired (240m)', minute: expirePt.minute, tempC: expirePt.tempC });
      }
    }
    return list;
  }, [series]);

  useEffect(() => {
    if (metrics.status === 'DO_NOT_SERVE' && prevStatusRef.current !== 'DO_NOT_SERVE') {
      triggerRedAlarm(selectedBatch?.id ?? 'TWIN-SIM', metrics.statusReason);
      if (!muted) {
        playAlarmBeep(audioCtxRef);
      }
    }
    prevStatusRef.current = metrics.status;
  }, [metrics.status, metrics.statusReason, muted, selectedBatch?.id, triggerRedAlarm]);

  useEffect(() => {
    if (metrics.status !== 'DO_NOT_SERVE' || muted) return;
    const interval = window.setInterval(() => {
      playAlarmBeep(audioCtxRef);
    }, 3500);
    return () => window.clearInterval(interval);
  }, [metrics.status, muted]);

  const formatHoursMins = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const simNarrative = useMemo(() => {
    const batchLabel = selectedBatch?.id ?? 'B-101';
    const lidLabel =
      storageMethod === 'insulated-hotbox'
        ? 'insulated hot-box'
        : storageMethod === 'covered'
          ? 'covered stainless GN pan'
          : 'uncovered tray';
    const rateStr = coolingRatePerHr > 0.2 ? `${coolingRatePerHr.toFixed(1)}°C/hr drop` : 'near ambient equilibrium';
    const statusStr =
      metrics.status === 'DO_NOT_SERVE'
        ? 'Safety breach: exceeded 240m danger-zone or VOC limit. Do not serve.'
        : metrics.status === 'USE_NOW'
          ? `Urgent window: ${metrics.safeTimeLeftMinutes}m safe margin left — dispatch immediately.`
          : `Holding safe: ${metrics.safeTimeLeftMinutes}m margin remaining before 240m expiry.`;
    return `Batch ${batchLabel} (${servingsCount} servings of ${foodCategory}, ${lidLabel}) at ${formatHoursMins(elapsedMinutes)}: probe reads ${metrics.tempC.toFixed(1)}°C (${rateStr}, cooling factor k=${metrics.effectiveK.toFixed(4)}). Danger zone clock stands at ${metrics.dangerMinutes}m of 240m max. Headspace VOC is ${metrics.gasIndex.toFixed(0)}/100 at ${metrics.humidity}% RH. ${statusStr}`;
  }, [selectedBatch?.id, servingsCount, foodCategory, storageMethod, elapsedMinutes, metrics, coolingRatePerHr]);

  const handleToggleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (readingAloud) {
      window.speechSynthesis.cancel();
      setReadingAloud(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(simNarrative);
    utt.lang = 'en-IN';
    utt.rate = 0.98;
    utt.onend = () => setReadingAloud(false);
    utt.onerror = () => setReadingAloud(false);
    setReadingAloud(true);
    window.speechSynthesis.speak(utt);
  };

  const handleApplyLiveJson = () => {
    const parsed = parseLiveSensorJson(liveJsonText);
    if (parsed.error || !parsed.reading) {
      setLiveJsonError(parsed.error ?? 'Invalid sensor reading JSON.');
      return;
    }
    setLiveJsonError('');
    setLiveReading(parsed.reading);
    setDataSource('live');
    if (selectedBatch) {
      updateBatchSensorMode(selectedBatch.id, 'live', parsed.reading);
    }
  };

  const handleApplyPreset = (preset: 'safe' | 'warn' | 'red') => {
    const bId = selectedBatch?.id ?? 'B-101';
    const sample =
      preset === 'safe'
        ? { deviceId: 'AS-001', batchId: bId, tempC: 58.4, humidity: 58, gasIndex: 16, timestamp: new Date().toISOString() }
        : preset === 'warn'
          ? { deviceId: 'AS-001', batchId: bId, tempC: 37.8, humidity: 71, gasIndex: 44, timestamp: new Date().toISOString() }
          : { deviceId: 'AS-001', batchId: bId, tempC: 31.2, humidity: 78, gasIndex: 74, timestamp: new Date().toISOString() };
    const text = JSON.stringify(sample, null, 2);
    setLiveJsonText(text);
    setLiveJsonError('');
    setLiveReading(sample);
    setDataSource('live');
    if (selectedBatch) {
      updateBatchSensorMode(selectedBatch.id, 'live', sample);
    }
  };

  const handleFoodCategoryChange = (cat: FoodCategory) => {
    setFoodCategory(cat);
    if (selectedBatch) {
      updateBatchTwinParams(selectedBatch.id, {
        foodCategory: cat,
        dishSummary: cat,
      });
    }
  };

  const handleServingsChange = (qty: number) => {
    const clamped = Math.max(1, Math.min(300, Math.round(qty)));
    setServingsCount(clamped);
    if (selectedBatch) {
      updateBatchTwinParams(selectedBatch.id, {
        confirmedServings: clamped,
        expectedServings: clamped,
      });
    }
  };

  const handleCookedTimeChange = (hhmm: string) => {
    setCookedTimeInput(hhmm);
    const parts = hhmm.split(':').map(Number);
    if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
      return;
    }
    const [hh, mm] = parts;
    const cookedDate = new Date(referenceTimeMs);
    cookedDate.setHours(hh, mm, 0, 0);
    if (cookedDate.getTime() > referenceTimeMs + 15 * 60000) {
      cookedDate.setTime(cookedDate.getTime() - 86400000);
    }
    const diffMin = Math.max(
      0,
      Math.min(720, Math.round((referenceTimeMs - cookedDate.getTime()) / 60000)),
    );
    setIsPlaying(false);
    setElapsedMinutes(diffMin);
    if (selectedBatch) {
      updateBatchTwinParams(selectedBatch.id, {
        cookedAt: cookedDate.toISOString(),
      });
    }
  };

  const handleStorageMethodChange = (method: StorageMethod) => {
    setStorageMethod(method);
    if (selectedBatch) {
      updateBatchTwinParams(selectedBatch.id, {
        storageMethod: method,
        covered: method !== 'uncovered',
      });
    }
  };

  const handleStartTempChange = (val: number) => {
    setStartTempC(val);
    if (selectedBatch) {
      updateBatchTwinParams(selectedBatch.id, { startTempC: val });
    }
  };

  const handleRoomTempChange = (val: number) => {
    setRoomTempC(val);
    if (selectedBatch) {
      updateBatchTwinParams(selectedBatch.id, { roomTempC: val });
    }
  };

  const handleHumidityChange = (val: number) => {
    setHumidity(val);
    if (selectedBatch) {
      updateBatchTwinParams(selectedBatch.id, { humidity: val });
    }
  };

  const handleReheat = () => {
    if (elapsedMinutes < 5) return;
    const nextEvents: ReheatEvent[] = [
      ...reheatEvents,
      { atElapsedMinutes: Math.round(elapsedMinutes), reheatedToC: 82 },
    ];
    setReheatEvents(nextEvents);
    if (selectedBatch) {
      updateBatchTwinParams(selectedBatch.id, { reheatEvents: nextEvents });
    }
  };

  const chartW = 460;
  const chartH = 150;
  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const tempPath = series
    .map((pt, i) => {
      const x = padL + (pt.minute / 720) * plotW;
      const y = padT + (1 - Math.max(0, Math.min(100, pt.tempC)) / 100) * plotH;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const gasPath = series
    .map((pt, i) => {
      const x = padL + (pt.minute / 720) * plotW;
      const y = padT + (1 - Math.max(0, Math.min(100, pt.gasIndex)) / 100) * plotH;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const cursorX = padL + (elapsedMinutes / 720) * plotW;
  const dangerTopY = padT + (1 - 60 / 100) * plotH;
  const dangerBotY = padT + (1 - 5 / 100) * plotH;

  return (
    <div className="space-y-5">
      {metrics.status === 'DO_NOT_SERVE' && (
        <div
          role="alert"
          className="rounded-xl bg-[#DC2626] text-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertOctagon className="w-6 h-6 shrink-0 mt-0.5 animate-alarm-flash" />
            <div>
              <p className="font-display font-bold text-base">
                {t.foodTwin.doNotServeTitle}
              </p>
              <p className="text-sm text-white/90">
                {metrics.statusReason} {t.foodTwin.doNotServeSuffix}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span>{muted ? t.foodTwin.alarmMuted : t.foodTwin.muteAlarm}</span>
          </button>
        </div>
      )}

      {/* Top Batch Picker & View Toolbar */}
      <div className="bg-white border border-[#EAE6DD] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {onBackToDesk && (
            <button
              type="button"
              onClick={onBackToDesk}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] hover:bg-[#EFF7F4] text-xs font-semibold text-[#154334] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#139A78]" />
              <span>{t.nav.backTo} {deskLabel ?? t.tabs.mobileDesk}</span>
            </button>
          )}
          <label className="text-xs font-semibold text-[#52525B]" htmlFor="twin-batch-select">
            {state.activeRole === 'restaurant' ? t.foodTwin.yourKitchenBatch : t.foodTwin.inspectBatch}
          </label>
          {availableBatches.length === 0 ? (
            <span className="text-xs font-medium text-[#6B7280] bg-[#FAF8F3] border border-[#EAE6DD] rounded-lg px-3 py-2">
              {t.foodTwin.noKitchenBatches}
            </span>
          ) : (
            <select
              id="twin-batch-select"
              value={selectedBatch?.id ?? ''}
              onChange={(e) => openBatchTwin(e.target.value)}
              className="min-h-[42px] px-3 py-2 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-sm font-medium text-[#2A2F38] focus:outline-none focus:ring-2 focus:ring-[#139A78]"
            >
              {availableBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id} · {b.restaurantName} ({b.confirmedServings || b.expectedServings} {t.common.servShort} · {localizeStage(b.stage, state.language)})
                </option>
              ))}
            </select>
          )}
          <StatusIndicator status={metrics.status} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-[#F3EFE6] p-1 rounded-lg border border-[#EAE6DD]">
            <Camera className="w-3.5 h-3.5 text-[#6B7280] ml-1.5 mr-0.5" />
            {(
              [
                { id: 'counter', label: 'Bench' },
                { id: 'closeup', label: 'Food' },
                { id: 'probe', label: 'Probe' },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraPreset(cam.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  cameraPreset === cam.id
                    ? 'bg-[#154334] text-white'
                    : 'text-[#52525B] hover:text-[#154334]'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setThermalMode((m) => !m)}
            className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              thermalMode
                ? 'bg-[#EA6C53] text-white border-[#EA6C53]'
                : 'bg-[#FAF8F3] text-[#154334] border-[#EAE6DD] hover:bg-[#EFF7F4]'
            }`}
          >
            <Thermometer className="w-3.5 h-3.5" />
            <span>{thermalMode ? 'Thermal Signature' : 'Studio Light'}</span>
          </button>
        </div>
      </div>

      {/* Primary Split: 3D Viewport + Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-4">
          <FoodTwin3D
            metrics={metrics}
            covered={covered}
            storageMethod={storageMethod}
            servingsCount={servingsCount}
            foodCategory={foodCategory}
            batchId={selectedBatch?.id ?? 'B-101'}
            deviceId={liveReading?.deviceId ?? 'AS-001'}
            elapsedMinutes={elapsedMinutes}
            isSimPlaying={isPlaying}
            simSpeed={speedMultiplier}
            cameraPreset={cameraPreset}
            thermalMode={thermalMode}
          />

          {/* Time Controls Bar */}
          <div className="bg-white border border-[#EAE6DD] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#154334] hover:bg-[#0E3125] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isPlaying ? t.foodTwin.pause : t.foodTwin.play}</span>
                </button>

                <div className="flex items-center gap-1 p-1 bg-[#F3EFE6] rounded-lg border border-[#EAE6DD]">
                  {([1, 60, 300] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setSpeedMultiplier(spd)}
                      className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold transition-colors tabular-nums cursor-pointer ${
                        speedMultiplier === spd
                          ? 'bg-white text-[#154334] border border-[#EAE6DD]'
                          : 'text-[#6B7280] hover:text-[#154334]'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setElapsedMinutes(0);
                    setReheatEvents([]);
                    if (selectedBatch) {
                      updateBatchTwinParams(selectedBatch.id, { reheatEvents: [] });
                    }
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] hover:bg-[#F3EFE6] text-xs font-semibold text-[#154334] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#139A78]" />
                  <span>{t.foodTwin.reset0h}</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] hover:bg-[#F3EFE6] text-xs font-medium text-[#52525B] inline-flex items-center gap-1.5 cursor-pointer"
                  aria-label="Toggle alarm sound"
                >
                  {muted ? <VolumeX className="w-4 h-4 text-[#EA6C53]" /> : <Volume2 className="w-4 h-4 text-[#139A78]" />}
                  <span>{muted ? t.foodTwin.muted : t.foodTwin.soundOn}</span>
                </button>
                <div className="text-right tabular-nums">
                  <div className="text-[11px] text-[#6B7280]">{t.foodTwin.elapsedCooked}</div>
                  <div className="font-mono text-base font-bold text-[#154334]">
                    {formatHoursMins(elapsedMinutes)} / 12h
                  </div>
                </div>
              </div>
            </div>

            {/* 0-12 Hour Slider */}
            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={720}
                step={1}
                value={Math.round(elapsedMinutes)}
                onChange={(e) => {
                  setIsPlaying(false);
                  setElapsedMinutes(Number(e.target.value));
                }}
                aria-label="Time elapsed in minutes (0 to 12 hours)"
                className="w-full accent-[#139A78] h-2 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-[#6B7280] tabular-nums">
                <span>0h</span>
                <span>2h</span>
                <span>4h</span>
                <span>6h</span>
                <span>8h</span>
                <span>10h</span>
                <span>12h</span>
              </div>
            </div>
          </div>

          {/* Read Simulation Panel */}
          <div className="bg-[#FAF8F3] border border-[#EAE6DD] rounded-xl p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#154334]">
                Read Simulation
              </h3>
              <button
                type="button"
                onClick={handleToggleReadAloud}
                className={`min-h-[32px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  readingAloud
                    ? 'bg-[#EA6C53] text-white border-[#EA6C53]'
                    : 'bg-[#EFF7F4] text-[#154334] border-[#C6E6DA] hover:bg-[#DCF1E9]'
                }`}
              >
                {readingAloud ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#139A78]" />}
                <span>{readingAloud ? 'Stop Reading' : 'Read Aloud'}</span>
              </button>
            </div>
            <p className="text-xs text-[#2A2F38] leading-relaxed">{simNarrative}</p>
            {milestones.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#EAE6DD]">
                {milestones.map((m) => (
                  <button
                    key={m.label}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setElapsedMinutes(m.minute);
                    }}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-mono cursor-pointer transition-colors tabular-nums ${
                      Math.abs(elapsedMinutes - m.minute) <= 4
                        ? 'bg-[#154334] text-white border-[#154334]'
                        : 'bg-white text-[#52525B] border-[#EAE6DD] hover:text-[#154334]'
                    }`}
                  >
                    {m.label} · {formatHoursMins(m.minute)} ({m.tempC.toFixed(0)}°C)
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 4 Live Readout Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#EFF7F4] border border-[#C6E6DA] rounded-xl p-3.5">
              <div className="text-xs text-[#4C5D54]">{t.common.safeTimeLeft}</div>
              <div
                className={`font-mono text-2xl font-bold mt-1 tabular-nums ${
                  metrics.status === 'DO_NOT_SERVE'
                    ? 'text-[#DC2626]'
                    : metrics.status === 'USE_NOW'
                      ? 'text-[#D97706]'
                      : 'text-[#139A78]'
                }`}
              >
                {metrics.safeTimeLeftMinutes > 0
                  ? formatHoursMins(metrics.safeTimeLeftMinutes)
                  : '0m'}
              </div>
              <div className="text-[11px] text-[#4C5D54] mt-0.5">{t.foodTwin.until240m}</div>
            </div>

            <div className="bg-white border border-[#EAE6DD] rounded-xl p-3.5">
              <div className="text-xs text-[#6B7280]">{t.common.temperature}</div>
              <div className="font-mono text-2xl font-bold mt-1 text-[#2A2F38] tabular-nums">
                {metrics.tempC.toFixed(1)}°C
              </div>
              <div className="text-[11px] text-[#6B7280] mt-0.5">
                {metrics.tempC >= 5 && metrics.tempC <= 60
                  ? t.foodTwin.insideDangerZone
                  : t.foodTwin.above60Hot}
              </div>
            </div>

            <div className="bg-white border border-[#EAE6DD] rounded-xl p-3.5">
              <div className="text-xs text-[#6B7280]">{t.common.dangerClock}</div>
              <div className="font-mono text-2xl font-bold mt-1 text-[#2A2F38] tabular-nums">
                {metrics.dangerMinutes}m
              </div>
              <div className="text-[11px] text-[#6B7280] mt-0.5">120m · 240m</div>
            </div>

            <div className="bg-white border border-[#EAE6DD] rounded-xl p-3.5">
              <div className="text-xs text-[#6B7280]">{t.common.gasIndex}</div>
              <div className="font-mono text-2xl font-bold mt-1 text-[#C86D0B] tabular-nums">
                {metrics.gasIndex.toFixed(0)}/100
              </div>
              <div className="text-[11px] text-[#6B7280] mt-0.5">
                RH {metrics.humidity}% · {dataSource === 'live' ? t.foodTwin.liveDevice : t.foodTwin.simulated}
              </div>
            </div>
          </div>

          {/* Monochrome Charts: Temperature & Gas Index over 0–12 hours */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E4E4E7] rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display text-sm font-semibold text-[#09090B]">
                  {t.foodTwin.coolingCurveTitle}
                </h3>
                <span className="font-mono text-xs text-[#71717A] tabular-nums">
                  k={metrics.effectiveK.toFixed(4)}
                </span>
              </div>
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto">
                <rect
                  x={padL}
                  y={dangerTopY}
                  width={plotW}
                  height={dangerBotY - dangerTopY}
                  fill="#F4F4F5"
                />
                <text x={padL + 6} y={dangerTopY + 13} fontSize="10" fill="#52525B" fontFamily="monospace">
                  5°C – 60°C Danger Zone
                </text>

                {[0, 25, 60, 80, 100].map((val) => {
                  const y = padT + (1 - val / 100) * plotH;
                  return (
                    <g key={val}>
                      <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#E4E4E7" strokeDasharray={val === 60 ? '4 3' : undefined} />
                      <text x={padL - 6} y={y + 3} fontSize="10" textAnchor="end" fill="#71717A" fontFamily="monospace">
                        {val}°
                      </text>
                    </g>
                  );
                })}

                <path d={tempPath} fill="none" stroke="#09090B" strokeWidth="2.5" />

                <line x1={cursorX} y1={padT} x2={cursorX} y2={padT + plotH} stroke="#09090B" strokeWidth="1.5" strokeDasharray="3 2" />
                <circle
                  cx={cursorX}
                  cy={padT + (1 - Math.max(0, Math.min(100, metrics.tempC)) / 100) * plotH}
                  r="4.5"
                  fill="#09090B"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />

                {[0, 3, 6, 9, 12].map((hr) => {
                  const x = padL + (hr / 12) * plotW;
                  return (
                    <text key={hr} x={x} y={chartH - 6} fontSize="10" textAnchor="middle" fill="#71717A" fontFamily="monospace">
                      {hr}h
                    </text>
                  );
                })}
              </svg>
            </div>

            <div className="bg-white border border-[#E4E4E7] rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display text-sm font-semibold text-[#09090B]">
                  {t.foodTwin.gasCurveTitle}
                </h3>
                <span className="font-mono text-xs text-[#71717A] tabular-nums">
                  {t.foodTwin.alertThreshold}
                </span>
              </div>
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto">
                <rect
                  x={padL}
                  y={padT}
                  width={plotW}
                  height={(1 - 65 / 100) * plotH}
                  fill="#F4F4F5"
                  opacity="0.85"
                />
                {[0, 38, 65, 100].map((val) => {
                  const y = padT + (1 - val / 100) * plotH;
                  return (
                    <g key={val}>
                      <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="#E4E4E7" strokeDasharray={val === 65 ? '4 3' : undefined} />
                      <text x={padL - 6} y={y + 3} fontSize="10" textAnchor="end" fill="#71717A" fontFamily="monospace">
                        {val}
                      </text>
                    </g>
                  );
                })}

                <path d={gasPath} fill="none" stroke="#09090B" strokeWidth="2.5" />

                <line x1={cursorX} y1={padT} x2={cursorX} y2={padT + plotH} stroke="#71717A" strokeWidth="1.5" strokeDasharray="3 2" />
                <circle
                  cx={cursorX}
                  cy={padT + (1 - Math.max(0, Math.min(100, metrics.gasIndex)) / 100) * plotH}
                  r="4.5"
                  fill="#09090B"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />

                {[0, 3, 6, 9, 12].map((hr) => {
                  const x = padL + (hr / 12) * plotW;
                  return (
                    <text key={hr} x={x} y={chartH - 6} fontSize="10" textAnchor="middle" fill="#71717A" fontFamily="monospace">
                      {hr}h
                    </text>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>

        {/* Right 5 cols: Inputs, Reheat Proof, Data Source Toggle, QR */}
        <div className="xl:col-span-5 space-y-4">
          <div className="editorial-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#154334]">
                {t.foodTwin.sensorSourceTitle}
              </h3>
              <div className="flex items-center gap-1 p-1 bg-[#F3EFE6] rounded-lg border border-[#EAE6DD]">
                <button
                  type="button"
                  onClick={() => {
                    setDataSource('simulated');
                    if (selectedBatch) updateBatchSensorMode(selectedBatch.id, 'simulated');
                  }}
                  className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    dataSource === 'simulated'
                      ? 'bg-[#154334] text-white'
                      : 'text-[#4C5D54] hover:text-[#154334]'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>{t.foodTwin.simulated}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDataSource('live')}
                  className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    dataSource === 'live'
                      ? 'bg-[#139A78] text-white'
                      : 'text-[#4C5D54] hover:text-[#154334]'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>{t.foodTwin.liveDevice}</span>
                </button>
              </div>
            </div>

            {dataSource === 'live' && (
              <div className="space-y-2.5 pt-1">
                <p className="text-xs text-[#4C5D54]">{t.foodTwin.liveJsonHint}</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('safe')}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#C6E6DA] bg-[#EFF7F4] text-[#154334] hover:bg-[#E1F1EB] cursor-pointer"
                  >
                    {t.status.SAFE}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('warn')}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#F0D99C] bg-[#FEF9EC] text-[#C86D0B] hover:bg-[#FDF2D6] cursor-pointer"
                  >
                    {t.status.USE_NOW}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('red')}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#FCA5A5] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    {t.status.DO_NOT_SERVE}
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={liveJsonText}
                  onChange={(e) => setLiveJsonText(e.target.value)}
                  className="w-full font-mono text-xs p-2.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-[#2A2F38] focus:outline-none focus:ring-2 focus:ring-[#139A78]"
                />
                {liveJsonError && (
                  <p className="text-xs text-[#DC2626] font-medium">{liveJsonError}</p>
                )}
                <button
                  type="button"
                  onClick={handleApplyLiveJson}
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#139A78] hover:bg-[#0F8265] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {t.foodTwin.applyLiveReading}
                </button>
              </div>
            )}
          </div>

          {/* Food & Environment Parameters */}
          <div className="editorial-card p-4 space-y-3.5">
            <h3 className="font-display text-sm font-semibold text-[#154334]">
              {t.foodTwin.simParamsTitle}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4C5D54] mb-1">
                  {t.foodTwin.foodTypeLabel}
                </label>
                <select
                  value={foodCategory}
                  onChange={(e) => handleFoodCategoryChange(e.target.value as FoodCategory)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-sm text-[#2A2F38]"
                >
                  {FOOD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {localizeFoodCategory(cat, state.language)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 bg-[#FAF8F3] border border-[#EAE6DD] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#2A2F38]">
                    {t.foodTwin.batchQuantityLabel}
                  </span>
                  <span className="font-mono font-bold text-[#154334] tabular-nums">
                    {servingsCount} {t.common.servings}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={600}
                  step={1}
                  value={servingsCount}
                  onChange={(e) => handleServingsChange(Number(e.target.value))}
                  aria-label="Simulated Batch Quantity in Servings"
                  className="w-full accent-[#139A78] cursor-pointer"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { qty: 1, label: t.foodTwin.presetSample },
                    { qty: 40, label: t.foodTwin.presetKitchen },
                    { qty: 120, label: t.foodTwin.presetBulk },
                    { qty: 350, label: t.foodTwin.presetCatering },
                  ].map((p) => (
                    <button
                      key={p.qty}
                      type="button"
                      onClick={() => handleServingsChange(p.qty)}
                      className={`min-h-[30px] px-1.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                        (p.qty === 1 && servingsCount <= 5) ||
                        (p.qty === 40 && servingsCount >= 6 && servingsCount < 60) ||
                        (p.qty === 120 && servingsCount >= 60 && servingsCount < 220) ||
                        (p.qty === 350 && servingsCount >= 220)
                          ? 'bg-[#154334] text-white'
                          : 'bg-white border border-[#EAE6DD] text-[#4C5D54] hover:text-[#154334]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4C5D54] mb-1">
                  {t.foodTwin.cookedTimeLabel}
                </label>
                <input
                  type="time"
                  value={cookedTimeInput}
                  onChange={(e) => handleCookedTimeChange(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-sm font-mono text-[#2A2F38]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4C5D54] mb-1">
                  {t.foodTwin.vesselLidLabel}
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3EFE6] rounded-lg border border-[#EAE6DD]">
                  <button
                    type="button"
                    onClick={() => handleStorageMethodChange('covered')}
                    className={`min-h-[34px] rounded-md text-[11px] font-semibold cursor-pointer ${
                      storageMethod === 'covered' ? 'bg-[#154334] text-white' : 'text-[#4C5D54]'
                    }`}
                  >
                    {t.foodTwin.covered}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStorageMethodChange('insulated-hotbox')}
                    className={`min-h-[34px] rounded-md text-[11px] font-semibold cursor-pointer ${
                      storageMethod === 'insulated-hotbox' ? 'bg-[#154334] text-white' : 'text-[#4C5D54]'
                    }`}
                  >
                    {t.foodTwin.hotbox}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStorageMethodChange('uncovered')}
                    className={`min-h-[34px] rounded-md text-[11px] font-semibold cursor-pointer ${
                      storageMethod === 'uncovered' ? 'bg-[#154334] text-white' : 'text-[#4C5D54]'
                    }`}
                  >
                    {t.foodTwin.uncovered}
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#4C5D54]">{t.foodTwin.startTempLabel}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#154334]">{startTempC}°C</span>
                </div>
                <input
                  type="range"
                  min={55}
                  max={95}
                  value={startTempC}
                  onChange={(e) => handleStartTempChange(Number(e.target.value))}
                  className="w-full accent-[#139A78]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#4C5D54]">{t.foodTwin.roomTempLabel}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#154334]">{roomTempC}°C</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={40}
                  value={roomTempC}
                  onChange={(e) => handleRoomTempChange(Number(e.target.value))}
                  className="w-full accent-[#139A78]"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#4C5D54]">{t.foodTwin.ambientHumidityLabel}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#154334]">{humidity}% RH</span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={95}
                  value={humidity}
                  onChange={(e) => handleHumidityChange(Number(e.target.value))}
                  className="w-full accent-[#139A78]"
                />
              </div>
            </div>

            {/* Reheat Demonstration Button */}
            <div className="pt-2 border-t border-[#EAE6DD] flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#4C5D54]">
                {t.foodTwin.reheatRuleNote}
                {reheatEvents.length > 0 && (
                  <span className="font-mono text-[#C86D0B] font-semibold"> · {reheatEvents.length}x</span>
                )}
              </div>
              <button
                type="button"
                onClick={handleReheat}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#F0D99C] bg-[#FEF9EC] hover:bg-[#FDF2D6] text-[#C86D0B] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>{t.foodTwin.reheatBtn}</span>
              </button>
            </div>
          </div>

          {selectedBatch && (
            <div className="editorial-card p-4 flex items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="text-xs text-[#6B7280]">
                  {selectedBatch.id} · {localizeStage(selectedBatch.stage, state.language)} · {localizeDiet(selectedBatch.diet, state.language)}
                </div>
                <h4 className="font-display font-semibold text-base text-[#154334] truncate">
                  {selectedBatch.restaurantName}
                </h4>
                <p className="text-xs text-[#4C5D54] line-clamp-2">
                  {selectedBatch.dishSummary}
                </p>
                <p className="text-xs text-[#6B7280] tabular-nums">
                  {selectedBatch.confirmedServings || selectedBatch.expectedServings} {t.common.servings} · {selectedBatch.pickupWindowStart}–{selectedBatch.pickupWindowEnd}
                </p>
              </div>
              <QrCodeBox value={selectedBatch.id} size={76} label={selectedBatch.id} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
