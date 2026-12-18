import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RotateCcw,
  Save,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAnnaSeva } from '../store/useAnnaSevaStore';
import { TRANSLATIONS } from '../i18n/translations';
import {
  getIntakeQuestion,
  INTAKE_FIELDS,
  parseIntakeUtterance,
} from '../lib/kitchenIntakeParser';
import type { IntakeDraft, Language, Restaurant } from '../types';

interface KitchenIntakePanelProps {
  restaurant: Restaurant | undefined;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  length: number;
  [idx: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type VoicePhase = 'idle' | 'speaking' | 'listening' | 'thinking';

const FIELD_LABELS: Record<(typeof INTAKE_FIELDS)[number], string> = {
  day: 'Date',
  prepared: 'Prepared',
  consumed: 'Consumed',
  footfall: 'Visitors',
  rain_mm: 'Rain (mm)',
  event_scale: 'Event Scale',
  holiday: 'Holiday',
};

function getSpeechLocale(lang: Language): string {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'kn') return 'kn-IN';
  return 'en-IN';
}

const VOICE_EXAMPLES: Record<Language, string[]> = {
  kn: [
    'ನಿನ್ನೆ 240 ಊಟ ಮಾಡಿದ್ವಿ, 195 ಖರ್ಚಾಯ್ತು, 210 ಜನ ಬಂದಿದ್ರು',
    'ಮಳೆ ಇರಲಿಲ್ಲ, ಸಾಮಾನ್ಯ ದಿನ, ರಜೆ ಇಲ್ಲ',
  ],
  hi: [
    'कल 240 थाली बनाई थी, 195 खाई गई, 210 लोग आए थे',
    'बारिश नहीं हुई, सामान्य दिन था, छुट्टी नहीं थी',
  ],
  en: [
    'yesterday prepared 240 consumed 195 footfall 210',
    'no rain normal day holiday no',
  ],
};

function sanitizeAiUpdates(
  raw: Record<string, unknown> | undefined,
  currentDraft: IntakeDraft,
  todayIso: string,
): Partial<IntakeDraft> {
  if (!raw || typeof raw !== 'object') return {};
  const clean: Partial<IntakeDraft> = {};

  if (typeof raw.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.day) && raw.day < todayIso) {
    clean.day = raw.day;
  }
  if (typeof raw.prepared === 'number' && Number.isFinite(raw.prepared) && raw.prepared >= 0) {
    clean.prepared = Math.round(raw.prepared);
  }
  if (typeof raw.consumed === 'number' && Number.isFinite(raw.consumed) && raw.consumed >= 0) {
    const prepLimit = clean.prepared ?? currentDraft.prepared;
    const cons = Math.round(raw.consumed);
    if (prepLimit === undefined || cons <= prepLimit) {
      clean.consumed = cons;
    }
  }
  if (typeof raw.footfall === 'number' && Number.isFinite(raw.footfall) && raw.footfall >= 0) {
    clean.footfall = Math.round(raw.footfall);
  }
  if (typeof raw.rain_mm === 'number' && Number.isFinite(raw.rain_mm) && raw.rain_mm >= 0 && raw.rain_mm <= 1000) {
    clean.rain_mm = Number(raw.rain_mm.toFixed(1));
  }
  if (typeof raw.event_scale === 'number' && Number.isFinite(raw.event_scale) && raw.event_scale >= 0.3 && raw.event_scale <= 5) {
    clean.event_scale = Number(raw.event_scale.toFixed(2));
  }
  if (typeof raw.holiday === 'boolean') {
    clean.holiday = raw.holiday;
  }
  return clean;
}

export const KitchenIntakePanel: React.FC<KitchenIntakePanelProps> = ({ restaurant }) => {
  const {
    state,
    sendIntakeMessage,
    resetIntakeConversation,
    commitIntakeRecord,
  } = useAnnaSeva();
  const t = TRANSLATIONS[state.language];
  const restId = restaurant?.id ?? 'R-01';

  const [voiceLang, setVoiceLang] = useState<Language>(state.language);
  const [input, setInput] = useState('');
  const [voicePhase, setVoicePhase] = useState<VoicePhase>('idle');
  const [voiceLoopActive, setVoiceLoopActive] = useState(false);
  const [autoReadReplies, setAutoReadReplies] = useState(true);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState('');

  const recRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const voiceLoopRef = useRef<boolean>(false);
  const voiceLangRef = useRef<Language>(voiceLang);
  const draftRef = useRef<IntakeDraft>(state.intakeDraft ?? {});
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef<boolean>(true);

  const draft = useMemo(() => state.intakeDraft ?? {}, [state.intakeDraft]);
  const messages = useMemo(() => state.intakeMessages ?? [], [state.intakeMessages]);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    voiceLangRef.current = voiceLang;
  }, [voiceLang]);

  useEffect(() => {
    setVoiceLang(state.language);
  }, [state.language]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const completedCount = useMemo(
    () => INTAKE_FIELDS.filter((f) => draft[f] !== undefined).length,
    [draft],
  );
  const allReady = completedCount === INTAKE_FIELDS.length;

  const stopAudioAndMic = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore audio teardown errors
      }
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (recRef.current) {
      try {
        recRef.current.onresult = null;
        recRef.current.onerror = null;
        recRef.current.onend = null;
        recRef.current.abort ? recRef.current.abort() : recRef.current.stop();
      } catch {
        // ignore mic teardown errors
      }
      recRef.current = null;
    }
    setInterimText('');
    setVoicePhase('idle');
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      voiceLoopRef.current = false;
      stopAudioAndMic();
    };
  }, [stopAudioAndMic]);

  const speakWithBrowserTts = useCallback((text: string, lang: Language): Promise<void> => {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        const locale = getSpeechLocale(lang);
        utt.lang = locale;
        utt.rate = 0.96;
        utt.pitch = 1.02;

        const voices = window.speechSynthesis.getVoices();
        const exact = voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase());
        const indianFallback = voices.find((v) => v.lang.toLowerCase().endsWith('-in'));
        if (exact) {
          utt.voice = exact;
        } else if (indianFallback && lang === 'en') {
          utt.voice = indianFallback;
        }

        let settled = false;
        const done = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };
        utt.onend = done;
        utt.onerror = done;
        window.setTimeout(done, Math.min(18000, Math.max(4000, text.length * 110)));
        window.speechSynthesis.speak(utt);
      } catch {
        resolve();
      }
    });
  }, []);

  const speakAssistantReply = useCallback(
    async (text: string, lang: Language): Promise<void> => {
      if (!text.trim() || !mountedRef.current) return;
      if (audioRef.current) {
        try {
          audioRef.current.pause();
        } catch {
          // ignore
        }
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setVoicePhase('speaking');

      try {
        const resp = await fetch('/api/voice-assistant/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, language: lang }),
          signal: AbortSignal.timeout(9000),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
          if (data.audioBase64 && mountedRef.current) {
            await new Promise<void>((resolve) => {
              const audio = new Audio(
                `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`,
              );
              audioRef.current = audio;
              let settled = false;
              const finish = () => {
                if (!settled) {
                  settled = true;
                  if (audioRef.current === audio) audioRef.current = null;
                  resolve();
                }
              };
              audio.onended = finish;
              audio.onerror = finish;
              audio.play().catch(() => {
                finish();
              });
            });
            if (mountedRef.current) setVoicePhase('idle');
            return;
          }
        }
      } catch {
        // gracefully fall back to browser TTS
      }

      await speakWithBrowserTts(text, lang);
      if (mountedRef.current) {
        setVoicePhase('idle');
      }
    },
    [speakWithBrowserTts],
  );

  const startSingleMicCapture = useCallback(
    (lang: Language): Promise<string | null> => {
      return new Promise((resolve) => {
        const win = window as unknown as {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        };
        const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (!Ctor) {
          setVoiceError(t.extras.voiceUnavailable);
          resolve(null);
          return;
        }

        try {
          if (recRef.current) {
            try {
              recRef.current.stop();
            } catch {
              // ignore
            }
          }
          const rec = new Ctor();
          rec.lang = getSpeechLocale(lang);
          rec.interimResults = true;
          rec.continuous = false;
          rec.maxAlternatives = 1;

          let finalTranscript = '';
          let lastInterim = '';
          let settled = false;

          const finish = (value: string | null) => {
            if (settled) return;
            settled = true;
            if (recRef.current === rec) recRef.current = null;
            setInterimText('');
            setVoicePhase((prev) => (prev === 'listening' ? 'idle' : prev));
            resolve(value);
          };

          rec.onresult = (ev) => {
            let interim = '';
            let final = '';
            for (let i = 0; i < ev.results.length; i++) {
              const res = ev.results[i];
              const chunk = res?.[0]?.transcript ?? '';
              if (res?.isFinal) {
                final += ` ${chunk}`;
              } else {
                interim += ` ${chunk}`;
              }
            }
            if (interim.trim()) {
              lastInterim = interim.trim();
              setInterimText(lastInterim);
            }
            if (final.trim()) {
              finalTranscript = final.trim();
              setInterimText(finalTranscript);
            }
          };

          rec.onerror = (ev) => {
            const errType = ev?.error || '';
            if (errType !== 'no-speech' && errType !== 'aborted') {
              setVoiceError(t.extras.voiceUnavailable);
            }
            finish(finalTranscript || lastInterim || null);
          };

          rec.onend = () => {
            finish(finalTranscript || lastInterim || null);
          };

          recRef.current = rec;
          setVoiceError('');
          setInterimText('');
          setVoicePhase('listening');
          rec.start();
        } catch {
          setVoiceError(t.extras.voiceUnavailable);
          resolve(null);
        }
      });
    },
    [t.extras.voiceUnavailable],
  );

  const processUtterance = useCallback(
    async (transcript: string, lang: Language, shouldSpeak: boolean) => {
      const clean = transcript.trim();
      if (!clean) return { allReady: false };
      setVoicePhase('thinking');

      const currentDraft = draftRef.current;
      const todayIso = new Date().toISOString().slice(0, 10);
      const localParsed = parseIntakeUtterance(clean, currentDraft);

      let aiUpdates: Partial<IntakeDraft> | undefined;
      let aiReply: string | undefined;

      try {
        const resp = await fetch('/api/voice-assistant/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            utterance: clean,
            draft: currentDraft,
            language: lang,
            todayIso,
          }),
          signal: AbortSignal.timeout(7000),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            updates?: Record<string, unknown>;
            reply?: string;
          };
          const sanitized = sanitizeAiUpdates(data.updates, currentDraft, todayIso);
          if (Object.keys(sanitized).length > 0) {
            aiUpdates = sanitized;
          }
          if (typeof data.reply === 'string' && data.reply.trim()) {
            aiReply = data.reply.trim();
          }
        }
      } catch {
        // local parser fallback below
      }

      const useAiReplyOnly = !aiUpdates && localParsed.errors.length > 0 && Boolean(aiReply);
      const result = sendIntakeMessage(clean, {
        langOverride: lang,
        aiUpdates,
        aiReply: aiUpdates || useAiReplyOnly ? aiReply : undefined,
      });

      if (shouldSpeak && result.replyText && mountedRef.current) {
        await speakAssistantReply(result.replyText, lang);
      } else if (mountedRef.current) {
        setVoicePhase('idle');
      }

      return { allReady: result.allReady };
    },
    [sendIntakeMessage, speakAssistantReply],
  );

  const handleToggleVoiceAssistant = async () => {
    setVoiceError('');
    if (voiceLoopActive) {
      voiceLoopRef.current = false;
      setVoiceLoopActive(false);
      stopAudioAndMic();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setVoiceError(t.extras.voiceUnavailable);
      await speakAssistantReply(getIntakeQuestion(draftRef.current, voiceLangRef.current), voiceLangRef.current);
      return;
    }

    voiceLoopRef.current = true;
    setVoiceLoopActive(true);

    const openingPrompt = getIntakeQuestion(draftRef.current, voiceLangRef.current);
    await speakAssistantReply(openingPrompt, voiceLangRef.current);

    let silenceRetries = 0;
    while (voiceLoopRef.current && mountedRef.current) {
      const missingNow = INTAKE_FIELDS.some((f) => draftRef.current[f] === undefined);
      if (!missingNow) break;

      const spoken = await startSingleMicCapture(voiceLangRef.current);
      if (!voiceLoopRef.current || !mountedRef.current) break;

      if (!spoken || !spoken.trim()) {
        silenceRetries += 1;
        if (silenceRetries >= 2) {
          voiceLoopRef.current = false;
          setVoiceLoopActive(false);
          setVoicePhase('idle');
          break;
        }
        const nudge =
          voiceLangRef.current === 'kn'
            ? 'ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಗಟ್ಟಿಯಾಗಿ ಹೇಳಿ ಅಣ್ಣಾ, ನಾನು ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ.'
            : voiceLangRef.current === 'hi'
              ? 'जी, कृपया थोड़ा साफ़ बोलिए, मैं सुन रही हूँ।'
              : 'Sorry, I missed that — please go ahead, I am listening.';
        await speakAssistantReply(nudge, voiceLangRef.current);
        continue;
      }

      silenceRetries = 0;
      const res = await processUtterance(spoken, voiceLangRef.current, true);
      if (res.allReady) {
        voiceLoopRef.current = false;
        setVoiceLoopActive(false);
        break;
      }
    }

    if (mountedRef.current) {
      voiceLoopRef.current = false;
      setVoiceLoopActive(false);
      setVoicePhase('idle');
    }
  };

  const handleToggleSingleDictate = async () => {
    setVoiceError('');
    if (voicePhase === 'listening' && recRef.current) {
      recRef.current.stop();
      setVoicePhase('idle');
      return;
    }
    if (voiceLoopActive) {
      voiceLoopRef.current = false;
      setVoiceLoopActive(false);
    }
    const transcript = await startSingleMicCapture(voiceLang);
    if (transcript && transcript.trim()) {
      await processUtterance(transcript, voiceLang, autoReadReplies);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input;
    setInput('');
    await processUtterance(text, voiceLang, autoReadReplies);
  };

  const handleSelectVoiceLang = (lang: Language) => {
    setVoiceLang(lang);
    voiceLangRef.current = lang;
    if (voicePhase === 'idle' && completedCount === 0) {
      resetIntakeConversation(lang);
    }
  };

  const openingQuestion = useMemo(
    () => getIntakeQuestion(draft, voiceLang),
    [draft, voiceLang],
  );

  return (
    <div className="editorial-card p-5 space-y-5 bg-white">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE6DD]">
        <div>
          <h3 className="font-display text-lg font-bold text-[#2A2F38]">
            {t.extras.intakeTitle}
          </h3>
          <p className="text-xs text-[#6B7280] mt-0.5">{t.extras.voiceLiveSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center rounded-lg border border-[#EAE6DD] bg-[#FAF8F3] p-0.5 text-[11px] font-semibold"
            role="group"
            aria-label={t.extras.voiceLangLabel}
          >
            {([
              { id: 'kn', label: 'ಕನ್ನಡ' },
              { id: 'hi', label: 'हिन्दी' },
              { id: 'en', label: 'EN' },
            ] as Array<{ id: Language; label: string }>).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectVoiceLang(item.id)}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  voiceLang === item.id
                    ? 'bg-[#154334] text-white'
                    : 'text-[#52525B] hover:text-[#154334]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleToggleVoiceAssistant}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
              voiceLoopActive
                ? 'bg-[#EA6C53] hover:bg-[#D85840] text-white border-[#EA6C53]'
                : 'bg-[#139A78] hover:bg-[#0F8265] text-white border-[#139A78]'
            }`}
          >
            {voiceLoopActive ? (
              <PhoneOff className="w-3.5 h-3.5" />
            ) : (
              <PhoneCall className="w-3.5 h-3.5" />
            )}
            <span>
              {voiceLoopActive ? t.extras.voiceStopAssistant : t.extras.voiceStartAssistant}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleSingleDictate}
            className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
              voicePhase === 'listening' && !voiceLoopActive
                ? 'bg-[#EA6C53] text-white border-[#EA6C53]'
                : 'bg-[#EFF7F4] text-[#154334] border-[#C6E6DA] hover:bg-[#DFF0EA]'
            }`}
          >
            {voicePhase === 'listening' ? (
              <MicOff className="w-3.5 h-3.5" />
            ) : (
              <Mic className="w-3.5 h-3.5 text-[#139A78]" />
            )}
            <span>
              {voicePhase === 'listening' ? t.extras.voiceListening : t.extras.voiceListen}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAutoReadReplies((v) => !v)}
            title={t.extras.voiceAutoRead}
            className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center cursor-pointer ${
              autoReadReplies
                ? 'bg-[#EFF7F4] border-[#C6E6DA] text-[#154334]'
                : 'bg-white border-[#EAE6DD] text-[#6B7280]'
            }`}
          >
            {autoReadReplies ? <Volume2 className="w-3.5 h-3.5 text-[#139A78]" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              voiceLoopRef.current = false;
              setVoiceLoopActive(false);
              stopAudioAndMic();
              resetIntakeConversation(voiceLang);
            }}
            title={t.extras.resetDraft}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#EAE6DD] bg-white hover:bg-[#FAF8F3] text-xs font-medium text-[#52525B] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Live Voice Status Strip */}
      {(voicePhase !== 'idle' || voiceLoopActive || interimText) && (
        <div className="rounded-lg px-3.5 py-2 border border-[#C6E6DA] bg-[#EFF7F4] text-[#154334] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-semibold">
            <span className="flex items-end gap-0.5 h-3.5">
              <span className="w-1 h-2 bg-[#139A78] rounded-full animate-pulse" />
              <span className="w-1 h-3.5 bg-[#139A78] rounded-full animate-pulse" />
              <span className="w-1 h-2 bg-[#139A78] rounded-full animate-pulse" />
            </span>
            <span>
              {voicePhase === 'speaking'
                ? t.extras.voiceSpeaking
                : voicePhase === 'listening'
                  ? t.extras.voiceListening
                  : voicePhase === 'thinking'
                    ? t.extras.voiceThinking
                    : t.extras.voiceStartAssistant}
            </span>
          </div>
          <span className="text-[11px] font-mono text-[#4C5D54] truncate max-w-full sm:max-w-[60%]">
            {interimText || t.extras.voiceInterimHint}
          </span>
        </div>
      )}

      {voiceError && (
        <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-xs text-[#991B1B]">
          {voiceError}
        </div>
      )}

      {/* Flat Hairline 7-Field Ledger */}
      <div className="border-y border-[#EAE6DD] py-3">
        <div className="flex items-center justify-between text-xs mb-2.5">
          <span className="font-semibold text-[#2A2F38]">Kitchen Entry Fields</span>
          <span className="font-mono font-semibold text-[#139A78] tabular-nums">
            {completedCount}/7 recorded
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {INTAKE_FIELDS.map((field) => {
            const val = draft[field];
            const filled = val !== undefined;
            return (
              <div key={field} className="space-y-0.5">
                <div className="text-[11px] text-[#6B7280]">{FIELD_LABELS[field]}</div>
                <div
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    filled ? 'text-[#154334]' : 'text-[#9CA3AF]'
                  }`}
                >
                  {filled ? (val === true ? 'Yes' : val === false ? 'No' : String(val)) : '—'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Conversation Log */}
      <div className="border border-[#EAE6DD] bg-[#FAF8F3] rounded-xl p-4 space-y-2.5 min-h-[120px] max-h-64 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex items-start justify-between gap-3 bg-white border border-[#EAE6DD] rounded-lg px-3.5 py-2.5 text-xs text-[#2A2F38]">
            <span>{openingQuestion}</span>
            <button
              type="button"
              onClick={() => void speakAssistantReply(openingQuestion, voiceLang)}
              title={t.extras.voiceReadAloud}
              className="text-[#139A78] hover:text-[#154334] shrink-0 mt-0.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-lg px-3.5 py-2 text-xs leading-relaxed flex items-start gap-2 ${
                  m.role === 'user'
                    ? 'bg-[#154334] text-white'
                    : 'bg-white border border-[#EAE6DD] text-[#2A2F38]'
                }`}
              >
                <span className="flex-1">{m.text}</span>
                {m.role === 'assistant' && (
                  <button
                    type="button"
                    onClick={() => void speakAssistantReply(m.text, voiceLang)}
                    title={t.extras.voiceReadAloud}
                    className="text-[#139A78] hover:text-[#154334] shrink-0 mt-0.5 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Spoken Prompts + Input Form */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B7280]">
          <span>Try:</span>
          {VOICE_EXAMPLES[voiceLang].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                void processUtterance(sample, voiceLang, autoReadReplies);
              }}
              className="underline decoration-[#D8D1C2] hover:text-[#154334] hover:decoration-[#139A78] cursor-pointer text-left"
            >
              “{sample}”
            </button>
          ))}
        </div>

        <form onSubmit={handleSend} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={VOICE_EXAMPLES[voiceLang][0]}
            className="flex-1 min-w-[200px] min-h-[42px] px-3.5 py-2 rounded-lg border border-[#EAE6DD] bg-white text-xs text-[#2A2F38] focus:outline-none focus:ring-2 focus:ring-[#139A78]"
          />
          <button
            type="submit"
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#154334] hover:bg-[#0E3125] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t.extras.sendMessage}</span>
          </button>

          <button
            type="button"
            disabled={!allReady}
            onClick={() => commitIntakeRecord(restId)}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-[#EA6C53] hover:bg-[#D85840] disabled:opacity-35 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            {allReady ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{t.extras.saveRecordBtn}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
