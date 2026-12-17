import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  Copy,
  ExternalLink,
  Mic,
  MicOff,
  Moon,
  QrCode,
  RefreshCw,
  Sun,
  Volume2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { soundEngine } from '../audio/soundEngine';
import {
  buildSessions,
  formatClockMs,
  isPoiWindowValid,
  validateMatchConfig,
} from '../engine/matchEngine';
import { formatSessionLabel, getTranslations } from '../i18n/translations';
import type {
  BellConfig,
  DebateLanguage,
  MatchConfig,
  ThemeMode,
  VoiceConfig,
  VoiceProfileId,
} from '../types/debate';
import { ScrollWheelPicker } from './ScrollWheelPicker';

interface SetupTimerScreenProps {
  theme: ThemeMode;
  language: DebateLanguage;
  config: MatchConfig;
  bellConfig: BellConfig;
  voiceConfig: VoiceConfig;
  remoteEnabled: boolean;
  sessionId: string;
  sessionToken: string;
  remoteConnected: boolean;
  onToggleTheme: (e?: React.MouseEvent) => void;
  onBack: () => void;
  onChangeConfig: (next: MatchConfig) => void;
  onChangeBellConfig: (next: BellConfig) => void;
  onChangeVoiceConfig: (next: VoiceConfig) => void;
  onEnableRemote: () => Promise<void>;
  onRegenerateRemote: () => Promise<void>;
  onLaunchMonitor: () => void;
}

const POI_DURATION_OPTIONS_SEC = [10, 15, 20, 25, 30, 45];
const POI_WINDOW_OPTIONS_SEC = [30, 60, 90, 120];
const OVERTIME_DURATION_OPTIONS_SEC = [5, 10, 15, 20, 25, 30];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const SetupTimerScreen: React.FC<SetupTimerScreenProps> = ({
  theme,
  language,
  config,
  bellConfig,
  voiceConfig,
  remoteEnabled,
  sessionId,
  sessionToken,
  remoteConnected,
  onToggleTheme,
  onBack,
  onChangeConfig,
  onChangeBellConfig,
  onChangeVoiceConfig,
  onEnableRemote,
  onRegenerateRemote,
  onLaunchMonitor,
}) => {
  const t = getTranslations(language);
  const [copied, setCopied] = useState(false);
  const [enablingRemote, setEnablingRemote] = useState(false);
  const [showValidationError, setShowValidationError] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const motionSectionRef = useRef<HTMLElement | null>(null);
  const latestConfigRef = useRef(config);
  latestConfigRef.current = config;

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop cleanup error
      }
    };
  }, []);

  const sessions = useMemo(() => buildSessions(config), [config]);
  const validation = useMemo(() => validateMatchConfig(config), [config]);

  const shortestMainSpeechMs = Math.min(config.speaker1Ms, config.speaker2Ms, config.speaker3Ms);
  const poiWindowInvalid =
    config.poiEnabled &&
    !isPoiWindowValid(shortestMainSpeechMs, config.poiOpenAfterMs, config.poiCloseBeforeMs);

  const toggleVoiceDictation = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      setInterimTranscript('');
      return;
    }

    setSpeechError(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      setSpeechError(t.voiceToTextUnsupported);
      return;
    }

    try {
      const rec = new RecCtor();
      rec.lang = language === 'en' ? 'en-US' : 'id-ID';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (ev) => {
        let finalAdded = '';
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalAdded += `${text} `;
          } else {
            interim += text;
          }
        }
        setInterimTranscript(interim.trim());
        if (finalAdded.trim()) {
          const cur = latestConfigRef.current;
          const nextText = cur.motionText
            ? `${cur.motionText.trimEnd()} ${finalAdded.trim()}`
            : finalAdded.trim();
          onChangeConfig({ ...cur, motionText: nextText });
        }
      };
      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setSpeechError(t.voiceToTextDenied);
        } else {
          setSpeechError(t.voiceToTextUnsupported);
        }
        setIsListening(false);
        setInterimTranscript('');
      };
      rec.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
      };
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setSpeechError(t.voiceToTextUnsupported);
      setIsListening(false);
    }
  };

  const handleLaunchClick = () => {
    if (!validation.valid) {
      setShowValidationError(true);
      motionSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setShowValidationError(false);
    onLaunchMonitor();
  };

  const teamNamesForPreview =
    config.motionType === 'prepared'
      ? { pro: config.teamProName, kontra: config.teamKontraName }
      : undefined;

  const remoteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.pathname = '/remote';
    url.search = `?code=${sessionId}${sessionToken}`;
    url.hash = '';
    return url.toString();
  }, [sessionId, sessionToken]);

  const setSpeakerPoiQuota = (num: 1 | 2 | 3, quota: number | 'OFF') => {
    if (quota === 'OFF') {
      onChangeConfig({
        ...config,
        poiAllowedSpeakers: config.poiAllowedSpeakers.filter((n) => n !== num),
      });
      return;
    }
    const nextAllowed = config.poiAllowedSpeakers.includes(num)
      ? config.poiAllowedSpeakers
      : [...config.poiAllowedSpeakers, num].sort();
    const quotaKey = num === 1 ? 'poiQuota1' : num === 2 ? 'poiQuota2' : 'poiQuota3';
    onChangeConfig({
      ...config,
      poiAllowedSpeakers: nextAllowed,
      [quotaKey]: quota,
    });
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(remoteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleEnableRemote = async () => {
    setEnablingRemote(true);
    try {
      await onEnableRemote();
    } finally {
      setEnablingRemote(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 pb-28">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-white/10 bg-zinc-50/85 dark:bg-zinc-950/85 backdrop-blur-xl px-4 sm:px-8 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label={t.backBtn}
              className="w-10 h-10 rounded-xl border border-zinc-200 dark:border-white/15 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold truncate">
                {t.setupTitle}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {t.setupSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => onToggleTheme(e)}
            aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
            className="w-10 h-10 rounded-xl border border-zinc-200 dark:border-white/15 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-6 space-y-8">
        {/* 1. Format Mosi & Tim (Prepared vs Impromptu) */}
        <section ref={motionSectionRef} className="glass-surface rounded-3xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold">{t.sectionMotionMode}</h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {t.teamPro} &amp; {t.teamKontra} · {t.sharedDurationNote}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="mode-prepared-btn"
              onClick={() => {
                setShowValidationError(false);
                onChangeConfig({ ...config, motionType: 'prepared' });
              }}
              className={`text-left rounded-2xl p-4 border transition cursor-pointer ${
                config.motionType === 'prepared'
                  ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white shadow-md'
                  : 'border-zinc-300 dark:border-white/15 bg-white/45 dark:bg-white/[0.02] hover:border-zinc-400'
              }`}
            >
              <div className="font-display text-base font-bold">{t.preparedMotionTitle}</div>
              <p
                className={`mt-1 text-xs leading-relaxed ${
                  config.motionType === 'prepared'
                    ? 'text-zinc-300 dark:text-zinc-700'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {t.preparedMotionDesc}
              </p>
            </button>

            <button
              type="button"
              data-testid="mode-impromptu-btn"
              onClick={() => {
                setShowValidationError(false);
                onChangeConfig({ ...config, motionType: 'impromptu' });
              }}
              className={`text-left rounded-2xl p-4 border transition cursor-pointer ${
                config.motionType === 'impromptu'
                  ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white shadow-md'
                  : 'border-zinc-300 dark:border-white/15 bg-white/45 dark:bg-white/[0.02] hover:border-zinc-400'
              }`}
            >
              <div className="font-display text-base font-bold">{t.impromptuMotionTitle}</div>
              <p
                className={`mt-1 text-xs leading-relaxed ${
                  config.motionType === 'impromptu'
                    ? 'text-zinc-300 dark:text-zinc-700'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {t.impromptuMotionDesc}
              </p>
            </button>
          </div>

          {config.motionType === 'prepared' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-200 dark:border-white/10">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">{t.teamProNameLabel}</span>
                <input
                  type="text"
                  maxLength={80}
                  value={config.teamProName}
                  onChange={(e) => {
                    setShowValidationError(false);
                    onChangeConfig({ ...config, teamProName: e.target.value });
                  }}
                  placeholder={t.teamNamePlaceholderPro}
                  className="w-full h-11 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">{t.teamKontraNameLabel}</span>
                <input
                  type="text"
                  maxLength={80}
                  value={config.teamKontraName}
                  onChange={(e) => {
                    setShowValidationError(false);
                    onChangeConfig({ ...config, teamKontraName: e.target.value });
                  }}
                  placeholder={t.teamNamePlaceholderKontra}
                  className="w-full h-11 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-5 pt-2 border-t border-zinc-200 dark:border-white/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">{t.team1NameLabel} *</span>
                  <input
                    type="text"
                    maxLength={80}
                    data-testid="input-team1-name"
                    value={config.team1Name}
                    onChange={(e) => {
                      setShowValidationError(false);
                      onChangeConfig({ ...config, team1Name: e.target.value });
                    }}
                    placeholder={t.teamNamePlaceholder1}
                    className="w-full h-11 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">{t.team2NameLabel} *</span>
                  <input
                    type="text"
                    maxLength={80}
                    data-testid="input-team2-name"
                    value={config.team2Name}
                    onChange={(e) => {
                      setShowValidationError(false);
                      onChangeConfig({ ...config, team2Name: e.target.value });
                    }}
                    placeholder={t.teamNamePlaceholder2}
                    className="w-full h-11 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white"
                  />
                </label>
              </div>

              {/* Optional On-Screen Motion Text + Voice-to-Text */}
              <div className="rounded-2xl border border-zinc-200 dark:border-white/10 p-4 bg-white/45 dark:bg-white/[0.02] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{t.motionTextToggleLabel}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {t.motionTextToggleDesc}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.motionTextEnabled}
                    onClick={() =>
                      onChangeConfig({ ...config, motionTextEnabled: !config.motionTextEnabled })
                    }
                    className={`min-h-[38px] px-4 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
                      config.motionTextEnabled
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                        : 'bg-zinc-200 text-zinc-700 dark:bg-white/10 dark:text-zinc-300'
                    }`}
                  >
                    {config.motionTextEnabled ? t.on : t.off}
                  </button>
                </div>

                {config.motionTextEnabled && (
                  <div className="space-y-2.5 pt-2 border-t border-zinc-200 dark:border-white/10">
                    <textarea
                      rows={3}
                      maxLength={800}
                      value={config.motionText}
                      onChange={(e) => onChangeConfig({ ...config, motionText: e.target.value })}
                      placeholder={t.motionTextareaPlaceholder}
                      className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 p-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={toggleVoiceDictation}
                        className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl text-xs font-bold transition cursor-pointer ${
                          isListening
                            ? 'bg-red-600 text-white'
                            : 'border border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10'
                        }`}
                      >
                        {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        {isListening ? t.voiceToTextStop : t.voiceToTextBtn}
                      </button>

                      {isListening && (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          {interimTranscript || t.voiceToTextListening}
                        </span>
                      )}
                    </div>
                    {speechError && (
                      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-300">
                        {speechError}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Case Building Duration */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div>
                  <div className="text-sm font-semibold">{t.caseBuildingDurationLabel}</div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                    {t.caseBuildingDurationDesc}
                  </p>
                </div>
                <ScrollWheelPicker
                  title={t.caseBuildingTitle}
                  durationMs={config.caseBuildingDurationMs}
                  minMinutes={1}
                  maxMinutes={30}
                  minutesLabel={t.minutes}
                  secondsLabel={t.seconds}
                  onChange={(ms) => onChangeConfig({ ...config, caseBuildingDurationMs: ms })}
                />
              </div>
            </div>
          )}

          {showValidationError && !validation.valid && (
            <div
              data-testid="setup-validation-error"
              className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-600 dark:text-red-300"
            >
              {validation.errorType === 'prepared_pair'
                ? t.preparedPairValidationError
                : t.impromptuTeamsValidationError}
            </div>
          )}
        </section>

        {/* 2. Konfigurasi Pengenalan Tim */}
        <section className="glass-surface rounded-3xl p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">{t.sectionTeams}</h2>
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-zinc-200 dark:border-white/10 p-4 bg-white/50 dark:bg-white/[0.03]">
            <div>
              <div className="text-sm font-semibold">{t.teamIntroLabel}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t.teamIntroDesc}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.includeTeamIntro}
              onClick={() =>
                onChangeConfig({ ...config, includeTeamIntro: !config.includeTeamIntro })
              }
              className={`min-h-[40px] px-5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
                config.includeTeamIntro
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'bg-zinc-200 text-zinc-700 dark:bg-white/10 dark:text-zinc-300'
              }`}
            >
              {config.includeTeamIntro ? t.on : t.off}
            </button>
          </div>
        </section>

        {/* 2. Durasi Pidato (Scroll Wheel Pickers) */}
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold">{t.sectionSpeechDurations}</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.sharedDurationNote}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <ScrollWheelPicker
              title={t.speaker1}
              durationMs={config.speaker1Ms}
              minutesLabel={t.minutes}
              secondsLabel={t.seconds}
              onChange={(ms) => onChangeConfig({ ...config, speaker1Ms: ms })}
            />
            <ScrollWheelPicker
              title={t.speaker2}
              durationMs={config.speaker2Ms}
              minutesLabel={t.minutes}
              secondsLabel={t.seconds}
              onChange={(ms) => onChangeConfig({ ...config, speaker2Ms: ms })}
            />
            <ScrollWheelPicker
              title={t.speaker3}
              durationMs={config.speaker3Ms}
              minutesLabel={t.minutes}
              secondsLabel={t.seconds}
              onChange={(ms) => onChangeConfig({ ...config, speaker3Ms: ms })}
            />
            <ScrollWheelPicker
              title={t.closingSpeech}
              durationMs={config.closingMs}
              minutesLabel={t.minutes}
              secondsLabel={t.seconds}
              onChange={(ms) => onChangeConfig({ ...config, closingMs: ms })}
            />
          </div>
        </section>

        {/* 3. Pengaturan POI / Interupsi */}
        <section className="glass-surface rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold">{t.sectionPoi}</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t.poiClosingDisabledNote}
              </p>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-zinc-200/80 dark:bg-white/10">
              <button
                type="button"
                onClick={() => onChangeConfig({ ...config, poiEnabled: true })}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  config.poiEnabled
                    ? 'bg-emerald-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.on}
              </button>
              <button
                type="button"
                onClick={() => onChangeConfig({ ...config, poiEnabled: false })}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  !config.poiEnabled
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.off}
              </button>
            </div>
          </div>

          {config.poiEnabled && (
            <div className="space-y-5 pt-2 border-t border-zinc-200 dark:border-white/10">
              {/* KONFIRMASI INTERUPSI Toggle */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-zinc-200 dark:border-white/10 p-4 bg-white/45 dark:bg-white/[0.02]">
                <div>
                  <div className="text-sm font-bold">{t.poiConfirmationLabel}</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {t.poiConfirmationDesc}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="toggle-poi-confirmation"
                  aria-checked={config.poiConfirmationEnabled}
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      poiConfirmationEnabled: !config.poiConfirmationEnabled,
                    })
                  }
                  className={`min-h-[40px] px-5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
                    config.poiConfirmationEnabled
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'bg-zinc-200 text-zinc-700 dark:bg-white/10 dark:text-zinc-300'
                  }`}
                >
                  {config.poiConfirmationEnabled ? t.on : t.off}
                </button>
              </div>

              <div>
                <div className="text-sm font-semibold mb-2">{t.poiDurationLabel}</div>
                <div className="flex flex-wrap gap-2">
                  {POI_DURATION_OPTIONS_SEC.map((sec) => {
                    const active = config.poiDurationMs === sec * 1000;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, poiDurationMs: sec * 1000 })}
                        className={`min-h-[40px] px-4 rounded-xl text-xs font-mono-tabular font-semibold border transition cursor-pointer ${
                          active
                            ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                            : 'border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10'
                        }`}
                      >
                        {sec}s
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-semibold mb-2">{t.poiOpenAfterLabel}</div>
                  <div className="flex flex-wrap gap-2">
                    {POI_WINDOW_OPTIONS_SEC.map((sec) => {
                      const active = config.poiOpenAfterMs === sec * 1000;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => onChangeConfig({ ...config, poiOpenAfterMs: sec * 1000 })}
                          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-mono-tabular font-semibold border transition cursor-pointer ${
                            active
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                              : 'border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10'
                          }`}
                        >
                          {formatClockMs(sec * 1000)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-sm font-semibold mb-2">{t.poiCloseBeforeLabel}</div>
                  <div className="flex flex-wrap gap-2">
                    {POI_WINDOW_OPTIONS_SEC.map((sec) => {
                      const active = config.poiCloseBeforeMs === sec * 1000;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() =>
                            onChangeConfig({ ...config, poiCloseBeforeMs: sec * 1000 })
                          }
                          className={`min-h-[40px] px-3.5 rounded-xl text-xs font-mono-tabular font-semibold border transition cursor-pointer ${
                            active
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                              : 'border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10'
                          }`}
                        >
                          {formatClockMs(sec * 1000)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {poiWindowInvalid && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-300">
                  {t.poiWindowWarning}
                </div>
              )}

              <div>
                <div className="text-sm font-semibold mb-3">{t.poiAllowedSpeakersLabel}</div>
                <div className="space-y-3">
                  {(
                    [
                      { num: 1 as const, label: t.speaker1, quota: config.poiQuota1 ?? 0 },
                      { num: 2 as const, label: t.speaker2, quota: config.poiQuota2 ?? 0 },
                      { num: 3 as const, label: t.speaker3, quota: config.poiQuota3 ?? 0 },
                    ]
                  ).map((sp) => {
                    const enabled = config.poiAllowedSpeakers.includes(sp.num);
                    return (
                      <div
                        key={sp.num}
                        data-testid={`setup-poi-speaker-${sp.num}`}
                        className="rounded-2xl border border-zinc-200 dark:border-white/10 p-3.5 bg-white/45 dark:bg-white/[0.02] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center justify-between sm:justify-start gap-3">
                          <span className="text-xs font-bold">{sp.label}</span>
                          <span className="text-[11px] font-mono-tabular text-zinc-500 dark:text-zinc-400">
                            {!enabled
                              ? t.off
                              : sp.quota === 0
                              ? t.poiQuotaUnlimited
                              : `${t.poiQuotaMaxPrefix} ${sp.quota} ${t.poiQuotaTimesUnit}`}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSpeakerPoiQuota(sp.num, 'OFF')}
                            className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                              !enabled
                                ? 'bg-red-600 text-white border-red-600'
                                : 'border-zinc-300 dark:border-white/15 text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            {t.off}
                          </button>
                          {[1, 2, 3, 4, 5].map((limitVal) => {
                            const active = enabled && sp.quota === limitVal;
                            return (
                              <button
                                key={limitVal}
                                type="button"
                                onClick={() => setSpeakerPoiQuota(sp.num, limitVal)}
                                className={`min-h-[34px] px-3 rounded-lg text-xs font-mono-tabular font-bold border transition cursor-pointer ${
                                  active
                                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                                    : 'border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10'
                                }`}
                              >
                                {limitVal}x
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setSpeakerPoiQuota(sp.num, 0)}
                            className={`min-h-[34px] px-3.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                              enabled && sp.quota === 0
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10'
                            }`}
                          >
                            {t.poiQuotaUnlimited}
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Closing Speech strictly locked OFF */}
                  <div className="rounded-2xl border border-zinc-200/70 dark:border-white/10 p-3.5 bg-zinc-100/60 dark:bg-white/[0.02] flex items-center justify-between gap-3 opacity-80">
                    <span className="text-xs font-semibold">{t.closingSpeech}</span>
                    <span className="text-xs font-bold text-red-600 dark:text-red-400">
                      {t.off} · {t.poiClosingDisabledNote}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 4. Pengaturan Overtime */}
        <section className="glass-surface rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold">{t.sectionOvertime}</h2>
            <div className="inline-flex p-1 rounded-xl bg-zinc-200/80 dark:bg-white/10">
              <button
                type="button"
                onClick={() => onChangeConfig({ ...config, overtimeEnabled: true })}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  config.overtimeEnabled
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.on}
              </button>
              <button
                type="button"
                onClick={() => onChangeConfig({ ...config, overtimeEnabled: false })}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  !config.overtimeEnabled
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.off}
              </button>
            </div>
          </div>

          {config.overtimeEnabled && (
            <div className="pt-2 border-t border-zinc-200 dark:border-white/10">
              <div className="text-sm font-semibold mb-2">{t.overtimeDurationLabel}</div>
              <div className="flex flex-wrap gap-2">
                {OVERTIME_DURATION_OPTIONS_SEC.map((sec) => {
                  const active = config.overtimeDurationMs === sec * 1000;
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, overtimeDurationMs: sec * 1000 })}
                      className={`min-h-[40px] px-4 rounded-xl text-xs font-mono-tabular font-semibold border transition cursor-pointer ${
                        active
                          ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                          : 'border-zinc-300 dark:border-white/15 hover:bg-zinc-100 dark:hover:bg-white/10'
                      }`}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 5. Automatic Voice System & 6. Bell System */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 5. Automatic Voice System */}
          <section className="glass-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Volume2 className="w-5 h-5" />
                <h2 className="font-display text-lg font-bold">{t.sectionVoice}</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeVoiceConfig({ ...voiceConfig, enabled: !voiceConfig.enabled })
                }
                className={`px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  voiceConfig.enabled
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'bg-zinc-200 text-zinc-700 dark:bg-white/10 dark:text-zinc-300'
                }`}
              >
                {voiceConfig.enabled ? t.on : t.off}
              </button>
            </div>

            <div>
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
                {t.voiceProfileLabel}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'formal_classic', label: t.voiceClassic },
                    { id: 'crisp_alto', label: t.voiceAlto },
                    { id: 'deep_baritone', label: t.voiceBaritone },
                  ] as { id: VoiceProfileId; label: string }[]
                ).map((vp) => (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => onChangeVoiceConfig({ ...voiceConfig, voiceProfile: vp.id })}
                    className={`min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      voiceConfig.voiceProfile === vp.id
                        ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                        : 'border-zinc-300 dark:border-white/15'
                    }`}
                  >
                    {vp.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium mb-1.5">
                <span>{t.volumeLabel}</span>
                <span className="font-mono-tabular">{Math.round(voiceConfig.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(voiceConfig.volume * 100)}
                onChange={(e) =>
                  onChangeVoiceConfig({ ...voiceConfig, volume: Number(e.target.value) / 100 })
                }
                aria-label={t.volumeLabel}
                className="w-full accent-zinc-950 dark:accent-white cursor-pointer"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  void soundEngine.unlock().then(() =>
                    soundEngine.previewVoiceSample(language, voiceConfig)
                  );
                }}
                className="min-h-[40px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
              >
                {t.previewVoice}
              </button>
              <button
                type="button"
                onClick={() => {
                  void soundEngine.unlock().then(() =>
                    soundEngine.previewAllAnnouncements(language, voiceConfig)
                  );
                }}
                className="min-h-[40px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
              >
                {t.previewAllAnnouncements}
              </button>
            </div>
          </section>

          {/* 6. Bell System */}
          <section className="glass-surface rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Bell className="w-5 h-5" />
                <h2 className="font-display text-lg font-bold">{t.sectionBell}</h2>
              </div>
              <button
                type="button"
                onClick={() => onChangeBellConfig({ ...bellConfig, enabled: !bellConfig.enabled })}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  bellConfig.enabled
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'bg-zinc-200 text-zinc-700 dark:bg-white/10 dark:text-zinc-300'
                }`}
              >
                {bellConfig.enabled ? t.on : t.off}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeBellConfig({ ...bellConfig, soundType: 'electronic' })}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  bellConfig.soundType === 'electronic'
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                    : 'border-zinc-300 dark:border-white/15'
                }`}
              >
                {t.bellTypeElectronic}
              </button>
              <button
                type="button"
                onClick={() => onChangeBellConfig({ ...bellConfig, soundType: 'gavel' })}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  bellConfig.soundType === 'gavel'
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                    : 'border-zinc-300 dark:border-white/15'
                }`}
              >
                {t.bellTypeGavel}
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium mb-1.5">
                <span>{t.volumeLabel}</span>
                <span className="font-mono-tabular">{Math.round(bellConfig.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(bellConfig.volume * 100)}
                onChange={(e) =>
                  onChangeBellConfig({ ...bellConfig, volume: Number(e.target.value) / 100 })
                }
                aria-label={t.volumeLabel}
                className="w-full accent-zinc-950 dark:accent-white cursor-pointer"
              />
            </div>

            <div className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200 dark:border-white/10 p-3">
              <div className="min-w-0">
                <p id="poi-buzzer-label" className="text-xs font-bold">{t.poiBuzzerLabel}</p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{t.poiBuzzerDesc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={bellConfig.poiBuzzerEnabled}
                aria-labelledby="poi-buzzer-label"
                onClick={() => onChangeBellConfig({ ...bellConfig, poiBuzzerEnabled: !bellConfig.poiBuzzerEnabled })}
                className={`shrink-0 min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer transition ${
                  bellConfig.poiBuzzerEnabled
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'bg-zinc-200 text-zinc-700 dark:bg-white/10 dark:text-zinc-300'
                }`}
              >
                {bellConfig.poiBuzzerEnabled ? t.on : t.off}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                void soundEngine.unlock().then(() => soundEngine.previewBell(bellConfig));
              }}
              className="min-h-[40px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
            >
              {t.previewBell}
            </button>
          </section>
        </div>

        {/* 7. Ringkasan Konfigurasi */}
        <section className="glass-surface rounded-3xl p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">{t.sectionSummary}</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{t.sessionSequenceLabel}</p>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {sessions.map((s, idx) => {
              const quotaVal =
                s.speakerNumber === 1
                  ? config.poiQuota1
                  : s.speakerNumber === 2
                  ? config.poiQuota2
                  : s.speakerNumber === 3
                  ? config.poiQuota3
                  : null;
              const poiAllowed =
                config.poiEnabled &&
                s.speakerNumber !== null &&
                config.poiAllowedSpeakers.includes(s.speakerNumber);
              return (
                <div
                  key={s.id}
                  className="rounded-2xl border border-zinc-200 dark:border-white/10 px-3.5 py-3 bg-white/50 dark:bg-white/[0.03] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono-tabular text-zinc-500 dark:text-zinc-400">
                      {String(idx + 1).padStart(2, '0')}
                    </div>
                    <div className="text-xs font-semibold truncate">
                      {formatSessionLabel(s, language, teamNamesForPreview)}
                    </div>
                    {s.role !== 'INTRO' && (
                      <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {poiAllowed
                          ? quotaVal === 0
                            ? `${t.poiCounterPrefix}: ${t.poiQuotaUnlimited}`
                            : `${t.poiCounterPrefix}: ${t.poiQuotaMaxPrefix} ${quotaVal} ${t.poiQuotaTimesUnit}`
                          : `${t.poiCounterPrefix}: ${t.off}`}
                      </div>
                    )}
                  </div>
                  <span className="font-mono-tabular text-xs font-bold shrink-0">
                    {s.role === 'INTRO' ? '∞' : formatClockMs(s.initialDurationMs)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* 8. Remote Control */}
        <section className="glass-surface rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5" />
                <h2 className="font-display text-lg font-bold">{t.sectionRemote}</h2>
              </div>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                {t.remoteScanDesc}
              </p>
            </div>

            {!remoteEnabled ? (
              <button
                type="button"
                disabled={enablingRemote}
                onClick={() => void handleEnableRemote()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold hover:opacity-90 transition cursor-pointer shrink-0 disabled:opacity-50"
              >
                {t.enableRemoteBtn}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onRegenerateRemote()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t.resetRemoteBtn}
              </button>
            )}
          </div>

          {remoteEnabled && (
            <div
              data-testid="remote-qr-container"
              className="mt-6 pt-5 border-t border-zinc-200 dark:border-white/10 flex flex-col md:flex-row items-center gap-6"
            >
              <div className="p-4 rounded-2xl bg-white shadow-sm border border-zinc-200 shrink-0">
                <QRCodeSVG value={remoteUrl} size={172} level="M" includeMargin={false} />
              </div>
              <div className="flex-1 min-w-0 space-y-3 w-full">
                <div className="flex items-center gap-3 text-sm font-semibold">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      remoteConnected ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span>{remoteConnected ? t.remoteConnected : t.remoteWaiting}</span>
                  <span className="text-zinc-400">·</span>
                  <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
                    {sessionId.slice(0, 10)}
                  </span>
                </div>

                <div className="text-2xl font-bold font-mono-tabular tracking-[0.2em] break-all select-all text-zinc-900 dark:text-white">
                  {sessionId}{sessionToken}
                </div>
                <div className="rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 px-3.5 py-2.5 text-xs font-mono-tabular break-all text-zinc-700 dark:text-zinc-300">
                  {remoteUrl}
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? t.copied : t.copyRemoteLink}
                  </button>
                  <a
                    href={remoteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {t.openRemoteInTab}
                  </a>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Bottom Launch Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-zinc-200 dark:border-white/10 bg-zinc-50/90 dark:bg-zinc-950/90 backdrop-blur-xl px-4 sm:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="text-xs text-zinc-500 dark:text-zinc-400 hidden sm:block">
            {sessions.length} {t.sessionCounter} · {t.teamPro} / {t.teamKontra}
          </div>
          <button
            type="button"
            data-testid="launch-monitor-btn"
            onClick={handleLaunchClick}
            className="w-full sm:w-auto min-h-[48px] px-8 py-3 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-display font-bold text-sm hover:opacity-90 transition cursor-pointer"
          >
            {t.launchDashboard}
          </button>
        </div>
      </div>
    </div>
  );
};
