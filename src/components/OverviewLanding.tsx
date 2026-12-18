import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Box,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  GitBranch,
  HeartHandshake,
  Map as MapIcon,
  Mic,
  Play,
  Plus,
  PlusCircle,
  ShieldCheck,
  Store,
  Truck,
  Users,
  UtensilsCrossed,
  Warehouse,
} from 'lucide-react';
import type { UserRole } from '../types';
import { useAnnaSeva } from '../store/useAnnaSevaStore';
import {
  TRANSLATIONS,
  localizeJobStatus,
  localizeStage,
} from '../i18n/translations';
import { evaluateBatchSpoilage } from '../lib/spoilageEngine';
import { estimateRoadTravel } from '../lib/matchingEngine';
import { StatusIndicator } from './StatusIndicator';

export type OverviewTargetTab =
  | 'workspace'
  | 'prepVoice'
  | 'areaPool'
  | 'mapPool'
  | 'requestPool'
  | 'mapRoutes';

interface OverviewLandingProps {
  onSelectRole: (role: UserRole) => void;
  onOpenTab: (tab: OverviewTargetTab) => void;
  onOpenBatchTwin: (batchId: string) => void;
  onRunEveningSim: () => void;
}

export const OverviewLanding: React.FC<OverviewLandingProps> = ({
  onSelectRole,
  onOpenTab,
  onOpenBatchTwin,
  onRunEveningSim,
}) => {
  const {
    state,
    referenceTimeMs,
    runAutoMatching,
  } = useAnnaSeva();
  const t = TRANSLATIONS[state.language];
  const lang = state.language;
  const role = state.activeRole;

  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non-veg'>('all');
  const isCoordinator = role === 'admin' || role === 'hub';

  const areaRestaurants = useMemo(
    () => state.restaurants.filter((r) => r.areaId === state.activeAreaId),
    [state.restaurants, state.activeAreaId],
  );
  const activeRest = useMemo(
    () =>
      areaRestaurants.find((r) => r.id === state.activeRestaurantId) ??
      areaRestaurants[0],
    [areaRestaurants, state.activeRestaurantId],
  );

  const areaCentres = useMemo(
    () => state.centres.filter((c) => c.areaId === state.activeAreaId),
    [state.centres, state.activeAreaId],
  );
  const activeCentre = areaCentres[0];

  const areaDrivers = useMemo(
    () => state.drivers.filter((d) => d.areaId === state.activeAreaId),
    [state.drivers, state.activeAreaId],
  );
  const activeDriver = areaDrivers[0] ?? state.drivers[0];

  const liveData = useMemo(() => {
    const areaBatches = state.batches.filter(
      (b) => b.areaId === state.activeAreaId,
    );

    const matchesDiet = (diet: string) =>
      dietFilter === 'all'
        ? true
        : dietFilter === 'veg'
          ? diet === 'veg'
          : diet !== 'veg';

    const restBatches = activeRest
      ? state.batches.filter(
          (b) =>
            b.restaurantId === activeRest.id &&
            b.stage !== 'Expired' &&
            b.stage !== 'Cancelled',
        )
      : [];

    const restEnriched = restBatches
      .filter((b) => matchesDiet(b.diet))
      .map((batch) => ({
        batch,
        spoilage: evaluateBatchSpoilage(batch, referenceTimeMs),
      }));

    const restConfirmed = restBatches
      .filter((b) => b.stage === 'Confirmed' || b.stage === 'Matched')
      .reduce((s, b) => s + b.confirmedServings, 0);
    const restExpected = restBatches
      .filter((b) => b.stage === 'Expected')
      .reduce((s, b) => s + b.expectedServings, 0);

    const nearbyCentreBatches = activeCentre
      ? areaBatches
          .filter(
            (b) =>
              (b.stage === 'Confirmed' ||
                b.stage === 'Matched' ||
                b.stage === 'At hub') &&
              b.confirmedServings - b.allocatedServings > 0,
          )
          .filter((b) => matchesDiet(b.diet))
          .map((batch) => {
            const rest = state.restaurants.find(
              (r) => r.id === batch.restaurantId,
            );
            const spoilage = evaluateBatchSpoilage(batch, referenceTimeMs);
            const travel = rest
              ? estimateRoadTravel(rest.location, activeCentre.location)
              : { distanceKm: 1.5, minutes: 7 };
            return { batch, spoilage, travel };
          })
          .filter(({ spoilage }) => spoilage.status !== 'DO_NOT_SERVE')
          .sort((a, b) => a.travel.distanceKm - b.travel.distanceKm)
      : [];

    const centreDeliveries = activeCentre
      ? state.deliveries.filter(
          (j) => j.centreId === activeCentre.id && j.status !== 'Cancelled',
        )
      : [];

    const driverJobs = activeDriver
      ? state.deliveries.filter(
          (j) => j.driverId === activeDriver.id && j.status !== 'Cancelled',
        )
      : [];

    const zoneActiveBatches = areaBatches
      .filter(
        (b) =>
          b.stage !== 'Expired' &&
          b.stage !== 'Cancelled' &&
          b.stage !== 'Delivered',
      )
      .filter((b) => matchesDiet(b.diet))
      .map((batch) => ({
        batch,
        spoilage: evaluateBatchSpoilage(batch, referenceTimeMs),
      }))
      .filter(({ spoilage }) => spoilage.status !== 'DO_NOT_SERVE');

    const confirmedServings = areaBatches
      .filter(
        (b) =>
          b.stage === 'Confirmed' ||
          b.stage === 'Matched' ||
          b.stage === 'Picked up' ||
          b.stage === 'At hub',
      )
      .reduce((s, b) => s + b.confirmedServings, 0);
    const expectedServings = areaBatches
      .filter((b) => b.stage === 'Expected')
      .reduce((s, b) => s + b.expectedServings, 0);
    const deliveredServings = state.deliveries
      .filter((d) => d.status === 'Delivered')
      .reduce((s, d) => s + d.servings, 0);
    const openRequestsCount = state.requests.filter(
      (r) =>
        r.areaId === state.activeAreaId &&
        r.status !== 'Delivered' &&
        r.servingsNeeded > r.servingsAllocated,
    ).length;

    const eventScopedBatches = areaBatches
      .filter(
        (b) =>
          b.stage !== 'Expired' &&
          b.stage !== 'Cancelled' &&
          b.stage !== 'Delivered' &&
          (b.sourceKind === 'marriage' ||
            b.sourceKind === 'event' ||
            b.sourceKind === 'hotel' ||
            b.directToHub ||
            b.confirmedServings >= 75),
      )
      .filter((b) => matchesDiet(b.diet))
      .map((batch) => ({
        batch,
        spoilage: evaluateBatchSpoilage(batch, referenceTimeMs),
      }))
      .filter(({ spoilage }) => spoilage.status !== 'DO_NOT_SERVE');

    const eventsDonatedServings = eventScopedBatches.reduce(
      (s, x) => s + (x.batch.confirmedServings || x.batch.expectedServings),
      0,
    );
    const eventsConfirmedServings = eventScopedBatches
      .filter((x) => x.batch.stage !== 'Expected')
      .reduce((s, x) => s + x.batch.confirmedServings, 0);
    const eventsExpectedServings = eventScopedBatches
      .filter((x) => x.batch.stage === 'Expected')
      .reduce((s, x) => s + x.batch.expectedServings, 0);
    const eventsActiveVenues = new Set(
      eventScopedBatches.map((x) => x.batch.restaurantId),
    ).size;
    const eventsDirectToHubCount = areaBatches.filter(
      (b) =>
        b.stage !== 'Expired' &&
        b.stage !== 'Cancelled' &&
        b.stage !== 'Delivered' &&
        b.directToHub,
    ).length;

    const centreActiveDeliveries = centreDeliveries.filter(
      (d) => d.status !== 'Delivered',
    );
    const centreArrivingServings = centreActiveDeliveries.reduce(
      (s, d) => s + d.servings,
      0,
    );
    const centreNextEtaMinutes =
      centreActiveDeliveries.length > 0
        ? Math.min(...centreActiveDeliveries.map((d) => d.estimatedMinutes))
        : null;
    const centreServedServings = state.deliveries
      .filter((d) => d.centreId === activeCentre?.id && d.status === 'Delivered')
      .reduce((s, d) => s + d.servings, 0);

    const scopedBatches =
      role === 'restaurant'
        ? restEnriched
        : role === 'events'
          ? eventScopedBatches
          : role === 'centre'
            ? nearbyCentreBatches
            : zoneActiveBatches;

    const atHubCount = areaBatches.filter(
      (b) =>
        b.stage === 'At hub' &&
        b.confirmedServings - b.allocatedServings > 0,
    ).length;

    return {
      scopedBatches: scopedBatches.slice(0, 5),
      restConfirmed,
      restExpected,
      restTotalBatches: restBatches.length,
      eventsDonatedServings,
      eventsConfirmedServings,
      eventsExpectedServings,
      eventsActiveVenues,
      eventsDirectToHubCount,
      nearbyCount: nearbyCentreBatches.length,
      centreDeliveries,
      centreArrivingServings,
      centreNextEtaMinutes,
      centreServedServings,
      driverJobs: driverJobs.slice(0, 5),
      driverActiveCount: driverJobs.filter((j) => j.status !== 'Delivered')
        .length,
      confirmedServings,
      expectedServings,
      deliveredServings,
      openRequestsCount,
      atHubCount,
      areaKitchenCount: areaRestaurants.length,
      areaCentreCount: areaCentres.length,
    };
  }, [
    state,
    referenceTimeMs,
    dietFilter,
    role,
    activeRest,
    activeCentre,
    activeDriver,
    areaRestaurants.length,
    areaCentres.length,
  ]);

  const roleShortcuts = [
    ['restaurant', t.roles.restaurant, Store],
    ['events', t.roles.events, Calendar],
    ['centre', t.roles.centre, HeartHandshake],
    ['driver', t.roles.driver, Truck],
    ['hub', t.roles.hub, Warehouse],
    ['admin', t.roles.admin, ShieldCheck],
  ] as const;

  const firstInspectableBatchId = liveData.scopedBatches[0]?.batch.id;

  const metrics = useMemo(() => {
    if (role === 'restaurant') {
      return [
        {
          label: t.landing.mobileConfirmed,
          value: liveData.restConfirmed,
          sub: t.common.servings,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.landing.mobileExpected,
          value: liveData.restExpected,
          sub: t.landing.mobilePreClose,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.roleHome.roleQueueTitle.restaurant,
          value: liveData.restTotalBatches,
          sub: t.common.active,
          onClick: () => {
            if (firstInspectableBatchId) onOpenBatchTwin(firstInspectableBatchId);
            else onOpenTab('workspace');
          },
        },
      ];
    }

    if (role === 'events') {
      return [
        {
          label: t.landing.heroBanner.eventsCardPledgedLabel,
          value: liveData.eventsConfirmedServings,
          inlineUnit: t.landing.heroBanner.eventsCardPledgedUnit,
          sub: t.landing.heroBanner.eventsCardPledgedSub,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.landing.heroBanner.eventsCardExpectedLabel,
          value: liveData.eventsExpectedServings,
          inlineUnit: t.landing.heroBanner.eventsCardExpectedUnit,
          sub: t.landing.heroBanner.eventsCardExpectedSub,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.landing.heroBanner.eventsCardRescuedLabel,
          value: liveData.eventsActiveVenues,
          inlineUnit: t.landing.heroBanner.eventsCardRescuedUnit,
          sub: t.landing.heroBanner.eventsCardRescuedSub,
          onClick: () => onOpenTab('workspace'),
        },
      ];
    }

    if (role === 'driver') {
      return [
        {
          label: t.tabs.mobileDesk,
          value: liveData.driverActiveCount,
          sub: t.common.active,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.common.completed,
          value: activeDriver?.completedDeliveries ?? 0,
          sub: t.common.meals,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.tabs.routeMap,
          value: liveData.driverJobs.length,
          sub: t.map.routesCount,
          onClick: () => onOpenTab('mapRoutes'),
        },
      ];
    }

    if (role === 'centre') {
      const nextEtaDisplay =
        liveData.centreNextEtaMinutes !== null
          ? `${liveData.centreNextEtaMinutes}m`
          : t.landing.heroBanner.centreCardDropoffStandby;
      const nextEtaUnit =
        liveData.centreNextEtaMinutes !== null
          ? t.landing.heroBanner.centreCardDropoffUnit
          : '';
      return [
        {
          label: t.landing.heroBanner.centreCardArrivingLabel,
          value: liveData.centreArrivingServings,
          inlineUnit: t.landing.heroBanner.centreCardArrivingUnit,
          sub: t.landing.heroBanner.centreCardArrivingSub,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.landing.heroBanner.centreCardDropoffLabel,
          value: liveData.centreNextEtaMinutes ?? 0,
          displayValue: nextEtaDisplay,
          inlineUnit: nextEtaUnit,
          sub:
            liveData.centreNextEtaMinutes !== null
              ? t.landing.heroBanner.centreCardDropoffSubActive
              : t.landing.heroBanner.centreCardDropoffSubIdle,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.landing.heroBanner.centreCardServedLabel,
          value: liveData.centreServedServings || liveData.deliveredServings,
          inlineUnit: t.landing.heroBanner.centreCardServedUnit,
          sub: t.landing.heroBanner.centreCardServedSub,
          onClick: () => onOpenTab('requestPool'),
        },
      ];
    }

    if (role === 'hub') {
      return [
        {
          label: t.landing.mobileConfirmed,
          value: liveData.confirmedServings,
          sub: t.landing.heroBanner.hubConfirmedSub,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.landing.mobileExpected,
          value: liveData.expectedServings,
          sub: t.landing.heroBanner.hubExpectedSub,
          onClick: () => onOpenTab('workspace'),
        },
        {
          label: t.landing.mobileServed,
          value: liveData.deliveredServings,
          sub: `${t.landing.heroBanner.hubServedSubPrefix} / ${liveData.openRequestsCount} ${t.landing.mobileOpen}`,
          onClick: () => onOpenTab('mapPool'),
        },
      ];
    }

    return [
      {
        label: t.landing.heroBanner.adminCardPoolLabel,
        value: liveData.confirmedServings,
        inlineUnit: t.landing.heroBanner.adminCardPoolUnit,
        sub: t.landing.heroBanner.adminCardPoolSub,
        onClick: () => onOpenTab('areaPool'),
      },
      {
        label: t.landing.heroBanner.adminCardNeedsLabel,
        value: liveData.openRequestsCount,
        inlineUnit: t.landing.heroBanner.adminCardNeedsUnit,
        sub: `${liveData.expectedServings} ${t.landing.heroBanner.adminCardNeedsSubPrefix}`,
        onClick: () => onOpenTab('workspace'),
      },
      {
        label: t.landing.heroBanner.adminCardServedLabel,
        value: liveData.deliveredServings,
        inlineUnit: t.landing.heroBanner.adminCardServedUnit,
        sub: t.landing.heroBanner.adminCardServedSub,
        onClick: () => onOpenTab('mapPool'),
      },
    ];
  }, [
    role,
    liveData,
    activeDriver,
    firstInspectableBatchId,
    t,
    onOpenTab,
    onOpenBatchTwin,
  ]);

  const heroSpec = useMemo(() => {
    if (role === 'hub') {
      return {
        eyebrowLeft: t.landing.heroBanner.eyebrowHubLeft,
        eyebrowRight: t.landing.heroBanner.eyebrowHubRight,
        headlineLine1: t.landing.heroBanner.hubHeadlineLine1,
        headlineLine2: t.landing.heroBanner.hubHeadlineLine2,
        subtitle: t.landing.heroBanner.hubSubtitle,
        liveText: `${liveData.confirmedServings + liveData.expectedServings} ${t.landing.heroBanner.hubLivePillSuffix}`,
        artSrc: '/assets/aistudio/hero_hub_wide.jpg',
        artAlt: t.landing.heroBanner.eyebrowHubLeft,
        ctaLabel: t.landing.heroBanner.ctaHub,
        ctaTarget: 'workspace' as OverviewTargetTab,
        ctaMode: 'hub' as const,
      };
    }
    if (role === 'driver') {
      return {
        eyebrowLeft: t.landing.heroBanner.eyebrowDriverLeft,
        eyebrowRight: t.landing.heroBanner.eyebrowDriverRight,
        headlineLine1: t.landing.heroBanner.driverHeadlineLine1,
        headlineLine2: t.landing.heroBanner.driverHeadlineLine2,
        subtitle: t.landing.heroBanner.driverSubtitle,
        liveText: t.landing.heroBanner.driverLivePill,
        artSrc: '/assets/aistudio/hero_driver_wide.jpg',
        artAlt: t.landing.heroBanner.eyebrowDriverLeft,
        ctaLabel: t.landing.heroBanner.ctaDriver,
        ctaTarget: 'workspace' as OverviewTargetTab,
        ctaMode: 'arrow' as const,
      };
    }
    if (role === 'centre') {
      return {
        eyebrowLeft: t.landing.heroBanner.eyebrowCentreLeft,
        eyebrowRight: t.landing.heroBanner.eyebrowCentreRight,
        headlineLine1: t.landing.heroBanner.centreHeadlineLine1,
        headlineLine2: t.landing.heroBanner.centreHeadlineLine2,
        subtitle: t.landing.heroBanner.centreSubtitle,
        liveText: `${state.centres.length} ${t.landing.heroBanner.centreLivePillSuffix}`,
        artSrc: '/assets/aistudio/hero_centre_art.jpg',
        artAlt: t.landing.heroBanner.eyebrowCentreLeft,
        ctaLabel: t.landing.heroBanner.ctaCentre,
        ctaTarget: 'requestPool' as OverviewTargetTab,
        ctaMode: 'plus' as const,
      };
    }
    if (role === 'events') {
      return {
        eyebrowLeft: t.landing.heroBanner.eyebrowEventsLeft,
        eyebrowRight: t.landing.heroBanner.eyebrowEventsRight,
        headlineLine1: t.landing.heroBanner.eventsHeadlineLine1,
        headlineLine2: t.landing.heroBanner.eventsHeadlineLine2,
        subtitle: t.landing.heroBanner.eventsSubtitle,
        liveText: `${liveData.eventsDonatedServings + liveData.deliveredServings} ${t.landing.heroBanner.eventsLivePillSuffix}`,
        artSrc: '/assets/aistudio/hero_events_art.jpg',
        artAlt: t.landing.heroBanner.eyebrowEventsLeft,
        ctaLabel: t.landing.heroBanner.ctaEvents,
        ctaTarget: 'workspace' as OverviewTargetTab,
        ctaMode: 'plus' as const,
      };
    }
    if (role === 'admin') {
      return {
        eyebrowLeft: t.landing.heroBanner.eyebrowAdminLeft,
        eyebrowRight: t.landing.heroBanner.eyebrowAdminRight,
        headlineLine1: t.landing.heroBanner.adminHeadlineLine1,
        headlineLine2: t.landing.heroBanner.adminHeadlineLine2,
        subtitle: t.landing.heroBanner.adminSubtitle,
        liveText: `${liveData.confirmedServings + liveData.expectedServings} ${t.landing.heroBanner.adminLivePillSuffix}`,
        artSrc: '/assets/aistudio/hero_admin_art.jpg',
        artAlt: t.landing.heroBanner.eyebrowAdminLeft,
        ctaLabel: t.landing.heroBanner.ctaAdmin,
        ctaTarget: 'workspace' as OverviewTargetTab,
        ctaMode: 'arrow' as const,
      };
    }
    return {
      eyebrowLeft: t.landing.heroBanner.eyebrowNetwork,
      eyebrowRight: t.landing.heroBanner.eyebrowImpact,
      headlineLine1: t.landing.heroBanner.headlineLine1,
      headlineLine2: t.landing.heroBanner.headlineLine2,
      subtitle: t.landing.heroBanner.subtitle,
      liveText: t.landing.heroBanner.livePill,
      artSrc: '/assets/aistudio/hero_general_art.jpg',
      artAlt: t.landing.heroBanner.eyebrowNetwork,
      ctaLabel: t.landing.heroBanner.ctaRestaurant,
      ctaTarget: 'workspace' as OverviewTargetTab,
      ctaMode: 'plus' as const,
    };
  }, [
    role,
    t,
    state.centres.length,
    liveData.confirmedServings,
    liveData.expectedServings,
    liveData.eventsDonatedServings,
    liveData.deliveredServings,
  ]);

  return (
    <div className="pb-2">
      {/* 1. VIEWPORT-FITTED EDGE-TO-EDGE HERO + DOCKED METRIC STRIP */}
      <section className="-mx-3 sm:-mx-5 lg:-mx-6 bg-[#FAF8F3] border-b border-[#EAE6DD] overflow-hidden md:min-h-[calc(100vh-53px)] flex flex-col justify-between">
        <div className="flex-1 flex flex-col justify-between bg-gradient-to-b from-[#FBFAF6] via-[#FCF9F4] to-[#FAF8F3]">
          <div className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-2.5 sm:pt-3.5 pb-1 text-center space-y-1.5">
            <div className="inline-flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em]">
              <span className="text-[#157A4C]">{heroSpec.eyebrowLeft}</span>
              <span className="text-[#9CA3AF]" aria-hidden="true">
                •
              </span>
              <span className="text-[#C26146]">{heroSpec.eyebrowRight}</span>
            </div>

            <h1 className="font-display font-bold tracking-[-0.02em] text-[#17231D] leading-[1.1] text-[1.55rem] sm:text-[2rem] lg:text-[2.35rem] xl:text-[2.6rem]">
              <span className="block">{heroSpec.headlineLine1}</span>
              <span className="block">{heroSpec.headlineLine2}</span>
            </h1>

            <p className="text-xs sm:text-sm text-[#525E58] max-w-xl mx-auto leading-snug">
              {heroSpec.subtitle}
            </p>

            <div className="pt-0.5">
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#EFF7F4] border border-[#C6E6DA] text-[11px] sm:text-xs font-semibold text-[#154334] shadow-[0_2px_6px_rgba(21,67,52,0.08)] tabular-nums">
                <span className="w-2 h-2 rounded-full bg-[#157A4C] shrink-0" />
                <span>{heroSpec.liveText}</span>
              </span>
            </div>
          </div>

          <div className="relative w-full flex-1 flex items-end -mt-1 sm:-mt-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-[#FAF8F3] to-transparent z-[1]"
            />
            <img
              src={heroSpec.artSrc}
              alt={heroSpec.artAlt}
              referrerPolicy="no-referrer"
              className={`w-full block select-none pointer-events-none ${
                role === 'admin'
                  ? 'h-auto md:max-h-[calc(100vh-268px)] object-cover object-[center_48%]'
                  : 'h-auto md:max-h-[calc(100vh-268px)] object-cover object-bottom'
              }`}
            />
          </div>
        </div>

        {/* Dynamic Metric Cards & Primary Action CTA */}
        <div className="bg-[#FAF8F3] border-t border-[#EAE6DD]/70 px-3 sm:px-5 lg:px-6 py-2.5">
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.15fr)_auto] gap-2.5 sm:gap-3 items-stretch">
            {metrics.map((m, idx) => {
              const cardItem = m as {
                label: string;
                value: number;
                displayValue?: string;
                inlineUnit?: string;
                sub: string;
                onClick: () => void;
              };
              const CardIcon =
                idx === 0
                  ? role === 'centre' || role === 'events' || role === 'admin'
                    ? UtensilsCrossed
                    : CheckCircle2
                  : idx === 1
                    ? role === 'centre'
                      ? Truck
                      : Clock
                    : role === 'driver'
                      ? MapIcon
                      : role === 'events'
                        ? Building2
                        : role === 'centre' || role === 'admin'
                          ? HeartHandshake
                          : Users;
              const hideStatusPill =
                role === 'centre' || role === 'events' || role === 'admin';
              const badgeText = hideStatusPill
                ? null
                : idx === 0
                  ? cardItem.value === 0
                    ? t.landing.heroBanner.badgeZero
                    : t.common.active
                  : idx === 2
                    ? role === 'hub'
                      ? `${liveData.atHubCount} ${t.landing.heroBanner.hubAwaitDispatch}`
                      : cardItem.value > 0
                        ? t.common.active
                        : t.landing.heroBanner.badgeIdle
                    : null;

              return (
                <button
                  key={cardItem.label}
                  type="button"
                  onClick={cardItem.onClick}
                  className="min-w-0 bg-white border border-[#EAE6DD] hover:border-[#139A78]/50 rounded-xl px-3.5 py-2.5 text-left shadow-[0_1px_2px_rgba(23,35,29,0.04)] transition-all cursor-pointer flex flex-col justify-between gap-1"
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2A2F38] min-w-0">
                    <CardIcon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        idx === 1 && role !== 'centre' && role !== 'admin'
                          ? 'text-[#D85840]'
                          : 'text-[#157A4C]'
                      }`}
                    />
                    <span className="truncate">{cardItem.label}</span>
                  </div>

                  <div className="flex items-end justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        <span
                          className={`font-mono text-xl sm:text-2xl font-bold leading-none tabular-nums ${
                            idx === 1 && role !== 'centre' && role !== 'admin'
                              ? 'text-[#D85840]'
                              : role === 'centre' || role === 'events' || role === 'admin'
                                ? 'text-[#17231D]'
                                : 'text-[#157A4C]'
                          }`}
                        >
                          {cardItem.displayValue ?? cardItem.value.toLocaleString()}
                        </span>
                        {cardItem.inlineUnit && (
                          <span className="text-sm font-semibold text-[#2A2F38] truncate">
                            {cardItem.inlineUnit}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#66756D] mt-1 truncate">
                        {cardItem.sub}
                      </div>
                    </div>

                    {badgeText && (
                      <span
                        title={badgeText}
                        className="px-2 py-0.5 rounded-full bg-[#F5F1E9] border border-[#EAE6DD] text-[10px] font-semibold text-[#4C5D54] max-w-[135px] truncate shrink-0 tabular-nums"
                      >
                        {badgeText}
                      </span>
                    )}

                    {idx === 1 && role === 'driver' && cardItem.value > 0 && (
                      <CheckCircle2 className="w-4 h-4 text-[#157A4C] shrink-0" />
                    )}
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onOpenTab(heroSpec.ctaTarget)}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#157A4C] hover:bg-[#11633E] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {heroSpec.ctaMode === 'hub' ? (
                <>
                  <Warehouse className="w-4 h-4 shrink-0" />
                  <span>{heroSpec.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </>
              ) : heroSpec.ctaMode === 'arrow' ? (
                <>
                  <span>{heroSpec.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{heroSpec.ctaLabel}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 3. LIVE ROLE QUEUE & WORKFLOWS */}
      <section className="-mx-3 sm:-mx-5 lg:-mx-6 px-3 sm:px-5 lg:px-6 pt-5 md:pt-6">
        <div className="editorial-card p-4 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left 7 cols: Live Queue */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#17231D]">
                  {t.roleHome.roleQueueTitle[role]}
                </h2>
                <p className="text-xs text-[#66756D]">
                  {t.roleHome.roleQueueSub[role]}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {role !== 'driver' && (
                  <div className="flex items-center p-0.5 rounded-lg bg-[#F5F1E9] border border-[#EAE6DD] text-[11px] font-semibold">
                    {(
                      [
                        ['all', t.common.all],
                        ['veg', t.common.veg],
                        ['non-veg', t.common.nonVeg],
                      ] as const
                    ).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setDietFilter(val)}
                        className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                          dietFilter === val
                            ? 'bg-white text-[#17231D] shadow-xs'
                            : 'text-[#66756D] hover:text-[#17231D]'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}

                {isCoordinator && (
                  <button
                    type="button"
                    onClick={onRunEveningSim}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#EA6C53] text-white hover:bg-[#D85840] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{t.common.runEveningSim}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-[#EFEAE0] border-y border-[#EFEAE0]">
              {role === 'driver' ? (
                liveData.driverJobs.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#66756D]">
                    {t.roleHome.noQueueItems}
                  </div>
                ) : (
                  liveData.driverJobs.map((job) => (
                    <div
                      key={job.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-[11px] font-mono text-[#66756D]">
                          <span className="font-bold text-[#154334]">{job.id}</span>
                          <span>·</span>
                          <span>{localizeJobStatus(job.status, lang)}</span>
                          <span>·</span>
                          <span className="tabular-nums">{job.estimatedMinutes}m</span>
                        </div>
                        <div className="text-xs sm:text-sm font-semibold text-[#17231D] truncate">
                          {job.restaurantName} → {job.centreName}
                        </div>
                        <div className="text-[11px] sm:text-xs text-[#66756D] tabular-nums">
                          {job.servings} {t.common.servings} · {job.estimatedDistanceKm} km
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenTab('workspace')}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DCECE5] bg-[#EFF7F4] hover:bg-[#DCECE5] text-xs font-semibold text-[#154334] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Truck className="w-3.5 h-3.5 text-[#139A78]" />
                        <span>{t.roleHome.openDeskBtn}</span>
                      </button>
                    </div>
                  ))
                )
              ) : liveData.scopedBatches.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#66756D]">
                  {t.roleHome.noQueueItems}
                </div>
              ) : (
                liveData.scopedBatches.map(({ batch, spoilage }) => (
                  <div
                    key={batch.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#66756D]">
                        <span className="font-bold text-[#154334]">{batch.id}</span>
                        <span>·</span>
                        <span>{localizeStage(batch.stage, lang)}</span>
                        <span>·</span>
                        <span className="tabular-nums">{spoilage.tempC}°C</span>
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-[#17231D] truncate">
                        {batch.restaurantName}{' '}
                        <span className="font-normal text-[#66756D]">
                          — {batch.dishSummary}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 text-[11px] sm:text-xs tabular-nums">
                        <StatusIndicator status={spoilage.status} compact />
                        <span className="text-[#66756D]">
                          {batch.confirmedServings || batch.expectedServings}{' '}
                          {t.common.servShort} · {t.common.safeLeft}{' '}
                          {spoilage.safeTimeLeftMinutes}m
                        </span>
                      </div>
                    </div>

                    {role === 'centre' ? (
                      <button
                        type="button"
                        onClick={() => onOpenTab('requestPool')}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DCECE5] bg-[#EFF7F4] hover:bg-[#DCECE5] text-xs font-semibold text-[#154334] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <HeartHandshake className="w-3.5 h-3.5 text-[#139A78]" />
                        <span>{t.extras.navRequestPool}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenBatchTwin(batch.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#EAE6DD] bg-white hover:border-[#154334] hover:bg-[#EFF7F4] text-xs font-semibold text-[#154334] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Box className="w-3.5 h-3.5 text-[#139A78]" />
                        <span>{t.common.inspect3d}</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right 5 cols: Focused Role Workflows */}
          <div className="lg:col-span-5 space-y-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#17231D]">
                {t.roleHome.roleActionTitle[role]}
              </h2>
              <p className="text-xs text-[#66756D] mt-0.5">
                {t.roleHome.roleActionSub[role]}
              </p>
            </div>

            {role === 'admin' ? (
              <div className="space-y-2">
                {roleShortcuts.map(([r, label, Icon]) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onSelectRole(r)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#EAE6DD] bg-[#FAF8F3] hover:bg-[#EFF7F4] hover:border-[#139A78] text-xs font-semibold text-[#17231D] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-[#139A78]" />
                      <span>{label}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#66756D]" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenTab('workspace')}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#154334] hover:bg-[#0E3125] text-white text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span>{t.tabs.deskByRole[role]}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {role === 'restaurant' && (
                  <button
                    type="button"
                    onClick={() => onOpenTab('prepVoice')}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-[#DCECE5] bg-[#EFF7F4] hover:bg-[#DCECE5] text-xs font-semibold text-[#154334] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Mic className="w-4 h-4 text-[#139A78]" />
                      <span>{t.extras.tabPrepVoice}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {role === 'centre' && (
                  <button
                    type="button"
                    onClick={() => onOpenTab('requestPool')}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-[#DCECE5] bg-[#EFF7F4] hover:bg-[#DCECE5] text-xs font-semibold text-[#154334] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <PlusCircle className="w-4 h-4 text-[#139A78]" />
                      <span>{t.extras.navRequestPool}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}

                {(role === 'driver' || role === 'hub') && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenTab(role === 'driver' ? 'mapRoutes' : 'mapPool')
                    }
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-[#EAE6DD] bg-white hover:bg-[#FAF8F3] text-xs font-semibold text-[#17231D] flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <MapIcon className="w-4 h-4 text-[#139A78]" />
                      <span>
                        {role === 'driver' ? t.tabs.routeMap : t.tabs.hubMap}
                      </span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#66756D]" />
                  </button>
                )}
              </div>
            )}

            {role === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  runAutoMatching();
                  onOpenTab('mapPool');
                }}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-[#139A78] bg-white hover:bg-[#EFF7F4] text-[#154334] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <GitBranch className="w-4 h-4 text-[#139A78]" />
                <span>{t.landing.runSmartAcross}</span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
