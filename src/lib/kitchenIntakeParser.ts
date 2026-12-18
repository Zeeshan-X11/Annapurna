import type { IntakeDraft, Language } from '../types';

export const INTAKE_FIELDS: Array<keyof IntakeDraft> = [
  'day',
  'prepared',
  'consumed',
  'footfall',
  'rain_mm',
  'event_scale',
  'holiday',
];

const QUESTIONS_BY_LANG: Record<Language, Record<keyof IntakeDraft | 'done', string>> = {
  en: {
    day: 'Namaste! Let us log your kitchen record — which completed day is this for, like yesterday or a date?',
    prepared: 'Bahut badhiya! Roughly how many meal plates did your kitchen prepare that day?',
    consumed: 'Got it! And out of those, how many meals were actually served or consumed?',
    footfall: 'Thank you! How many guests or customers visited for dining that day?',
    rain_mm: 'And how was the weather — any rain in mm, or was it dry with no rain?',
    event_scale: 'Was it a normal day (1), or a festival or event rush like 1.2 or 1.35?',
    holiday: 'Last quick question — was that day a public holiday or festival? Say yes or no.',
    done: 'Shabash! All 7 details are ready. Review your draft below and tap Save Record to History.',
  },
  hi: {
    day: 'नमस्ते जी! चलिए आपकी रसोई का हिसाब लिखते हैं — बताइए, कल या किस दिन का रिकॉर्ड जोड़ना है?',
    prepared: 'बहुत बढ़िया जी! उस दिन आपकी रसोई में कुल कितनी थालियाँ या भोजन तैयार हुए थे?',
    consumed: 'जी ठीक है! और उनमें से कितने भोजन असल में परोसे या खाए गए थे?',
    footfall: 'धन्यवाद जी! उस दिन खाना खाने कुल कितने ग्राहक या लोग आए थे?',
    rain_mm: 'और मौसम कैसा था जी — उस दिन बारिश कितनी एमएम हुई, या सूखा दिन था?',
    event_scale: 'क्या वह सामान्य दिन (1) था, या कोई त्योहार/इवेंट की भीड़ जैसे 1.2 थी?',
    holiday: 'बस एक आखिरी बात जी — क्या उस दिन छुट्टी या त्योहार था? हाँ या नहीं बताइए।',
    done: 'बहुत बढ़िया, पूरे 7 विवरण मिल गए! नीचे जांच लें और इतिहास में सहेजें दबाएँ।',
  },
  kn: {
    day: 'ನಮಸ್ಕಾರ ಅಣ್ಣಾ! ಬನ್ನಿ ಅಡುಗೆಮನೆಯ ಲೆಕ್ಕ ಬರೆಯೋಣ — ನಿನ್ನೆ ಅಥವಾ ಯಾವ ದಿನದ ದಾಖಲೆ ಬೇಕು ಹೇಳಿ?',
    prepared: 'ತುಂಬಾ ಒಳ್ಳೆಯದು! ಆ ದಿನ ನಿಮ್ಮ ಅಡುಗೆಮನೆಯಲ್ಲಿ ಒಟ್ಟು ಎಷ್ಟು ಊಟಗಳನ್ನು ತಯಾರಿಸಲಾಗಿತ್ತು?',
    consumed: 'ಸರಿ ಅಣ್ಣಾ! ಅದರಲ್ಲಿ ಎಷ್ಟು ಊಟಗಳು ನಿಜವಾಗಿ ಬಡಿಸಲ್ಪಟ್ಟವು ಅಥವಾ ಖರ್ಚಾದವು?',
    footfall: 'ಧನ್ಯವಾದಗಳು! ಆ ದಿನ ಊಟಕ್ಕೆ ಅಂದಾಜು ಎಷ್ಟು ಜನರು ಬಂದಿದ್ದರು?',
    rain_mm: 'ಆ ದಿನ ಹವಾಮಾನ ಹೇಗಿತ್ತು — ಎಷ್ಟು ಮಿ.ಮೀ ಮಳೆ ಆಯಿತು, ಅಥವಾ ಮಳೆ ಇರಲಿಲ್ಲವಾ?',
    event_scale: 'ಅದು ಸಾಮಾನ್ಯ ದಿನವಾಗಿತ್ತಾ (1), ಅಥವಾ ಹಬ್ಬ/ಕಾರ್ಯಕ್ರಮದ ಜನಸಂದಣಿ 1.2 ತರಹ ಇತ್ತಾ?',
    holiday: 'ಕೊನೆಯ ಪ್ರಶ್ನೆ ಅಣ್ಣಾ — ಆ ದಿನ ರಜೆ ಅಥವಾ ಹಬ್ಬ ಇತ್ತೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಅಂತ ಹೇಳಿ.',
    done: 'ಅದ್ಭುತ! ಎಲ್ಲಾ 7 ವಿವರಗಳು ಸಿದ್ಧವಾಗಿವೆ. ಕೆಳಗೆ ಪರಿಶೀಲಿಸಿ ಇತಿಹಾಸದಲ್ಲಿ ಉಳಿಸಿ ಒತ್ತಿರಿ.',
  },
};

export function getNextIntakeField(draft: IntakeDraft): keyof IntakeDraft | null {
  return INTAKE_FIELDS.find((k) => draft[k] === undefined) ?? null;
}

export function getIntakeQuestion(draft: IntakeDraft, lang: Language): string {
  const next = getNextIntakeField(draft);
  return QUESTIONS_BY_LANG[lang][next ?? 'done'];
}

export function getVoicePromptList(lang: Language): string[] {
  const q = QUESTIONS_BY_LANG[lang];
  return [q.day, q.prepared, q.consumed, q.footfall, q.rain_mm, q.event_scale, q.holiday, q.done];
}

function normalizeUnicodeDigits(input: string): string {
  // Convert Devanagari (0966-096F) & Kannada (0CE6-0CEF) digits to ASCII 0-9
  return input
    .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
    .replace(/[\u0CE6-\u0CEF]/g, (ch) => String(ch.charCodeAt(0) - 0x0CE6))
    .toLowerCase()
    .trim();
}

function toIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseIntakeUtterance(
  text: string,
  draft: IntakeDraft,
  today = new Date(),
): { updates: Partial<IntakeDraft>; errors: string[] } {
  const t = normalizeUnicodeDigits(text);
  const updates: Partial<IntakeDraft> = {};
  const errors: string[] = [];
  let recognized = false;

  if (/\bkg\b|kilogram|किलो|ಕೆಜಿ/i.test(t)) {
    return {
      updates: {},
      errors: ['Use meal portion counts rather than kg; portions cannot be guessed from weight.'],
    };
  }

  const withoutDates = t.replace(/\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}/g, '');
  if (/\d\s*(?:-|–|\bto\b)\s*\d|\b(?:about|around|approx|approximately|lagbhag)\b/.test(withoutDates)) {
    return {
      updates: {},
      errors: ['Please provide one exact number per field rather than a range or approximation.'],
    };
  }
  if (/\b(?:not|did not|didn't)\s+(?:prepare|prepared|cook|cooked|serve|served|consume|consumed)\b/.test(t)) {
    return {
      updates: {},
      errors: ['Quantity is negated. Please clarify the actual numeric meal count.'],
    };
  }

  const todayIso = toIsoDateLocal(today);

  const dates = Array.from(t.matchAll(/(?<!\d)(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})(?!\d)/g)).map(
    (m) => m[1],
  );
  for (const raw of dates) {
    recognized = true;
    let parsedIso = '';
    if (raw.includes('/')) {
      const [dd, mm, yyyy] = raw.split('/').map(Number);
      const dt = new Date(Date.UTC(yyyy, mm - 1, dd));
      if (dt.getUTCFullYear() === yyyy && dt.getUTCMonth() === mm - 1 && dt.getUTCDate() === dd) {
        parsedIso = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
      }
    } else {
      const dt = new Date(`${raw}T00:00:00Z`);
      if (!Number.isNaN(dt.getTime())) parsedIso = raw;
    }
    if (!parsedIso) {
      errors.push('Invalid date format. Use YYYY-MM-DD or DD/MM/YYYY.');
    } else if (updates.day && updates.day !== parsedIso) {
      errors.push('Multiple different dates detected; specify one completed day.');
    } else {
      updates.day = parsedIso;
    }
  }

  if (dates.length === 0) {
    if (/\byesterday\b|\bkal\b|\bninne\b|कल|ನಿನ್ನೆ/.test(t)) {
      const yest = new Date(today);
      yest.setDate(today.getDate() - 1);
      updates.day = toIsoDateLocal(yest);
      recognized = true;
    } else if (/\btoday\b|\baaj\b|\bivattu\b|आज|ಇಂದು/.test(t)) {
      updates.day = todayIso;
      recognized = true;
    } else if (/\btomorrow\b|\bnale\b|ನಾಳೆ/.test(t)) {
      const tmr = new Date(today);
      tmr.setDate(today.getDate() + 1);
      updates.day = toIsoDateLocal(tmr);
      recognized = true;
    }
  }

  const putNumber = (key: 'prepared' | 'consumed' | 'footfall' | 'rain_mm' | 'event_scale', raw: string) => {
    recognized = true;
    const val = Number(raw);
    if (!Number.isFinite(val)) {
      errors.push(`${key}: invalid number.`);
      return;
    }
    if ((key === 'prepared' || key === 'consumed' || key === 'footfall') && !Number.isInteger(val)) {
      errors.push(`${key}: enter a whole meal or visitor count.`);
      return;
    }
    const max = key === 'rain_mm' ? 1000 : key === 'event_scale' ? 10 : 100000;
    if (val < 0 || val > max) {
      errors.push(`${key}: must be between 0 and ${max}.`);
      return;
    }
    if (updates[key] !== undefined && updates[key] !== val) {
      errors.push(`Multiple differing ${key} values found; please clarify.`);
      return;
    }
    updates[key] = val;
  };

  const ALIASES: Array<{
    key: 'prepared' | 'consumed' | 'footfall' | 'rain_mm' | 'event_scale';
    pattern: string;
  }> = [
    { key: 'prepared', pattern: 'prepared|prepare|cooked|banaye|banaya|tayar|maadidvi|madidvi|ಬೇಯಿಸಿದ|बनाए|बनाया|तैयार|ತಯಾರಿಸಿದ|ತಯಾರಿಸಲಾಗಿದೆ' },
    { key: 'consumed', pattern: 'consumed|consume|served|serve|khaye|khaya|parose|karchu|kharchaytu|बिके|खाए|खाया|परोसे|ಬಡಿಸಿದ|ಸೇವಿಸಿದ|ಖರ್ಚಾಯಿತು' },
    { key: 'footfall', pattern: 'footfall|visitors|people visited|grahak|jana|log aaye|ಬಂದವರು|लोग आए|ग्राहक|ಜನರು|ಸಂದರ್ಶಕರು' },
    { key: 'rain_mm', pattern: 'rain(?:fall)?(?:\\s*(?:mm|in mm))?|barish|baarish|male|ಮಳೆ|बारिश' },
    { key: 'event_scale', pattern: 'event(?:\\s*(?:scale|multiplier))?|habba|tyohar|इवेंट|ಕಾರ್ಯಕ್ರಮ' },
  ];

  for (const { key, pattern } of ALIASES) {
    const num = '([-+]?\\d+(?:\\.\\d+)?)';
    const reAfter = new RegExp(`(?:${pattern})(?:\\s+(?:meals?|portions?|plates?|tha|the|were|was|is|hai|ithu|ಆಗಿತ್ತು|हुए|था|थी))?\\s*(?:[:=]|है)?\\s*${num}(?![\\d.])`, 'g');
    const reBefore = new RegExp(`(?:^|[,;]|\\band\\b|\\byesterday\\b|\\bkal\\b|\\bninne\\b|कल|ನಿನ್ನೆ)\\s*${num}\\s*(?:meals?|portions?|plates?|mm|people|log|jana|लोग|ಜನ)?\\s+(?:${pattern})(?!\\w)`, 'g');
    for (const m of t.matchAll(reAfter)) putNumber(key, m[1]);
    for (const m of t.matchAll(reBefore)) putNumber(key, m[1]);
  }

  if (/\bno rain\b|\bdry day\b|\b(?:barish|baarish)\s+(?:nahi|nahin)\b|\bmale\s+illa\b|बारिश\s*नहीं|ಮಳೆ\s*ಇಲ್ಲ|ಮಳೆ\s*ಇರಲಿಲ್ಲ/.test(t)) {
    putNumber('rain_mm', '0');
  }
  if (/\bnormal(?:\s+day)?\b|\bno event\b|\bsamanya\b|\bsamanya\s+dina\b|\bevent\s+(?:nahi|nahin)\b|सामान्य|ಸಾಮಾನ್ಯ/.test(t)) {
    putNumber('event_scale', '1');
  }

  const noHoliday = /\bnot (?:a )?holiday\b|\bno holiday\b|\bholiday\s*(?:[:=]\s*)?(?:no|false|nahi|nahin|illa|0)\b|\bchutti\s+(?:nahi|nahin)\b|\braje\s+illa\b|छुट्टी\s*नहीं|ರಜೆ\s*ಇಲ್ಲ/.test(t);
  const yesHoliday = /\bholiday\s*(?:[:=]\s*)?(?:yes|true|haan|ha|howdu|1)\b|\bwas a holiday\b|\braje\s+ithu\b|छुट्टी\s*थी|ರಜೆ\s*ಇತ್ತು/.test(t);
  if (noHoliday && yesHoliday) {
    errors.push('Conflicting holiday values. Please answer holiday yes or no.');
  } else if (noHoliday || yesHoliday) {
    updates.holiday = yesHoliday;
    recognized = true;
  }

  const activeField = getNextIntakeField(draft);
  if (!recognized && activeField && ['prepared', 'consumed', 'footfall', 'rain_mm', 'event_scale'].includes(activeField)) {
    const bare = t.match(/([-+]?\d+(?:\.\d+)?)(?:\s*(?:meals?|portions?|plates?|people|visitors|mm|log|jana|ಊಟ|ಊಟಗಳು|ಜನ|भोजन|लोग|थाली|थालियाँ))?/);
    if (bare) {
      putNumber(activeField as 'prepared' | 'consumed' | 'footfall' | 'rain_mm' | 'event_scale', bare[1]);
    } else if (activeField === 'rain_mm' && /(?:no|none|zero|dry|nahi|nahin|illa|नहीं|ಇಲ್ಲ|ಇರಲಿಲ್ಲ)/.test(t)) {
      putNumber('rain_mm', '0');
    }
  }

  if (!recognized && activeField === 'holiday') {
    if (/(?:yes|haan|ha|howdu|houdu|हाँ|हां|ಹೌದು|true)/.test(t)) {
      updates.holiday = true;
      recognized = true;
    } else if (/(?:no|nahi|nahin|illa|नहीं|ಇಲ್ಲ|false)/.test(t)) {
      updates.holiday = false;
      recognized = true;
    }
  }

  if (updates.day && updates.day >= todayIso) {
    errors.push('Only completed past days can be recorded (yesterday or earlier).');
  }

  const merged = { ...draft, ...updates };
  if (
    typeof merged.prepared === 'number' &&
    typeof merged.consumed === 'number' &&
    merged.consumed > merged.prepared
  ) {
    errors.push('Consumed meals cannot exceed prepared meals.');
  }

  if (errors.length > 0) {
    return { updates: {}, errors: Array.from(new Set(errors)) };
  }
  if (Object.keys(updates).length === 0) {
    return {
      updates: {},
      errors: ['Could not extract numeric values. Enter explicit counts or labels (e.g., "prepared 240, consumed 190").'],
    };
  }
  return { updates, errors: [] };
}

export function buildIntakeReply(
  nextDraft: IntakeDraft,
  updates: Partial<IntakeDraft>,
  errors: string[],
  lang: Language,
): string {
  if (errors.length > 0) {
    return `${errors.join(' ')} ${getIntakeQuestion(nextDraft, lang)}`;
  }
  const summary = Object.entries(updates)
    .map(([k, v]) => `${k}: ${v === true ? 'yes' : v === false ? 'no' : v}`)
    .join(', ');
  const prefix =
    lang === 'hi'
      ? `दर्ज किया: ${summary}. `
      : lang === 'kn'
        ? `ದಾಖಲಿಸಲಾಗಿದೆ: ${summary}. `
        : `Noted ${summary}. `;
  return `${prefix}${getIntakeQuestion(nextDraft, lang)}`;
}
