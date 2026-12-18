import type { DeliveryJob, Driver, Language } from '../types';

export interface DeliveryAssistantReply {
  text: string;
  jobId: string | null;
  location: {
    lat: number;
    lng: number;
    updatedAtMs: number;
    stale: boolean;
    osmUrl: string;
  } | null;
}

const COPY: Record<
  Language,
  {
    empty: string;
    selectOne: string;
    meals: string;
    driver: string;
    unassigned: string;
    locationLabel: string;
    fresh: string;
    stale: string;
    missing: string;
    closed: string;
    noEta: string;
    help: string;
    states: Record<DeliveryJob['status'], string>;
  }
> = {
  en: {
    empty: 'No active deliveries are currently assigned to this centre. Submit a meal request to trigger smart matching.',
    selectOne: 'Choose one of your deliveries above so I can verify its live status and driver GPS.',
    meals: 'Allocated servings',
    driver: 'Delivery partner',
    unassigned: 'Unassigned',
    locationLabel: 'Last shared GPS location',
    fresh: 'Recently shared position (not continuous live tracking).',
    stale: 'Stale location (> 5 minutes old); may not reflect current position.',
    missing: 'Driver has not shared a recent GPS pin yet.',
    closed: 'Driver GPS is hidden after delivery completion or cancellation.',
    noEta: 'Arrival time is estimated only; check Map for current route progress.',
    help: 'I report verified delivery stage, driver assignment, and shared GPS. I never alter routes or certify food safety.',
    states: {
      'Awaiting Driver': 'Food reserved; awaiting partner confirmation.',
      Accepted: 'Driver accepted pickup; heading to kitchen.',
      'Picked Up': 'Picked up & QR verified at kitchen; heading to hub.',
      'At Hub': 'Arrived at hub for safety temperature recheck.',
      'Out for Delivery': 'Food is on the road toward your dining hall.',
      Delivered: 'Delivered & confirmed.',
      Cancelled: 'Delivery cancelled; batch halted or reassigned.',
    },
  },
  hi: {
    empty: 'इस केंद्र को अभी कोई डिलीवरी आवंटित नहीं है। स्मार्ट मैचिंग शुरू करने के लिए भोजन अनुरोध सबमिट करें।',
    selectOne: 'लाइव स्थिति और ड्राइवर GPS जांचने के लिए ऊपर एक डिलीवरी चुनें।',
    meals: 'आवंटित थालियाँ',
    driver: 'डिलीवरी पार्टनर',
    unassigned: 'नियुक्त नहीं',
    locationLabel: 'आखिरी साझा GPS स्थान',
    fresh: 'हाल में साझा किया गया स्थान (निरंतर लाइव ट्रैकिंग नहीं)।',
    stale: 'पुरानी लोकेशन (5 मिनट से अधिक); यह वर्तमान स्थान नहीं हो सकता।',
    missing: 'ड्राइवर ने अभी तक नया GPS स्थान साझा नहीं किया है।',
    closed: 'डिलीवरी पूर्ण या रद्द होने के बाद ड्राइवर का GPS छिपा दिया जाता है।',
    noEta: 'पहुँचने का समय अनुमानित है; लाइव रूट के लिए मैप देखें।',
    help: 'मैं केवल डिलीवरी स्थिति, ड्राइवर और साझा GPS बता सकता हूँ; रूट बदल या सुरक्षा प्रमाणित नहीं कर सकता।',
    states: {
      'Awaiting Driver': 'भोजन आरक्षित है; ड्राइवर की पुष्टि बाकी है।',
      Accepted: 'ड्राइवर ने पिकअप स्वीकार कर लिया है; रसोई की ओर निकल चुका है।',
      'Picked Up': 'रसोई से QR सत्यापित पिकअप पूरा; हब की ओर।',
      'At Hub': 'सुरक्षा तापमान जाँच के लिए हब पर पहुँचा।',
      'Out for Delivery': 'भोजन आपके केंद्र की ओर रास्ते में है।',
      Delivered: 'डिलीवरी पूर्ण और सत्यापित।',
      Cancelled: 'डिलीवरी रद्द कर दी गई।',
    },
  },
  kn: {
    empty: 'ಈ ಕೇಂದ್ರಕ್ಕೆ ಪ್ರಸ್ತುತ ಯಾವುದೇ ವಿತರಣೆ ನಿಯೋಜಿಸಲಾಗಿಲ್ಲ. ಊಟ ವಿನಂತಿ ಸಲ್ಲಿಸಿ.',
    selectOne: 'ಲೈವ್ ಸ್ಥಿತಿ ಮತ್ತು ಚಾಲಕರ GPS ಪರಿಶೀಲಿಸಲು ಮೇಲೆ ಒಂದು ವಿತರಣೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
    meals: 'ಹಂಚಿಕೆಯಾದ ಊಟಗಳು',
    driver: 'ವಿತರಣಾ ಪಾಲುದಾರ',
    unassigned: 'ನೇಮಕವಾಗಿಲ್ಲ',
    locationLabel: 'ಕೊನೆಯದಾಗಿ ಹಂಚಿಕೊಂಡ GPS ಸ್ಥಳ',
    fresh: 'ಇತ್ತೀಚೆಗೆ ಹಂಚಿಕೊಂಡ ಸ್ಥಳ (ನಿರಂತರ ಲೈವ್ ಟ್ರ್ಯಾಕಿಂಗ್ ಅಲ್ಲ).',
    stale: 'ಹಳೆಯ ಸ್ಥಳ (5 ನಿಮಿಷಕ್ಕಿಂತ ಹೆಚ್ಚು); ಈಗಿನ ಸ್ಥಳವಲ್ಲದಿರಬಹುದು.',
    missing: 'ಚಾಲಕರು ಇನ್ನೂ ಇತ್ತೀಚಿನ GPS ಸ್ಥಳ ಹಂಚಿಕೊಂಡಿಲ್ಲ.',
    closed: 'ವಿತರಣೆ ಪೂರ್ಣಗೊಂಡ ನಂತರ ಅಥವಾ ರದ್ದಾದ ನಂತರ ಚಾಲಕರ GPS ಮರೆಮಾಡಲಾಗುತ್ತದೆ.',
    noEta: 'ಆಗಮನ ಸಮಯ ಅಂದಾಜು ಮಾತ್ರ; ಪ್ರಸ್ತುತ ಮಾರ್ಗಕ್ಕಾಗಿ ನಕ್ಷೆ ನೋಡಿ.',
    help: 'ನಾನು ವಿತರಣಾ ಹಂತ, ಚಾಲಕ ಮತ್ತು ಹಂಚಿಕೊಂಡ GPS ತಿಳಿಸಬಲ್ಲೆ; ಮಾರ್ಗ ಬದಲಿಸಲಾಗುವುದಿಲ್ಲ.',
    states: {
      'Awaiting Driver': 'ಆಹಾರ ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ; ಚಾಲಕರ ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ.',
      Accepted: 'ಚಾಲಕರು ಪಿಕಪ್ ಸ್ವೀಕರಿಸಿದ್ದಾರೆ; ಅಡುಗೆಮನೆಯತ್ತ ಹೊರಟಿದ್ದಾರೆ.',
      'Picked Up': 'QR ಪರಿಶೀಲನೆಯೊಂದಿಗೆ ಪಿಕಪ್ ಪೂರ್ಣ; ಹಬ್ ಕಡೆಗೆ.',
      'At Hub': 'ಸುರಕ್ಷತಾ ತಾಪಮಾನ ಪರಿಶೀಲನೆಗಾಗಿ ಹಬ್‌ಗೆ ತಲುಪಿದೆ.',
      'Out for Delivery': 'ಆಹಾರ ನಿಮ್ಮ ಕೇಂದ್ರದತ್ತ ದಾರಿಯಲ್ಲಿದೆ.',
      Delivered: 'ವಿತರಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ ಮತ್ತು ದೃಢೀಕರಿಸಲಾಗಿದೆ.',
      Cancelled: 'ವಿತರಣೆ ರದ್ದಾಗಿದೆ.',
    },
  },
};

export function answerDeliveryQuestion(params: {
  centreJobs: DeliveryJob[];
  drivers: Driver[];
  selectedJobId: string | null;
  language: Language;
  nowMs?: number;
}): DeliveryAssistantReply {
  const { centreJobs, drivers, selectedJobId, language, nowMs = Date.now() } = params;
  const t = COPY[language];

  if (centreJobs.length === 0) {
    return { text: t.empty, jobId: null, location: null };
  }

  const job =
    (selectedJobId ? centreJobs.find((j) => j.id === selectedJobId) : null) ??
    (centreJobs.length === 1 ? centreJobs[0] : centreJobs[0]);

  if (!job) {
    return { text: t.selectOne, jobId: null, location: null };
  }

  const driver = drivers.find((d) => d.id === job.driverId);
  const lines: string[] = [
    `#${job.id} (${job.batchId}) · ${job.restaurantName}`,
    t.states[job.status] ?? job.status,
    `${t.meals}: ${job.servings}`,
    `${t.driver}: ${driver ? `${driver.name} (${driver.vehicle})` : t.unassigned}`,
  ];

  let location: DeliveryAssistantReply['location'] = null;
  if (job.status === 'Delivered' || job.status === 'Cancelled') {
    lines.push(t.closed);
  } else if (driver) {
    const updatedAtMs = driver.locationUpdatedAtMs ?? job.alertedAtMs;
    const stale = nowMs - updatedAtMs > 5 * 60 * 1000;
    location = {
      lat: driver.location.lat,
      lng: driver.location.lng,
      updatedAtMs,
      stale,
      osmUrl: `https://www.openstreetmap.org/?mlat=${driver.location.lat.toFixed(5)}&mlon=${driver.location.lng.toFixed(5)}#map=16/${driver.location.lat.toFixed(5)}/${driver.location.lng.toFixed(5)}`,
    };
    lines.push(`${t.locationLabel}: ${stale ? t.stale : t.fresh}`);
  } else {
    lines.push(t.missing);
  }

  if (job.status !== 'Delivered' && job.status !== 'Cancelled') {
    lines.push(t.noEta);
  }
  lines.push(t.help);

  return { text: lines.join('\n'), jobId: job.id, location };
}
