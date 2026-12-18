import type { KitchenHistoryRow, Language } from '../types';

export interface IndianCalendarContext {
  day: string;
  weekdayIndex: number; // 0=Mon..6=Sun
  weekdayName: string;
  isWeekend: boolean;
  isHoliday: boolean;
  festivalName: string | null;
  festivalType: 'major-festival' | 'regional-observance' | 'weekend' | 'weekday';
  eventScaleSuggested: number;
  calendarMultiplier: number;
  seasonTag: string;
  advisorySummary: string;
}

interface FestivalSpec {
  name: Record<Language, string>;
  type: 'major-festival' | 'regional-observance';
  isHoliday: boolean;
  eventScale: number;
  footfallBoost: number;
}

// Curated Indian & Karnataka public calendar events (2025–2027)
const INDIAN_CALENDAR_EVENTS: Record<string, FestivalSpec> = {
  '2025-12-25': {
    name: { en: 'Christmas', hi: 'क्रिसमस', kn: 'ಕ್ರಿಸ್‌ಮಸ್' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.3,
    footfallBoost: 1.24,
  },
  '2026-01-01': {
    name: { en: 'New Year Day', hi: 'नव वर्ष दिवस', kn: 'ಹೊಸ ವರ್ಷದ ದಿನ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.35,
    footfallBoost: 1.28,
  },
  '2026-01-15': {
    name: { en: 'Makar Sankranti', hi: 'मकर संक्रांति', kn: 'ಮಕರ ಸಂಕ್ರಾಂತಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.3,
    footfallBoost: 1.22,
  },
  '2026-01-26': {
    name: { en: 'Republic Day', hi: 'गणतंत्र दिवस', kn: 'ಗಣರಾಜ್ಯೋತ್ಸವ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.25,
    footfallBoost: 1.18,
  },
  '2026-02-15': {
    name: { en: 'Maha Shivaratri', hi: 'महाशिवरात्रि', kn: 'ಮಹಾ ಶಿವರಾತ್ರಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.2,
    footfallBoost: 1.12,
  },
  '2026-03-04': {
    name: { en: 'Holi', hi: 'होली', kn: 'ಹೋಳಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.3,
    footfallBoost: 1.2,
  },
  '2026-03-19': {
    name: { en: 'Ugadi (Karnataka New Year)', hi: 'उगादि', kn: 'ಯುಗಾದಿ ಹಬ್ಬ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.35,
    footfallBoost: 1.28,
  },
  '2026-03-27': {
    name: { en: 'Sri Rama Navami', hi: 'श्री राम नवमी', kn: 'ಶ್ರೀ ರಾಮ ನವಮಿ' },
    type: 'regional-observance',
    isHoliday: false,
    eventScale: 1.2,
    footfallBoost: 1.15,
  },
  '2026-04-14': {
    name: { en: 'Dr. Ambedkar Jayanti / Vishu', hi: 'अंबेडकर जयंती', kn: 'ಅಂಬೇಡ್ಕರ್ ಜಯಂತಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.2,
    footfallBoost: 1.15,
  },
  '2026-04-20': {
    name: { en: 'Basava Jayanti / Akshaya Tritiya', hi: 'बसवा जयंती', kn: 'ಬಸವ ಜಯಂತಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.25,
    footfallBoost: 1.18,
  },
  '2026-05-01': {
    name: { en: 'May Day', hi: 'मई दिवस', kn: 'ಕಾರ್ಮಿಕ ದಿನ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.2,
    footfallBoost: 1.14,
  },
  '2026-08-15': {
    name: { en: 'Independence Day', hi: 'स्वतंत्रता दिवस', kn: 'ಸ್ವಾತಂತ್ರ್ಯ ದಿನಾಚರಣೆ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.3,
    footfallBoost: 1.22,
  },
  '2026-08-26': {
    name: { en: 'Varamahalakshmi / Raksha Bandhan', hi: 'रक्षा बंधन', kn: 'ವರಮಹಾಲಕ್ಷ್ಮಿ / ರಕ್ಷಾ ಬಂಧನ' },
    type: 'major-festival',
    isHoliday: false,
    eventScale: 1.25,
    footfallBoost: 1.18,
  },
  '2026-09-04': {
    name: { en: 'Sri Krishna Janmashtami', hi: 'जन्माष्टमी', kn: 'ಕೃಷ್ಣ ಜನ್ಮಾಷ್ಟಮಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.25,
    footfallBoost: 1.18,
  },
  '2026-09-14': {
    name: { en: 'Ganesh Chaturthi', hi: 'गणेश चतुर्थी', kn: 'ಗಣೇಶ ಚತುರ್ಥಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.35,
    footfallBoost: 1.28,
  },
  '2026-10-02': {
    name: { en: 'Gandhi Jayanti', hi: 'गांधी जयंती', kn: 'ಗಾಂಧಿ ಜಯಂತಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.2,
    footfallBoost: 1.14,
  },
  '2026-10-19': {
    name: { en: 'Mahanavami / Ayudha Puja', hi: 'महानवमी / आयुध पूजा', kn: 'ಮಹಾನವಮಿ / ಆಯುಧ ಪೂಜೆ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.35,
    footfallBoost: 1.3,
  },
  '2026-10-20': {
    name: { en: 'Vijayadashami (Dasara)', hi: 'विजयादशमी (दशहरा)', kn: 'ವಿಜಯದಶಮಿ (ದಸರಾ)' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.35,
    footfallBoost: 1.3,
  },
  '2026-11-01': {
    name: { en: 'Karnataka Rajyotsava', hi: 'कर्नाटक राज्योत्सव', kn: 'ಕರ್ನಾಟಕ ರಾಜ್ಯೋತ್ಸವ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.3,
    footfallBoost: 1.24,
  },
  '2026-11-08': {
    name: { en: 'Naraka Chaturdashi (Deepavali)', hi: 'नरक चतुर्दशी (दीपावली)', kn: 'ನರಕ ಚತುರ್ದಶಿ (ದೀಪಾವಳಿ)' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.35,
    footfallBoost: 1.32,
  },
  '2026-11-10': {
    name: { en: 'Balipadyami (Deepavali)', hi: 'बलिप्रतिपदा (दीपावली)', kn: 'ಬಲಿಪಾಡ್ಯಮಿ (ದೀಪಾವಳಿ)' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.35,
    footfallBoost: 1.28,
  },
  '2026-11-24': {
    name: { en: 'Kartik Purnima / Guru Nanak Jayanti', hi: 'कार्तिक पूर्णिमा', kn: 'ಕಾರ್ತಿಕ ಪೂರ್ಣಿಮೆ' },
    type: 'regional-observance',
    isHoliday: true,
    eventScale: 1.2,
    footfallBoost: 1.15,
  },
  '2026-12-03': {
    name: { en: 'Kanakadasa Jayanti', hi: 'कनकदास जयंती', kn: 'ಕನಕದಾಸ ಜಯಂತಿ' },
    type: 'regional-observance',
    isHoliday: true,
    eventScale: 1.15,
    footfallBoost: 1.1,
  },
  '2026-12-16': {
    name: { en: 'Dhanurmasa Begin (Early Temple Rush)', hi: 'धनुर्मास प्रारंभ', kn: 'ಧನುರ್ಮಾಸ ಆರಂಭ' },
    type: 'regional-observance',
    isHoliday: false,
    eventScale: 1.15,
    footfallBoost: 1.1,
  },
  '2026-12-17': {
    name: { en: 'Margashira Krishna Saptami · Dhanurmasa', hi: 'मार्गशीर्ष धनुर्मास सप्ताह', kn: 'ಮಾರ್ಗಶಿರ ಧನುರ್ಮಾಸ' },
    type: 'regional-observance',
    isHoliday: false,
    eventScale: 1.1,
    footfallBoost: 1.07,
  },
  '2026-12-18': {
    name: { en: 'Dhanurmasa Friday Temple Eve', hi: 'धनुर्मास शुक्रवार', kn: 'ಧನುರ್ಮಾಸ ಶುಕ್ರವಾರ' },
    type: 'regional-observance',
    isHoliday: false,
    eventScale: 1.15,
    footfallBoost: 1.12,
  },
  '2026-12-20': {
    name: { en: 'Vaikuntha Ekadashi / Sunday Feast', hi: 'वैकुंठ एकादशी', kn: 'ವೈಕುಂಠ ಏಕಾದಶಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.3,
    footfallBoost: 1.24,
  },
  '2026-12-25': {
    name: { en: 'Christmas Day', hi: 'क्रिसमस दिवस', kn: 'ಕ್ರಿಸ್‌ಮಸ್ ದಿನ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.3,
    footfallBoost: 1.25,
  },
  '2027-01-01': {
    name: { en: 'New Year Day', hi: 'नव वर्ष दिवस', kn: 'ಹೊಸ ವರ್ಷದ ದಿನ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.35,
    footfallBoost: 1.26,
  },
  '2027-01-15': {
    name: { en: 'Makar Sankranti', hi: 'मकर संक्रांति', kn: 'ಮಕರ ಸಂಕ್ರಾಂತಿ' },
    type: 'major-festival',
    isHoliday: true,
    eventScale: 1.3,
    footfallBoost: 1.22,
  },
};

const WEEKDAY_NAMES: Record<Language, string[]> = {
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  hi: ['सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार', 'रविवार'],
  kn: ['ಸೋಮವಾರ', 'ಮಂಗಳವಾರ', 'ಬುಧವಾರ', 'ಗುರುವಾರ', 'ಶುಕ್ರವಾರ', 'ಶನಿವಾರ', 'ರವಿವಾರ'],
};

function getSeasonTag(monthIndex0: number, lang: Language): string {
  if (monthIndex0 >= 5 && monthIndex0 <= 8) {
    return lang === 'hi'
      ? 'दक्षिण-पश्चिम मानसून (बेंगलुरु)'
      : lang === 'kn'
        ? 'ನೈಋತ್ಯ ಮಾನ್ಸೂನ್ (ಬೆಂಗಳೂರು)'
        : 'SW Monsoon (Bengaluru)';
  }
  if (monthIndex0 >= 9 && monthIndex0 <= 11) {
    return lang === 'hi'
      ? 'त्योहार एवं उत्तर-पूर्व वर्षा ऋतु'
      : lang === 'kn'
        ? 'ಹಬ್ಬ ಮತ್ತು ಈಶಾನ್ಯ ಮಳೆ ಋತು'
        : 'Festive & NE Monsoon';
  }
  if (monthIndex0 === 0 || monthIndex0 === 1) {
    return lang === 'hi'
      ? 'सुखद शीतकालीन शाम'
      : lang === 'kn'
        ? 'ಚಳಿಗಾಲದ ಸಂಜೆ'
        : 'Cool Winter Evening';
  }
  return lang === 'hi'
    ? 'ग्रीष्मकालीन भोजन मांग'
    : lang === 'kn'
      ? 'ಬೇಸಿಗೆ ಸಂಜೆ ಬೇಡಿಕೆ'
      : 'Summer Peak Dining';
}

export function getIndianCalendarContext(
  dayIso: string,
  lang: Language = 'en',
): IndianCalendarContext {
  const safeIso = /^\d{4}-\d{2}-\d{2}$/.test(dayIso)
    ? dayIso
    : new Date().toISOString().slice(0, 10);
  const dt = new Date(`${safeIso}T00:00:00Z`);
  const utcDay = dt.getUTCDay(); // 0=Sun..6=Sat
  const weekdayIndex = (utcDay + 6) % 7; // 0=Mon..6=Sun
  const weekdayName = WEEKDAY_NAMES[lang][weekdayIndex];
  const isWeekend = weekdayIndex >= 5; // Sat / Sun
  const monthIndex0 = dt.getUTCMonth();
  const dayOfMonth = dt.getUTCDate();
  const festival = INDIAN_CALENDAR_EVENTS[safeIso];

  // Recurring Indian dining pulse (Fri evening + weekend + salary week 1..5)
  const salaryWeekBoost = dayOfMonth <= 5 ? 1.06 : 1.0;
  const weekdayFactor =
    weekdayIndex === 5
      ? 1.18
      : weekdayIndex === 6
        ? 1.22
        : weekdayIndex === 4
          ? 1.1
          : weekdayIndex === 0
            ? 0.94
            : 1.0;

  const isHoliday = Boolean(festival?.isHoliday || weekdayIndex === 6);
  const eventScaleSuggested = festival
    ? festival.eventScale
    : weekdayIndex === 5 || weekdayIndex === 6
      ? 1.2
      : weekdayIndex === 4
        ? 1.1
        : 1.0;

  const calendarMultiplier = Number(
    ((festival ? festival.footfallBoost : weekdayFactor) * salaryWeekBoost).toFixed(2),
  );
  const festivalName = festival ? festival.name[lang] : null;
  const festivalType = festival
    ? festival.type
    : isWeekend
      ? 'weekend'
      : 'weekday';
  const seasonTag = getSeasonTag(monthIndex0, lang);

  let advisorySummary: string;
  if (festivalName) {
    advisorySummary =
      lang === 'hi'
        ? `${festivalName} · ${weekdayName} (अपेक्षित अतिरिक्त मांग ${Math.round((calendarMultiplier - 1) * 100)}%)`
        : lang === 'kn'
          ? `${festivalName} · ${weekdayName} (ನಿರೀಕ್ಷಿತ ಬೇಡಿಕೆ +${Math.round((calendarMultiplier - 1) * 100)}%)`
          : `${festivalName} · ${weekdayName} (Calendar demand +${Math.round((calendarMultiplier - 1) * 100)}%)`;
  } else if (isWeekend) {
    advisorySummary =
      lang === 'hi'
        ? `सप्ताहांत (${weekdayName}) · पारिवारिक भोजन भीड़ अधिक रहने की संभावना`
        : lang === 'kn'
          ? `ವಾರಾಂತ್ಯ (${weekdayName}) · ಕುಟುಂಬ ಊಟದ ಜನಸಂದಣಿ ಹೆಚ್ಚು`
          : `Weekend (${weekdayName}) · Higher family & temple corridor footfall`;
  } else {
    advisorySummary =
      lang === 'hi'
        ? `${weekdayName} · नियमित कार्यदिवस पैटर्न`
        : lang === 'kn'
          ? `${weekdayName} · ಸಾಮಾನ್ಯ ವಾರದ ದಿನದ ವೇಳಾಪಟ್ಟಿ`
          : `${weekdayName} · Regular weekday dining pattern`;
  }

  return {
    day: safeIso,
    weekdayIndex,
    weekdayName,
    isWeekend,
    isHoliday,
    festivalName,
    festivalType,
    eventScaleSuggested,
    calendarMultiplier,
    seasonTag,
    advisorySummary,
  };
}

export interface SmartFootfallAnalysis {
  estimatedFootfall: number;
  plannedSuggested: number;
  baselineWeekdayFootfall: number;
  overallAvgFootfall: number;
  rainImpactPct: number;
  calendarImpactPct: number;
  sameWeekdayCount: number;
  rainyHistoryCount: number;
  calendar: IndianCalendarContext;
  explanation: string;
}

export function computeSmartFootfallEstimate(
  history: KitchenHistoryRow[],
  dayIso: string,
  rainMm: number,
  lang: Language = 'en',
): SmartFootfallAnalysis {
  const cal = getIndianCalendarContext(dayIso, lang);

  if (history.length === 0) {
    const base = 185;
    const rainPenalty = rainMm >= 12 ? 0.84 : rainMm >= 4 ? 0.92 : rainMm > 0 ? 0.97 : 1.0;
    const est = Math.round(base * cal.calendarMultiplier * rainPenalty);
    return {
      estimatedFootfall: est,
      plannedSuggested: Math.round(est * 1.06),
      baselineWeekdayFootfall: base,
      overallAvgFootfall: base,
      rainImpactPct: Math.round((rainPenalty - 1) * 100),
      calendarImpactPct: Math.round((cal.calendarMultiplier - 1) * 100),
      sameWeekdayCount: 0,
      rainyHistoryCount: 0,
      calendar: cal,
      explanation: cal.advisorySummary,
    };
  }

  const avgFootfall =
    history.reduce((s, r) => s + r.footfall, 0) / history.length;

  const sameWeekdayRows = history.filter((r) => {
    const dt = new Date(`${r.day}T00:00:00Z`);
    return (dt.getUTCDay() + 6) % 7 === cal.weekdayIndex;
  });

  const baselineWeekdayFootfall =
    sameWeekdayRows.length > 0
      ? sameWeekdayRows.reduce((s, r) => s + r.footfall, 0) / sameWeekdayRows.length
      : avgFootfall;

  // Empirical rain sensitivity learned from this restaurant's own past data
  const dryRows = history.filter((r) => r.rain_mm <= 0.5);
  const rainyRows = history.filter((r) => r.rain_mm >= 4);
  const dryMean = dryRows.length
    ? dryRows.reduce((s, r) => s + r.footfall, 0) / dryRows.length
    : avgFootfall;
  const rainyMean = rainyRows.length
    ? rainyRows.reduce((s, r) => s + r.footfall, 0) / rainyRows.length
    : dryMean * 0.9;

  const empiricalRainDropRatio =
    dryMean > 0 ? Math.max(0.74, Math.min(1.02, rainyMean / dryMean)) : 0.9;

  let rainFactor = 1.0;
  if (rainMm >= 12) {
    rainFactor = Math.min(0.86, empiricalRainDropRatio);
  } else if (rainMm >= 4) {
    rainFactor = (1 + empiricalRainDropRatio) / 2;
  } else if (rainMm > 0) {
    rainFactor = 0.97;
  }

  // Since sameWeekdayRows already reflect weekday demand, only apply incremental festival/holiday delta beyond normal weekday
  const pureFestivalBoost =
    cal.festivalName && sameWeekdayRows.length > 0
      ? Math.max(1.0, cal.calendarMultiplier / 1.08)
      : sameWeekdayRows.length > 0
        ? cal.isHoliday && !cal.isWeekend
          ? 1.12
          : 1.0
        : cal.calendarMultiplier;

  const estimatedFootfall = Math.max(
    20,
    Math.round(baselineWeekdayFootfall * pureFestivalBoost * rainFactor),
  );

  // Empirical conversion ratio (consumed / footfall) from restaurant's own history
  const totalFootfall = history.reduce((s, r) => s + r.footfall, 0);
  const totalConsumed = history.reduce((s, r) => s + r.consumed, 0);
  const mealPerVisitor = totalFootfall > 0 ? Math.min(1.15, Math.max(0.78, totalConsumed / totalFootfall)) : 0.92;
  const plannedSuggested = Math.max(
    30,
    Math.round(estimatedFootfall * mealPerVisitor * 1.05),
  );

  const rainImpactPct = Math.round((rainFactor - 1) * 100);
  const calendarImpactPct = Math.round((pureFestivalBoost - 1) * 100);

  const explanation =
    lang === 'hi'
      ? `${sameWeekdayRows.length} पिछले ${cal.weekdayName} के औसत (${Math.round(baselineWeekdayFootfall)} आगंतुक) + वर्षा प्रभाव (${rainImpactPct}%) + भारतीय पंचांग (${calendarImpactPct >= 0 ? `+${calendarImpactPct}` : calendarImpactPct}%) के आधार पर।`
      : lang === 'kn'
        ? `ಹಿಂದಿನ ${sameWeekdayRows.length} ${cal.weekdayName} ಸರಾಸರಿ (${Math.round(baselineWeekdayFootfall)} ಜನರು) + ಮಳೆ ಪರಿಣಾಮ (${rainImpactPct}%) + ಭಾರತೀಯ ಕ್ಯಾಲೆಂಡರ್ (${calendarImpactPct >= 0 ? `+${calendarImpactPct}` : calendarImpactPct}%) ಆಧಾರದ ಮೇಲೆ.`
        : `Based on ${sameWeekdayRows.length} past ${cal.weekdayName}s (avg ${Math.round(baselineWeekdayFootfall)} visitors), ${rainMm}mm rain impact (${rainImpactPct}%), & Indian calendar (${calendarImpactPct >= 0 ? `+${calendarImpactPct}` : calendarImpactPct}%).`;

  return {
    estimatedFootfall,
    plannedSuggested,
    baselineWeekdayFootfall: Math.round(baselineWeekdayFootfall),
    overallAvgFootfall: Math.round(avgFootfall),
    rainImpactPct,
    calendarImpactPct,
    sameWeekdayCount: sameWeekdayRows.length,
    rainyHistoryCount: rainyRows.length,
    calendar: cal,
    explanation,
  };
}
