import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Camera,
  Flame,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Thermometer,
  Volume2,
} from 'lucide-react';
import type { FoodCategory, ReheatEvent, StorageMethod } from '../types';
import { computeSpoilage, generateSpoilageSeries } from '../lib/spoilageEngine';
import { useAnnaSeva } from '../store/useAnnaSevaStore';
import { TRANSLATIONS } from '../i18n/translations';
import { FoodTwin3D, type TwinCameraPreset } from './FoodTwin3D';
import { StatusIndicator } from './StatusIndicator';

interface InlineQualityTwinCardProps {
  batchId: string;
  deviceId?: string;
  foodCategory: FoodCategory;
  servingsCount: number;
  startTempC: number;
  roomTempC?: number;
  humidity?: number;
  storageMethod: StorageMethod;
  elapsedMinutes: number;
  onOpenFullLab?: () => void;
}

const HORIZON_OFFSETS = [0, 60, 120, 180] as const;

export const InlineQualityTwinCard: React.FC<InlineQualityTwinCardProps> = ({
  batchId,
  deviceId = 'AS-KITCHEN',
  foodCategory,
  servingsCount,
  startTempC,
  roomTempC = 27,
  humidity = 61,
  storageMethod,
  elapsedMinutes,
  onOpenFullLab,
}) => {
  const { state } = useAnnaSeva();
  const t = TRANSLATIONS[state.language];

  const baseElapsed = Math.max(0, Math.min(720, Math.round(elapsedMinutes)));

  const [simElapsed, setSimElapsed] = useState<number>(baseElapsed);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 60 | 300>(300);
  const [simStorage, setSimStorage] = useState<StorageMethod>(storageMethod);
  const [simServings, setSimServings] = useState<number>(Math.max(1, servingsCount));
  const [simReheats, setSimReheats] = useState<ReheatEvent[]>([]);
  const [cameraPreset, setCameraPreset] = useState<TwinCameraPreset>('counter');
  const [thermalMode, setThermalMode] = useState<boolean>(false);
  const [readingAloud, setReadingAloud] = useState<boolean>(false);

  useEffect(() => {
    setSimElapsed(baseElapsed);
    setIsPlaying(false);
    setSimReheats([]);
  }, [batchId, baseElapsed]);

  useEffect(() => {
    setSimServings(Math.max(1, servingsCount));
  }, [batchId, servingsCount]);

  useEffect(() => {
    setSimStorage(storageMethod);
  }, [storageMethod]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const tickMs = 100;
    const id = window.setInterval(() => {
      setSimElapsed((prev) => {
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
        covered: simStorage !== 'uncovered',
        storageMethod: simStorage,
        servingsCount: simServings,
        elapsedMinutes: simElapsed,
        reheatEvents: simReheats,
      }),
    [
      foodCategory,
      startTempC,
      roomTempC,
      humidity,
      simStorage,
      simServings,
      simElapsed,
      simReheats,
    ],
  );

  const series = useMemo(
    () =>
      generateSpoilageSeries({
        foodCategory,
        startTempC,
        roomTempC,
        humidity,
        covered: simStorage !== 'uncovered',
        storageMethod: simStorage,
        servingsCount: simServings,
        reheatEvents: simReheats,
      }),
    [foodCategory, startTempC, roomTempC, humidity, simStorage, simServings, simReheats],
  );

  // Instantaneous cooling rate (°C/hr) & clickable phase log milestones
  const coolingRatePerHr = useMemo(() => {
    const dt = 10;
    const mNext = computeSpoilage({
      foodCategory,
      startTempC,
      roomTempC,
      humidity,
      covered: simStorage !== 'uncovered',
      storageMethod: simStorage,
      servingsCount: simServings,
      elapsedMinutes: Math.min(720, simElapsed + dt),
      reheatEvents: simReheats,
    });
    return ((metrics.tempC - mNext.tempC) / dt) * 60;
  }, [
    foodCategory,
    startTempC,
    roomTempC,
    humidity,
    simStorage,
    simServings,
    simElapsed,
    simReheats,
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

  const formatHm = (mins: number) => {
    const rounded = Math.round(mins);
    const h = Math.floor(rounded / 60);
    const m = rounded % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const storageWord =
    simStorage === 'insulated-hotbox'
      ? 'insulated stainless hot-box'
      : simStorage === 'covered'
        ? 'covered GN pan'
        : 'uncovered tray';

  const simNarrative = useMemo(() => {
    const rateStr = coolingRatePerHr > 0.2 ? `${coolingRatePerHr.toFixed(1)}°C/hr cooling` : 'near room equilibrium';
    const zoneStr =
      metrics.tempC > 60
        ? `Above the 60°C safe holding line (${metrics.dangerMinutes}m in danger zone so far).`
        : `Inside the 5–60°C bacterial zone for ${metrics.dangerMinutes}m of the 240m limit.`;
    const actionStr =
      metrics.status === 'DO_NOT_SERVE'
        ? 'Do not dispatch — discard or divert to compost.'
        : metrics.status === 'USE_NOW'
          ? `Urgent: ${metrics.safeTimeLeftMinutes}m safe margin left — prioritize immediate dispatch.`
          : `Safe to dispatch with ${metrics.safeTimeLeftMinutes}m margin remaining.`;
    return `Batch ${batchId} (${simServings} servings, ${storageWord}) at ${formatHm(simElapsed)}: core temp ${metrics.tempC.toFixed(1)}°C (${rateStr}, k=${metrics.effectiveK.toFixed(4)}). ${zoneStr} VOC gas index ${metrics.gasIndex.toFixed(0)}/100. ${actionStr}`;
  }, [batchId, simServings, storageWord, simElapsed, metrics, coolingRatePerHr]);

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

  const handleReset = () => {
    setIsPlaying(false);
    setSimElapsed(baseElapsed);
    setSimReheats([]);
    setSimStorage(storageMethod);
    setSimServings(Math.max(1, servingsCount));
  };

  const handleReheatSim = () => {
    if (simElapsed < 5) return;
    setSimReheats((prev) => [
      ...prev,
      { atElapsedMinutes: Math.round(simElapsed), reheatedToC: 82 },
    ]);
  };

  // Monochrome SVG live cooling + VOC dual-curve sparkline
  const chartW = 360;
  const chartH = 74;
  const padL = 24;
  const padR = 8;
  const padT = 8;
  const padB = 16;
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

  const cursorX = padL + (Math.min(720, Math.max(0, simElapsed)) / 720) * plotW;
  const cursorTempY = padT + (1 - Math.max(0, Math.min(100, metrics.tempC)) / 100) * plotH;
  const dangerTopY = padT + (1 - 60 / 100) * plotH;
  const dangerBotY = padT + (1 - 5 / 100) * plotH;

  return (
    <div className="editorial-card p-3.5 sm:p-4 space-y-3 bg-white">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[#EAE6DD]">
        <div className="min-w-0">
          <h4 className="font-display text-sm font-bold text-[#154334] inline-flex items-center gap-1.5">
            <Box className="w-4 h-4 text-[#139A78] shrink-0" />
            <span>{t.extras.qualityTwinTitle}</span>
          </h4>
          <p className="text-[11px] text-[#6B7280] mt-0.5">{t.extras.qualityTwinSub}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <StatusIndicator status={metrics.status} compact />
          {onOpenFullLab && (
            <button
              type="button"
              onClick={onOpenFullLab}
              className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] hover:bg-[#EFF7F4] text-[11px] font-semibold text-[#154334] inline-flex items-center gap-1 cursor-pointer"
            >
              <Maximize2 className="w-3 h-3 text-[#139A78]" />
              <span>{t.extras.openFullLab}</span>
            </button>
          )}
        </div>
      </div>

      {/* Camera, Vessel Scale & View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-[#F3EFE6] p-0.5 rounded-lg border border-[#EAE6DD]">
            <Camera className="w-3 h-3 text-[#6B7280] ml-1.5 mr-0.5" />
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
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  cameraPreset === cam.id
                    ? 'bg-[#154334] text-white'
                    : 'text-[#52525B] hover:text-[#154334]'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 bg-[#F3EFE6] p-0.5 rounded-lg border border-[#EAE6DD]">
            {[
              { qty: 1, label: t.foodTwin.presetSample },
              { qty: 40, label: t.foodTwin.presetKitchen },
              { qty: 120, label: t.foodTwin.presetBulk },
              { qty: 350, label: t.foodTwin.presetCatering },
            ].map((p) => {
              const active =
                (p.qty === 1 && simServings <= 5) ||
                (p.qty === 40 && simServings >= 6 && simServings < 60) ||
                (p.qty === 120 && simServings >= 60 && simServings < 220) ||
                (p.qty === 350 && simServings >= 220);
              return (
                <button
                  key={p.qty}
                  type="button"
                  onClick={() => setSimServings(p.qty)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#154334] text-white'
                      : 'text-[#52525B] hover:text-[#154334]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setThermalMode((m) => !m)}
          className={`px-2.5 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
            thermalMode
              ? 'bg-[#EA6C53] text-white border-[#EA6C53]'
              : 'bg-[#FAF8F3] text-[#154334] border-[#EAE6DD] hover:bg-[#EFF7F4]'
          }`}
        >
          <Thermometer className="w-3 h-3" />
          <span>{thermalMode ? 'Thermal View' : 'Studio View'}</span>
        </button>
      </div>

      {/* 3D Simulation Viewport */}
      <FoodTwin3D
        metrics={metrics}
        covered={simStorage !== 'uncovered'}
        storageMethod={simStorage}
        servingsCount={simServings}
        foodCategory={foodCategory}
        batchId={batchId}
        deviceId={deviceId}
        elapsedMinutes={simElapsed}
        isSimPlaying={isPlaying}
        simSpeed={speedMultiplier}
        cameraPreset={cameraPreset}
        thermalMode={thermalMode}
        compact
      />

      {/* Playback Controls + Speed + Reset + Reheat */}
      <div className="bg-[#FAF8F3] border border-[#EAE6DD] rounded-xl p-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (simElapsed >= 720) setSimElapsed(0);
                setIsPlaying((p) => !p);
              }}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#154334] hover:bg-[#0E3125] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? t.foodTwin.pause : t.foodTwin.play}</span>
            </button>

            <div className="flex items-center gap-0.5 p-0.5 bg-[#F3EFE6] rounded-lg border border-[#EAE6DD]">
              {([1, 60, 300] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeedMultiplier(spd)}
                  className={`min-h-[28px] px-2 rounded-md text-[11px] font-mono font-semibold cursor-pointer transition-colors tabular-nums ${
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
              onClick={handleReset}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#EAE6DD] bg-white hover:bg-[#F3EFE6] text-[11px] font-semibold text-[#154334] inline-flex items-center gap-1 cursor-pointer"
              title={t.foodTwin.reset0h}
            >
              <RotateCcw className="w-3 h-3 text-[#139A78]" />
              <span>{t.extras.nowLabel}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReheatSim}
              disabled={simElapsed < 5}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#F0D99C] bg-[#FEF9EC] hover:bg-[#FDF2D6] disabled:opacity-45 text-[11px] font-semibold text-[#C86D0B] inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <Flame className="w-3 h-3" />
              <span>82°C</span>
            </button>
            <div className="font-mono text-xs font-bold text-[#154334] tabular-nums px-1">
              {formatHm(simElapsed)}
            </div>
          </div>
        </div>

        {/* Continuous 0h–12h Scrubber */}
        <div className="space-y-1">
          <input
            type="range"
            min={0}
            max={720}
            step={1}
            value={Math.round(simElapsed)}
            onChange={(e) => {
              setIsPlaying(false);
              setSimElapsed(Number(e.target.value));
            }}
            aria-label="Simulation timeline minutes (0h to 12h)"
            className="w-full accent-[#139A78] h-1.5 cursor-pointer"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {HORIZON_OFFSETS.map((offset) => {
                const target = Math.min(720, baseElapsed + offset);
                const active = Math.abs(simElapsed - target) <= 2 && !isPlaying;
                return (
                  <button
                    key={offset}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setSimElapsed(target);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#154334] text-white'
                        : 'bg-white border border-[#EAE6DD] text-[#52525B] hover:text-[#154334]'
                    }`}
                  >
                    {offset === 0 ? t.extras.nowLabel : `+${offset / 60}h`}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-0.5 bg-[#F3EFE6] p-0.5 rounded-lg border border-[#EAE6DD]">
              {(
                [
                  { id: 'covered', label: t.foodTwin.covered },
                  { id: 'insulated-hotbox', label: 'Hot-Box' },
                  { id: 'uncovered', label: t.foodTwin.uncovered },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSimStorage(opt.id)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer transition-colors ${
                    simStorage === opt.id
                      ? 'bg-[#154334] text-white'
                      : 'text-[#6B7280] hover:text-[#154334]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Pure White-and-Black Cooling & VOC Sparkline */}
        <div className="bg-white border border-[#E4E4E7] rounded-lg px-2 py-1.5">
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto block">
            <rect
              x={padL}
              y={dangerTopY}
              width={plotW}
              height={dangerBotY - dangerTopY}
              fill="#F4F4F5"
            />
            <text x={padL + 4} y={dangerTopY + 9} fontSize="8" fill="#52525B" fontFamily="monospace">
              5°C–60°C Danger Zone
            </text>
            {[0, 60, 100].map((v) => {
              const y = padT + (1 - v / 100) * plotH;
              return (
                <g key={v}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={padL + plotW}
                    y2={y}
                    stroke="#E4E4E7"
                    strokeDasharray={v === 60 ? '3 2' : undefined}
                  />
                  <text
                    x={padL - 3}
                    y={y + 3}
                    fontSize="8"
                    textAnchor="end"
                    fill="#71717A"
                    fontFamily="monospace"
                  >
                    {v}°
                  </text>
                </g>
              );
            })}
            <path d={tempPath} fill="none" stroke="#09090B" strokeWidth="2" />
            <path d={gasPath} fill="none" stroke="#71717A" strokeWidth="1.4" strokeDasharray="3 2" />
            <line
              x1={cursorX}
              y1={padT}
              x2={cursorX}
              y2={padT + plotH}
              stroke="#09090B"
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
            <circle
              cx={cursorX}
              cy={cursorTempY}
              r="3.5"
              fill="#09090B"
              stroke="#FFFFFF"
              strokeWidth="1.2"
            />
            {[0, 3, 6, 9, 12].map((hr) => (
              <text
                key={hr}
                x={padL + (hr / 12) * plotW}
                y={chartH - 3}
                fontSize="8"
                textAnchor="middle"
                fill="#71717A"
                fontFamily="monospace"
              >
                {hr}h
              </text>
            ))}
          </svg>
        </div>
      </div>

      {/* Read Simulation Narrative + Phase Jumps + Voice Readout */}
      <div className="bg-[#FAF8F3] border border-[#EAE6DD] rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#154334]">
            Read Simulation
          </span>
          <button
            type="button"
            onClick={handleToggleReadAloud}
            className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
              readingAloud
                ? 'bg-[#EA6C53] text-white border-[#EA6C53]'
                : 'bg-[#EFF7F4] text-[#154334] border-[#C6E6DA] hover:bg-[#DCF1E9]'
            }`}
          >
            {readingAloud ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3 text-[#139A78]" />}
            <span>{readingAloud ? 'Stop Reading' : 'Read Aloud'}</span>
          </button>
        </div>

        <p className="text-xs text-[#2A2F38] leading-relaxed">{simNarrative}</p>

        {milestones.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#EAE6DD]">
            {milestones.map((m) => (
              <button
                key={m.label}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setSimElapsed(m.minute);
                }}
                className={`px-2 py-0.5 rounded-md border text-[10px] font-mono cursor-pointer transition-colors tabular-nums ${
                  Math.abs(simElapsed - m.minute) <= 4
                    ? 'bg-[#154334] text-white border-[#154334]'
                    : 'bg-white text-[#52525B] border-[#EAE6DD] hover:text-[#154334]'
                }`}
              >
                {m.label} · {formatHm(m.minute)} ({m.tempC.toFixed(0)}°C)
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live 4-Metric Telemetry Readout */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="bg-[#FAF8F3] border border-[#EAE6DD] rounded-lg px-2 py-1.5">
          <div className="text-[10px] text-[#6B7280] truncate">{t.common.temperature}</div>
          <div className="font-mono text-xs sm:text-sm font-bold text-[#2A2F38] tabular-nums">
            {metrics.tempC.toFixed(1)}°C
          </div>
        </div>
        <div className="bg-[#FAF8F3] border border-[#EAE6DD] rounded-lg px-2 py-1.5">
          <div className="text-[10px] text-[#6B7280] truncate">{t.common.dangerClock}</div>
          <div className="font-mono text-xs sm:text-sm font-bold text-[#2A2F38] tabular-nums">
            {metrics.dangerMinutes}m
          </div>
        </div>
        <div className="bg-[#FAF8F3] border border-[#EAE6DD] rounded-lg px-2 py-1.5">
          <div className="text-[10px] text-[#6B7280] truncate">{t.common.gasIndex}</div>
          <div className="font-mono text-xs sm:text-sm font-bold text-[#C86D0B] tabular-nums">
            {metrics.gasIndex.toFixed(0)}/100
          </div>
        </div>
        <div className="bg-[#EFF7F4] border border-[#C6E6DA] rounded-lg px-2 py-1.5">
          <div className="text-[10px] text-[#4C5D54] truncate inline-flex items-center gap-0.5">
            <ShieldCheck className="w-3 h-3 text-[#139A78] shrink-0" />
            <span>{t.common.safeLeft}</span>
          </div>
          <div
            className={`font-mono text-xs sm:text-sm font-bold tabular-nums ${
              metrics.status === 'DO_NOT_SERVE'
                ? 'text-[#DC2626]'
                : metrics.status === 'USE_NOW'
                  ? 'text-[#D97706]'
                  : 'text-[#139A78]'
            }`}
          >
            {metrics.safeTimeLeftMinutes}m
          </div>
        </div>
      </div>
    </div>
  );
};
