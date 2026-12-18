import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Box,
  Calendar,
  CheckCircle2,
  Package,
  Receipt,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { DietType, FoodCategory, StorageMethod } from '../types';
import { useAnnaSeva } from '../store/useAnnaSevaStore';
import { BENGALURU_AREAS } from '../store/dataAccess';
import {
  TRANSLATIONS,
  localizeAllergen,
  localizeAreaName,
  localizeDiet,
  localizeFoodCategory,
  localizeStage,
} from '../i18n/translations';
import { computeSpoilage, evaluateBatchSpoilage } from '../lib/spoilageEngine';
import { StatusIndicator } from './StatusIndicator';
import { SubPageBar } from './SubPageBar';
import { BillQrModal } from './BillQrModal';
import { CustodyModal } from './CustodyModal';

interface EventsDonateModuleProps {
  onOpenTwin: (batchId: string) => void;
}

type EventsSubPage = 'donate' | 'active';

const ALLERGEN_OPTIONS = ['Gluten', 'Dairy', 'Peanuts', 'Nuts', 'Soy', 'Shellfish'];

const FOOD_CATEGORIES: FoodCategory[] = [
  'South Indian Thali (Rice, Dal, Sabzi, Roti)',
  'Rice & Sambar',
  'Biryani / Pulav',
  'Non-Veg Curry & Rice',
  'Dry Sabzi & Chapati',
  'Curd Rice & Sides',
];

const EVENT_PRESETS: Array<{
  id: string;
  label: string;
  sourceKind: 'marriage' | 'hotel' | 'event';
  venue: string;
  dishSummary: string;
  servings: number;
  diet: DietType;
  category: FoodCategory;
  storage: StorageMethod;
  tempC: number;
}> = [
  {
    id: 'marriage-banquet',
    label: 'Marriage · 240',
    sourceKind: 'marriage',
    venue: 'Sri Vasavi Kalyana Mantapa',
    dishSummary: 'Karnataka Wedding Veg Feast — Bisibele Bath, Pulao, Sambar & Mysore Pak',
    servings: 240,
    diet: 'veg',
    category: 'South Indian Thali (Rice, Dal, Sabzi, Roti)',
    storage: 'insulated-hotbox',
    tempC: 84,
  },
  {
    id: 'hotel-buffet',
    label: 'Hotel · 95',
    sourceKind: 'hotel',
    venue: 'Pai Viceroy Banquet Hotel',
    dishSummary: 'Jeera Rice, Dal Makhani, Paneer Curry & Soft Phulkas',
    servings: 95,
    diet: 'veg',
    category: 'South Indian Thali (Rice, Dal, Sabzi, Roti)',
    storage: 'covered',
    tempC: 79,
  },
  {
    id: 'corporate-event',
    label: 'Event · 140',
    sourceKind: 'event',
    venue: 'Bengaluru Cultural & Tech Utsav',
    dishSummary: 'Vegetable Dum Biryani, Raita & Curd Rice Trays',
    servings: 140,
    diet: 'veg',
    category: 'Biryani / Pulav',
    storage: 'insulated-hotbox',
    tempC: 82,
  },
];

export const EventsDonateModule: React.FC<EventsDonateModuleProps> = ({
  onOpenTwin,
}) => {
  const {
    state,
    referenceTimeMs,
    confirmClosingBatch,
    sendBatchToHub,
    openBatchTwin,
  } = useAnnaSeva();

  const t = TRANSLATIONS[state.language];
  const lang = state.language;

  const activeArea =
    BENGALURU_AREAS.find((a) => a.id === state.activeAreaId) ?? BENGALURU_AREAS[0];
  const areaRestaurants = useMemo(
    () => state.restaurants.filter((r) => r.areaId === state.activeAreaId),
    [state.restaurants, state.activeAreaId],
  );
  const activeHub = useMemo(
    () => state.hubs.find((h) => h.areaId === state.activeAreaId) ?? state.hubs[0],
    [state.hubs, state.activeAreaId],
  );

  const [subPage, setSubPage] = useState<EventsSubPage>('donate');
  const [activePresetId, setActivePresetId] = useState<string>('marriage-banquet');
  const [anchorRestaurantId, setAnchorRestaurantId] = useState<string>(
    () => areaRestaurants[0]?.id ?? '',
  );
  const [sourceKind, setSourceKind] = useState<'marriage' | 'hotel' | 'event'>('marriage');
  const [venueName, setVenueName] = useState<string>('Sri Vasavi Kalyana Mantapa');
  const [dishSummary, setDishSummary] = useState<string>(
    'Karnataka Wedding Veg Feast — Bisibele Bath, Pulao, Sambar & Mysore Pak',
  );
  const [servings, setServings] = useState<string>('240');
  const [diet, setDiet] = useState<DietType>('veg');
  const [foodCategory, setFoodCategory] = useState<FoodCategory>(
    'South Indian Thali (Rice, Dal, Sabzi, Roti)',
  );
  const [cookedMinutesAgo, setCookedMinutesAgo] = useState<string>('30');
  const [storageMethod, setStorageMethod] = useState<StorageMethod>('insulated-hotbox');
  const [startTempC, setStartTempC] = useState<string>('84');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [dispatchTarget, setDispatchTarget] = useState<'hub' | 'auto'>('hub');
  const [pickupWindowStart] = useState<string>('21:00');
  const [pickupWindowEnd, setPickupWindowEnd] = useState<string>('22:30');
  const [submitError, setSubmitError] = useState<string>('');
  const [lastSubmittedNotice, setLastSubmittedNotice] = useState<{
    batchId: string;
    venue: string;
    servings: number;
    driverName: string;
    toHub: boolean;
  } | null>(null);

  const [billBatchId, setBillBatchId] = useState<string | null>(null);
  const [custodyBatchId, setCustodyBatchId] = useState<string | null>(null);

  const effectiveAnchorRest =
    areaRestaurants.find((r) => r.id === anchorRestaurantId) ?? areaRestaurants[0];

  const safetyPreview = useMemo(() => {
    const mins = Math.max(0, Number(cookedMinutesAgo) || 0);
    const startT = Math.min(98, Math.max(40, Number(startTempC) || 82));
    const count = Math.max(10, Math.min(600, Number(servings) || 100));
    return computeSpoilage({
      elapsedMinutes: mins,
      startTempC: startT,
      roomTempC: 27,
      humidity: 58,
      foodCategory,
      storageMethod,
      covered: storageMethod !== 'uncovered',
      servingsCount: count,
      reheatEvents: [],
    });
  }, [cookedMinutesAgo, startTempC, servings, foodCategory, storageMethod]);

  const eventDonations = useMemo(
    () =>
      state.batches.filter(
        (b) =>
          b.areaId === state.activeAreaId &&
          b.stage !== 'Expired' &&
          b.stage !== 'Cancelled' &&
          (b.sourceKind === 'marriage' ||
            b.sourceKind === 'event' ||
            b.sourceKind === 'hotel' ||
            b.directToHub),
      ),
    [state.batches, state.activeAreaId],
  );

  const applyPreset = (presetId: string) => {
    const preset = EVENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(presetId);
    setSourceKind(preset.sourceKind);
    setVenueName(preset.venue);
    setDishSummary(preset.dishSummary);
    setServings(String(preset.servings));
    setDiet(preset.diet);
    setFoodCategory(preset.category);
    setStorageMethod(preset.storage);
    setStartTempC(String(preset.tempC));
    setLastSubmittedNotice(null);
    setSubmitError('');
  };

  const toggleAllergen = (item: string) => {
    setAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAnchorRest) {
      setSubmitError('No pickup point registered in this Bengaluru zone.');
      return;
    }
    const count = Math.max(10, Math.min(600, Number(servings) || 100));
    const trimmedVenue = venueName.trim() || 'Community Event Hall';
    const cookedAgoMin = Math.max(1, Number(cookedMinutesAgo) || 30);

    const res = confirmClosingBatch({
      restaurantId: effectiveAnchorRest.id,
      dishSummary: dishSummary.trim() || 'Event Vegetarian Banquet',
      dishes: dishSummary
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      foodCategory,
      diet,
      allergens,
      confirmedServings: count,
      cookedAt: new Date(referenceTimeMs - cookedAgoMin * 60000).toISOString(),
      startTempC: Number(startTempC) || 82,
      roomTempC: 27,
      humidity: 58,
      storageMethod,
      pickupWindowStart,
      pickupWindowEnd,
      dispatchTarget,
      sourceKind,
      sourceEventName: trimmedVenue,
    });

    if (!res.ok || !res.batch) {
      setSubmitError(res.error ?? 'Could not submit event batch.');
      return;
    }

    setSubmitError('');
    setLastSubmittedNotice({
      batchId: res.batch.id,
      venue: trimmedVenue,
      servings: count,
      driverName: res.driverName ?? 'Volunteer Van',
      toHub: dispatchTarget === 'hub',
    });
  };

  const navItems: {
    id: EventsSubPage;
    label: string;
    count?: number;
    accent?: 'green' | 'amber';
    icon: React.ReactNode;
  }[] = [
    {
      id: 'donate',
      label: 'Donate Marriage / Event Food',
      icon: <Calendar className="w-3.5 h-3.5" />,
    },
    {
      id: 'active',
      label: 'Event & Hub Dispatches',
      count: eventDonations.length,
      accent: eventDonations.length > 0 ? 'green' : undefined,
      icon: <Package className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Crisp Minimal Header Matching Hub Desk */}
      <div className="bg-white border border-[#EAE6DD] rounded-xl px-4 pt-3.5 pb-0 md:pb-3.5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-[11px] text-[#6B7280] truncate">
              {activeHub?.name} · {localizeAreaName(activeArea.id, activeArea.name, lang)}
            </div>
            <h2 className="font-display text-lg font-bold text-[#2A2F38] leading-tight truncate">
              {t.tabs.deskByRole.events}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-xs font-semibold text-[#2A2F38] inline-flex items-center gap-1.5">
              {localizeAreaName(activeArea.id, activeArea.name, lang)}
            </span>
          </div>
        </div>

        <SubPageBar
          items={navItems}
          activeId={subPage}
          onChange={setSubPage}
          ariaLabel="Event and marriage donation sections"
        />
      </div>

      {/* TAB 1: Minimal Event & Marriage Donation Form */}
      {subPage === 'donate' && (
        <form
          onSubmit={handleSubmit}
          className="max-w-2xl mx-auto bg-white border border-[#EAE6DD] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#EAE6DD]">
            <div>
              <h3 className="font-display text-base font-bold text-[#154334]">
                Donate Marriage / Event Food
              </h3>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Bulk surplus up to 600 servings routed straight to Zone Hub or Area Pool.
              </p>
            </div>

            <div className="inline-flex items-center p-0.5 bg-[#F3EFE6] rounded-lg border border-[#EAE6DD]">
              {EVENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`min-h-[28px] px-2.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    activePresetId === preset.id
                      ? 'bg-white text-[#154334] shadow-xs'
                      : 'text-[#52525B] hover:text-[#154334]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {lastSubmittedNotice && (
            <div className="rounded-lg bg-[#EFF7F4] border border-[#C6E6DA] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#154334]">
                <CheckCircle2 className="w-4 h-4 text-[#139A78] shrink-0" />
                <span>
                  <strong>{lastSubmittedNotice.batchId}</strong> · {lastSubmittedNotice.venue} (
                  {lastSubmittedNotice.servings} serv) ·{' '}
                  {lastSubmittedNotice.toHub ? 'Hub Alerted' : 'In Pool'}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    openBatchTwin(lastSubmittedNotice.batchId);
                    onOpenTwin(lastSubmittedNotice.batchId);
                  }}
                  className="font-semibold text-[#154334] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Box className="w-3.5 h-3.5 text-[#139A78]" />
                  <span>{t.common.inspect3d}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubPage('active')}
                  className="font-semibold text-[#139A78] hover:underline cursor-pointer"
                >
                  Dispatches →
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label
                htmlFor="event-source-kind"
                className="block text-xs font-semibold text-[#52525B]"
              >
                Source / Venue Category
              </label>
              <select
                id="event-source-kind"
                value={sourceKind}
                onChange={(e) =>
                  setSourceKind(e.target.value as 'marriage' | 'hotel' | 'event')
                }
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-xs sm:text-sm font-medium text-[#2A2F38]"
              >
                <option value="marriage">Marriage Hall / Kalyana Mantapa</option>
                <option value="hotel">Hotel Banquet / Caterer</option>
                <option value="event">Public Event / Temple Gathering</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="event-venue-name"
                className="block text-xs font-semibold text-[#52525B]"
              >
                Venue or Event Name
              </label>
              <input
                id="event-venue-name"
                type="text"
                required
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                placeholder="e.g., Sri Vasavi Kalyana Mantapa"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-xs sm:text-sm text-[#2A2F38]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label
                htmlFor="event-dishes"
                className="block text-xs font-semibold text-[#52525B]"
              >
                Prepared Dishes
              </label>
              <input
                id="event-dishes"
                type="text"
                required
                value={dishSummary}
                onChange={(e) => setDishSummary(e.target.value)}
                placeholder="e.g., Bisibele Bath, Pulao, Rasam, Curd Rice & Sweet"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-xs sm:text-sm text-[#2A2F38]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="event-servings"
                className="block text-xs font-semibold text-[#52525B]"
              >
                Servings (10–600)
              </label>
              <input
                id="event-servings"
                type="number"
                min={10}
                max={600}
                required
                value={servings}
                onChange={(e) => setServings(e.target.value)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] font-mono text-sm tabular-nums text-[#2A2F38]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="event-diet"
                className="block text-xs font-semibold text-[#52525B]"
              >
                Diet
              </label>
              <select
                id="event-diet"
                value={diet}
                onChange={(e) => setDiet(e.target.value as DietType)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-xs sm:text-sm text-[#2A2F38]"
              >
                <option value="veg">{localizeDiet('veg', lang)}</option>
                <option value="non-veg">{localizeDiet('non-veg', lang)}</option>
                <option value="mixed">{localizeDiet('mixed', lang)}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="event-cooked-ago"
                className="block text-xs font-semibold text-[#52525B]"
              >
                Cooked (min ago)
              </label>
              <input
                id="event-cooked-ago"
                type="number"
                min={1}
                max={360}
                required
                value={cookedMinutesAgo}
                onChange={(e) => setCookedMinutesAgo(e.target.value)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] font-mono text-sm tabular-nums text-[#2A2F38]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="event-storage"
                className="block text-xs font-semibold text-[#52525B]"
              >
                Storage & Temp (°C)
              </label>
              <div className="grid grid-cols-3 gap-2">
                <select
                  id="event-storage"
                  value={storageMethod}
                  onChange={(e) => setStorageMethod(e.target.value as StorageMethod)}
                  className="col-span-2 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-xs font-medium text-[#2A2F38]"
                >
                  <option value="insulated-hotbox">Hot-Box</option>
                  <option value="covered">Covered</option>
                  <option value="uncovered">Open Tray</option>
                </select>
                <input
                  type="number"
                  min={40}
                  max={98}
                  value={startTempC}
                  onChange={(e) => setStartTempC(e.target.value)}
                  aria-label="Temperature in Celsius"
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] font-mono text-sm tabular-nums text-[#2A2F38]"
                />
              </div>
            </div>
          </div>

          <details className="border-t border-[#EAE6DD] pt-3 text-xs text-[#52525B]">
            <summary className="cursor-pointer font-semibold text-[#154334] hover:underline">
              Cooling profile, pickup window & allergen declarations (optional)
            </summary>
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label htmlFor="event-category" className="block text-xs font-semibold">
                    {t.restaurant.coolingProfileLabel}
                  </label>
                  <select
                    id="event-category"
                    value={foodCategory}
                    onChange={(e) => setFoodCategory(e.target.value as FoodCategory)}
                    className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-xs text-[#2A2F38]"
                  >
                    {FOOD_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {localizeFoodCategory(c, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="event-anchor" className="block text-xs font-semibold">
                    Pickup Zone Anchor
                  </label>
                  <select
                    id="event-anchor"
                    value={effectiveAnchorRest?.id ?? ''}
                    onChange={(e) => setAnchorRestaurantId(e.target.value)}
                    className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] text-xs text-[#2A2F38]"
                  >
                    {areaRestaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.neighbourhood}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="event-window" className="block text-xs font-semibold">
                    Pickup Cutoff
                  </label>
                  <input
                    id="event-window"
                    type="time"
                    value={pickupWindowEnd}
                    onChange={(e) => setPickupWindowEnd(e.target.value)}
                    className="w-full min-h-[36px] px-2.5 py-1 rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] font-mono text-xs text-[#2A2F38]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold mr-1">Allergens:</span>
                {ALLERGEN_OPTIONS.map((item) => {
                  const active = allergens.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleAllergen(item)}
                      className={`min-h-[28px] px-2.5 py-0.5 rounded-md text-xs font-medium border cursor-pointer ${
                        active
                          ? 'bg-[#154334] text-white border-[#154334]'
                          : 'bg-[#FAF8F3] text-[#52525B] border-[#EAE6DD]'
                      }`}
                    >
                      {localizeAllergen(item, lang)}
                    </button>
                  );
                })}
              </div>
            </div>
          </details>

          {/* Compact Safety Telemetry + Destination Switcher */}
          <div className="pt-3 border-t border-[#EAE6DD] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <StatusIndicator status={safetyPreview.status} compact />
              <span className="font-mono text-[#154334] tabular-nums">
                {safetyPreview.tempC}°C · {safetyPreview.safeTimeLeftMinutes}m {t.common.safeLeft}
              </span>
            </div>

            <div className="inline-flex items-center p-0.5 bg-[#F3EFE6] rounded-lg border border-[#EAE6DD]">
              <button
                type="button"
                onClick={() => setDispatchTarget('hub')}
                className={`min-h-[30px] px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                  dispatchTarget === 'hub'
                    ? 'bg-white text-[#139A78] shadow-xs'
                    : 'text-[#52525B]'
                }`}
              >
                Send Directly to Zone Hub
              </button>
              <button
                type="button"
                onClick={() => setDispatchTarget('auto')}
                className={`min-h-[30px] px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                  dispatchTarget === 'auto'
                    ? 'bg-white text-[#154334] shadow-xs'
                    : 'text-[#52525B]'
                }`}
              >
                Post to Area Pool
              </button>
            </div>
          </div>

          {submitError && (
            <div className="rounded-lg bg-[#FEF2F2] border border-[#FCA5A5] px-3 py-2 text-xs font-semibold text-[#B91C1C] flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={safetyPreview.status === 'DO_NOT_SERVE'}
            className="w-full min-h-[42px] px-5 py-2 rounded-lg bg-[#154334] hover:bg-[#0E3125] disabled:bg-[#B91C1C]/40 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {dispatchTarget === 'hub'
                ? `Notify & Send to ${activeHub?.name ?? 'Zone Hub'}`
                : 'Publish Bulk Batch to Area Pool'}
            </span>
          </button>
        </form>
      )}

      {/* TAB 2: Event & Hub Dispatches */}
      {subPage === 'active' && (
        <div className="bg-white border border-[#EAE6DD] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EAE6DD]">
            <h3 className="font-display text-base font-bold text-[#154334]">
              Event & Hub Dispatches ({eventDonations.length})
            </h3>
            <button
              type="button"
              onClick={() => setSubPage('donate')}
              className="text-xs font-semibold text-[#139A78] hover:underline cursor-pointer"
            >
              + New Donation
            </button>
          </div>

          {eventDonations.length === 0 ? (
            <div className="py-8 text-center space-y-2.5">
              <p className="text-sm text-[#6B7280]">
                No event or marriage dispatches active in this zone yet.
              </p>
              <button
                type="button"
                onClick={() => setSubPage('donate')}
                className="min-h-[36px] px-4 py-1.5 rounded-lg bg-[#154334] hover:bg-[#0E3125] text-white text-xs font-semibold cursor-pointer"
              >
                Donate Marriage / Event Food
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EAE6DD]">
              {eventDonations.map((b) => {
                const sp = evaluateBatchSpoilage(b, referenceTimeMs);
                const freeServ = Math.max(0, b.confirmedServings - b.allocatedServings);
                const kindTag =
                  b.sourceKind === 'marriage'
                    ? 'Marriage Hall'
                    : b.sourceKind === 'hotel'
                      ? 'Hotel'
                      : b.sourceKind === 'event'
                        ? 'Event'
                        : 'Direct Hub';

                return (
                  <div
                    key={b.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#154334]">{b.id}</span>
                        <span className="px-2 py-0.5 rounded bg-[#EFF7F4] text-[#154334] font-semibold">
                          {kindTag}
                        </span>
                        <strong className="text-[#2A2F38]">
                          {b.sourceEventName || b.restaurantName}
                        </strong>
                        <span className="text-[#6B7280]">— {b.dishSummary}</span>
                      </div>
                      <div className="font-mono text-[#52525B] tabular-nums">
                        {b.confirmedServings} {t.common.servings} ({freeServ} {t.common.free}) ·{' '}
                        {localizeStage(b.stage, lang)} · {sp.tempC}°C
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <StatusIndicator status={sp.status} compact />
                      <span className="font-mono text-[#52525B] tabular-nums">
                        {sp.safeTimeLeftMinutes}m {t.common.safeLeft}
                      </span>
                      {!b.directToHub && b.stage !== 'At hub' && (
                        <button
                          type="button"
                          onClick={() =>
                            sendBatchToHub({
                              batchId: b.id,
                              sourceKind: b.sourceKind ?? 'event',
                              sourceEventName: b.sourceEventName ?? b.restaurantName,
                              transportMode: 'driver',
                            })
                          }
                          className="font-semibold text-[#139A78] hover:underline cursor-pointer"
                        >
                          Send to Hub
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          openBatchTwin(b.id);
                          onOpenTwin(b.id);
                        }}
                        className="font-semibold text-[#154334] hover:underline cursor-pointer"
                      >
                        {t.common.inspect3d}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillBatchId(b.id)}
                        className="font-semibold text-[#154334] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5 text-[#139A78]" />
                        <span>{t.extras.billQrBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustodyBatchId(b.id)}
                        className="font-semibold text-[#154334] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-[#139A78]" />
                        <span>{t.extras.custodyAudit}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <CustodyModal
        batchId={custodyBatchId}
        actorRole="events"
        onClose={() => setCustodyBatchId(null)}
      />

      <BillQrModal batchId={billBatchId} onClose={() => setBillBatchId(null)} />
    </div>
  );
};
