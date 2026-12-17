import { DurationRow } from './DurationRow';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Clock,
  History,
  Navigation,
  Power,
  QrCode,
  RotateCcw,
  Settings,
  SkipForward,
  Unplug,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  formatClockMs,
  formatElapsedClockMs,
  getEffectiveTeamNames,
  getLiveStats,
  getMainRemainingMs,
  getOvertimeRemainingMs,
  isPoiWindowValid,
  validateConfigTiming,
  type ConfigTimingError,
} from '../engine/matchEngine';
import { formatSessionLabel, getTranslations } from '../i18n/translations';
import type {
  BellConfig,
  DebateMatchState,
  MatchConfig,
  MatchEvent,
  MobileLayoutMode,
  MobileLayoutStyle,
  MobileOrientation,
  VoiceConfig,
  VoiceProfileId,
} from '../types/debate';

export type DashboardModalKind = 'time' | 'navigation' | 'settings' | 'more' | 'history' | null;

interface DashboardModalsProps {
  activeModal: DashboardModalKind;
  state: DebateMatchState;
  events: MatchEvent[];
  nowMs: number;
  isOnline: boolean;
  remoteEnabled: boolean;
  isMobileContext?: boolean;
  mobileMode?: MobileLayoutMode;
  mobileOrientation?: MobileOrientation;
  mobileLayoutStyle?: MobileLayoutStyle;
  onChangeMobileMode?: (mode: MobileLayoutMode) => void;
  onChangeMobileOrientation?: (orientation: MobileOrientation) => void;
  onChangeMobileLayoutStyle?: (style: MobileLayoutStyle) => void;
  onClose: () => void;
  onAdjustTime: (deltaMs: number) => void;
  onSetRemainingTime: (ms: number) => void;
  onRestoreInitialDuration: () => void;
  onStopMainTimer: () => void;
  onPauseOvertime: () => void;
  onResumeOvertime: () => void;
  onStopOvertime: () => void;
  onSetOvertimeRemaining: (ms: number) => void;
  onSelectSession: (idx: number) => void;
  onSkipSession: () => void;
  onRepeatSession: () => void;
  onReturnToActiveSession: () => void;
  onUpdateConfig: (cfg: MatchConfig, applyToCurrent: boolean) => void;
  onUpdateBellConfig: (bc: BellConfig) => void;
  onUpdateVoiceConfig: (vc: VoiceConfig) => void;
  onEnableRemote: () => Promise<void>;
  onDisconnectRemote: () => void;
  onEndMatch: () => void;
  onCancelMatch: () => void;
  onSetSessionDuration: (sessionIndex: number, durationMs: number) => void;
  onTestSound: (kind: 'bell' | 'buzzer' | 'voice') => void;
  onRestartMatch: () => void;
}

export const DashboardModals: React.FC<DashboardModalsProps> = ({
  activeModal,
  state,
  events,
  nowMs,
  isOnline,
  remoteEnabled,
  isMobileContext,
  mobileMode,
  mobileOrientation,
  mobileLayoutStyle,
  onChangeMobileMode,
  onChangeMobileOrientation,
  onChangeMobileLayoutStyle,
  onClose,
  onAdjustTime,
  onSetRemainingTime,
  onRestoreInitialDuration,
  onStopMainTimer,
  onPauseOvertime,
  onResumeOvertime,
  onStopOvertime,
  onSetOvertimeRemaining,
  onSelectSession,
  onSkipSession,
  onRepeatSession,
  onReturnToActiveSession,
  onUpdateConfig,
  onUpdateBellConfig,
  onUpdateVoiceConfig,
  onEnableRemote,
  onDisconnectRemote,
  onEndMatch,
  onCancelMatch,
  onSetSessionDuration,
  onTestSound,
  onRestartMatch,
}) => {
  const t = getTranslations(state.language);
  const currentRemSec = Math.ceil(getMainRemainingMs(state, nowMs) / 1000);
  const [customMin, setCustomMin] = useState(Math.floor(currentRemSec / 60));
  const [customSec, setCustomSec] = useState(currentRemSec % 60);

  const otRemSec = Math.ceil(getOvertimeRemainingMs(state, nowMs) / 1000);
  const [customOtSec, setCustomOtSec] = useState(otRemSec);

  // Local draft config for Settings modal
  const [draftConfig, setDraftConfig] = useState<MatchConfig>(state.config);
  const [pendingDurationPrompt, setPendingDurationPrompt] = useState<MatchConfig | null>(null);

  useEffect(() => {
    if (activeModal === 'settings') {
      setDraftConfig(state.config);
      setPendingDurationPrompt(null);
    }
  }, [activeModal, state.config]);

  const setDraftSpeakerQuota = (num: 1 | 2 | 3, quota: number | 'OFF') => {
    if (quota === 'OFF') {
      setDraftConfig((prev) => ({
        ...prev,
        poiAllowedSpeakers: prev.poiAllowedSpeakers.filter((n) => n !== num),
      }));
      return;
    }
    const quotaKey = num === 1 ? 'poiQuota1' : num === 2 ? 'poiQuota2' : 'poiQuota3';
    setDraftConfig((prev) => ({
      ...prev,
      poiAllowedSpeakers: prev.poiAllowedSpeakers.includes(num)
        ? prev.poiAllowedSpeakers
        : [...prev.poiAllowedSpeakers, num].sort(),
      [quotaKey]: quota,
    }));
  };

  const remoteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.pathname = '/remote';
    url.search = `?code=${state.sessionId}${state.sessionToken}`;
    url.hash = '';
    return url.toString();
  }, [state.sessionId, state.sessionToken]);

  if (!activeModal) return null;

  const currentSession = state.sessions[state.currentSessionIndex];
  const remoteIsConnected = state.remoteConnectedAtMs > 0 && !state.revoked;
  const effectiveTeamNames = getEffectiveTeamNames(state);
  const timeControlsDisabled =
    state.timerState.phase === 'INTRO' || state.matchStage === 'SPINNER';

  const configErrors: ConfigTimingError[] = validateConfigTiming(draftConfig);
  const configErrorText: Record<ConfigTimingError, string> = {
    SPEAKER_DURATION_RANGE: t.cfgErrSpeakerRange,
    CLOSING_DURATION_RANGE: t.cfgErrClosingRange,
    CASE_BUILDING_RANGE: t.cfgErrCaseBuildingRange,
    POI_DURATION_RANGE: t.cfgErrPoiDuration,
    POI_WINDOW_INVALID: t.cfgErrPoiWindow,
    POI_NO_SPEAKER: t.cfgErrPoiNoSpeaker,
    OVERTIME_RANGE: t.cfgErrOvertimeRange,
  };
  const liveStats = getLiveStats(state);

  const handleSaveSettings = () => {
    if (configErrors.length > 0) return;
    const activeRole = currentSession.role;
    const activeDurationChanged =
      (activeRole === 'SPEAKER_1' && draftConfig.speaker1Ms !== state.config.speaker1Ms) ||
      (activeRole === 'SPEAKER_2' && draftConfig.speaker2Ms !== state.config.speaker2Ms) ||
      (activeRole === 'SPEAKER_3' && draftConfig.speaker3Ms !== state.config.speaker3Ms) ||
      (activeRole === 'CLOSING' && draftConfig.closingMs !== state.config.closingMs);

    if (activeDurationChanged && state.matchStatus === 'IN_PROGRESS') {
      setPendingDurationPrompt(draftConfig);
      return;
    }
    onUpdateConfig(draftConfig, true);
    onClose();
  };

  const formatSource = (src: MatchEvent['source']) => {
    if (src === 'MONITOR') return t.sourceMonitor;
    if (src === 'REMOTE') return t.sourceRemote;
    return t.sourceSystem;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="glass-surface w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-3xl overflow-hidden text-zinc-950 dark:text-zinc-50">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-zinc-200 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            {activeModal === 'time' && <Clock className="w-5 h-5" />}
            {activeModal === 'navigation' && <Navigation className="w-5 h-5" />}
            {activeModal === 'settings' && <Settings className="w-5 h-5" />}
            {activeModal === 'more' && <QrCode className="w-5 h-5" />}
            {activeModal === 'history' && <History className="w-5 h-5" />}
            <h2 className="font-display text-lg font-bold">
              {activeModal === 'time' && t.menuTime}
              {activeModal === 'navigation' && t.menuNavigation}
              {activeModal === 'settings' && t.menuSettings}
              {activeModal === 'more' && t.menuMore}
              {activeModal === 'history' && t.activityHistory}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-xl border border-zinc-200 dark:border-white/15 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {activeModal === 'time' && (
            <>
              <div className="rounded-2xl bg-zinc-100/70 dark:bg-white/5 px-4 py-3 flex items-baseline justify-between">
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">{t.durationCurrent}</span>
                <span className="font-mono-tabular text-2xl font-bold">
                  {formatClockMs(getMainRemainingMs(state, nowMs))}
                </span>
              </div>
              <div>
                <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2.5">
                  {t.addTime} / {t.subtractTime}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[-30000, -15000, 15000, 30000].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      disabled={timeControlsDisabled}
                      onClick={() => onAdjustTime(delta)}
                      className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-white/15 font-mono-tabular text-sm font-bold hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                    >
                      {delta > 0 ? `+${delta / 1000}s` : `${delta / 1000}s`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-white/10">
                <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2.5">
                  {t.setRemainingTime}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={customMin}
                      onChange={(e) => setCustomMin(Math.max(0, Math.min(60, Number(e.target.value))))}
                      aria-label={t.minutes}
                      className="w-20 h-11 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 font-mono-tabular text-center font-bold"
                    />
                    <span className="font-bold">:</span>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={customSec}
                      onChange={(e) => setCustomSec(Math.max(0, Math.min(59, Number(e.target.value))))}
                      aria-label={t.seconds}
                      className="w-20 h-11 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 font-mono-tabular text-center font-bold"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={timeControlsDisabled}
                    onClick={() => {
                      onSetRemainingTime((customMin * 60 + customSec) * 1000);
                      onClose();
                    }}
                    className="min-h-[44px] px-5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-40"
                  >
                    {t.apply}
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-white/10 space-y-3">
                <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {t.durationPanelTitle}
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{t.durationOfflineNote}</p>
                {state.sessions
                  .filter((s) => s.role !== 'INTRO')
                  .map((s) => {
                    const locked = s.completed || s.skipped;
                    const isActive =
                      s.index === state.currentSessionIndex &&
                      state.matchStage === 'DEBATE' &&
                      state.timerState.status !== 'IDLE';
                    return (
                      <DurationRow
                        key={`dur-${s.id}`}
                        label={`${s.index + 1}. ${formatSessionLabel(s, state.language, effectiveTeamNames)}`}
                        currentMs={s.initialDurationMs}
                        minMs={10_000}
                        maxMs={3_600_000}
                        rangeHint={t.durationRangeSession}
                        needsConfirm={isActive}
                        note={isActive ? t.durationActiveNote : undefined}
                        disabled={locked}
                        disabledReason={locked ? t.durationSessionLocked : undefined}
                        labels={{ current: t.durationCurrent, next: t.durationNew, save: t.durationSave, confirm: t.durationConfirm }}
                        onSave={(ms) => onSetSessionDuration(s.index, ms)}
                      />
                    );
                  })}
                {state.config.motionType === 'impromptu' && (
                  <DurationRow
                    label={t.durationCaseBuilding}
                    currentMs={state.config.caseBuildingDurationMs}
                    minMs={10_000}
                    maxMs={3_600_000}
                    rangeHint={t.durationRangeSession}
                    needsConfirm={state.matchStage === 'CASE_BUILDING'}
                    note={state.matchStage === 'CASE_BUILDING' ? t.durationNextOnly : undefined}
                    labels={{ current: t.durationCurrent, next: t.durationNew, save: t.durationSave, confirm: t.durationConfirm }}
                    onSave={(ms) => onUpdateConfig({ ...state.config, caseBuildingDurationMs: ms }, false)}
                  />
                )}
                {state.config.poiEnabled && (
                  <DurationRow
                    label={t.durationPoi}
                    currentMs={state.config.poiDurationMs}
                    minMs={5_000}
                    maxMs={300_000}
                    rangeHint={t.durationRangePoi}
                    needsConfirm={false}
                    note={t.durationNextOnly}
                    labels={{ current: t.durationCurrent, next: t.durationNew, save: t.durationSave, confirm: t.durationConfirm }}
                    onSave={(ms) => onUpdateConfig({ ...state.config, poiDurationMs: ms }, false)}
                  />
                )}
                {state.config.overtimeEnabled && (
                  <DurationRow
                    label={t.durationOvertime}
                    currentMs={state.config.overtimeDurationMs}
                    minMs={5_000}
                    maxMs={600_000}
                    rangeHint={t.durationRangeOvertime}
                    needsConfirm={state.overtimeState.active}
                    note={t.durationNextOnly}
                    labels={{ current: t.durationCurrent, next: t.durationNew, save: t.durationSave, confirm: t.durationConfirm }}
                    onSave={(ms) => onUpdateConfig({ ...state.config, overtimeDurationMs: ms }, false)}
                  />
                )}
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-white/10 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onRestoreInitialDuration();
                    onClose();
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  {t.restoreInitialDuration}
                </button>
                <button
                  type="button"
                  disabled={state.timerState.phase !== 'MAIN'}
                  onClick={() => {
                    onStopMainTimer();
                    onClose();
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-red-500/40 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-500/10 disabled:opacity-40 cursor-pointer"
                >
                  {t.stopMainTimer}
                </button>
              </div>

              {state.overtimeState.active && (
                <div className="pt-4 border-t border-zinc-200 dark:border-white/10 space-y-3">
                  <div className="text-xs font-bold text-red-600 dark:text-red-400">
                    {t.statusOvertime}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {state.overtimeState.paused ? (
                      <button
                        type="button"
                        onClick={onResumeOvertime}
                        className="min-h-[44px] px-4 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
                      >
                        {t.resumeOvertime}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onPauseOvertime}
                        className="min-h-[44px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-bold cursor-pointer"
                      >
                        {t.pauseOvertime}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onStopOvertime();
                        onClose();
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-xs font-bold cursor-pointer"
                    >
                      {t.stopOvertime}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={customOtSec}
                      onChange={(e) => setCustomOtSec(Math.max(1, Math.min(300, Number(e.target.value))))}
                      aria-label={t.setOvertimeRemaining}
                      className="w-24 h-10 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-3 font-mono-tabular text-sm font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => onSetOvertimeRemaining(customOtSec * 1000)}
                      className="min-h-[40px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer"
                    >
                      {t.setOvertimeRemaining}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {activeModal === 'navigation' && (
            <>
              <div className="rounded-2xl border border-zinc-200 dark:border-white/10 p-3.5">
                <div className="text-xs font-bold text-zinc-500 dark:text-zinc-400 mb-2.5">
                  {t.statsLiveTitle}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  {[
                    [t.statsSessionsDone, `${liveStats.completedSessions}/${liveStats.totalSessions}`],
                    [t.statsSessionsRemaining, String(liveStats.remainingSessions)],
                    [t.statsPoiPro, String(liveStats.poiReceivedPro)],
                    [t.statsPoiKontra, String(liveStats.poiReceivedKontra)],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-zinc-100/70 dark:bg-white/5 px-2 py-2.5">
                      <div className="text-lg font-bold font-mono-tabular">{value}</div>
                      <div className="text-[10.5px] leading-tight text-zinc-500 dark:text-zinc-400">
                        {label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-3">
                  {t.selectSpeaker}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {state.sessions.map((s) => {
                    const isCurrent = s.index === state.currentSessionIndex;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onSelectSession(s.index);
                          onClose();
                        }}
                        className={`text-left rounded-2xl p-3.5 border transition cursor-pointer flex items-center justify-between gap-2 ${
                          isCurrent
                            ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                            : 'border-zinc-200 dark:border-white/10 hover:bg-zinc-100 dark:hover:bg-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono-tabular opacity-65">
                            {String(s.index + 1).padStart(2, '0')}
                          </div>
                          <div className="text-xs font-bold truncate">
                            {formatSessionLabel(s, state.language, effectiveTeamNames)}
                          </div>
                        </div>
                        <span className="flex flex-col items-end gap-0.5 shrink-0">
                          <span className="font-mono-tabular text-xs font-semibold">
                            {s.role === 'INTRO' ? '∞' : formatClockMs(s.initialDurationMs)}
                          </span>
                          <span className="text-[10px] font-semibold opacity-70">
                            {isCurrent
                              ? t.sessionStateActive
                              : s.skipped
                              ? t.sessionStateSkipped
                              : s.completed
                              ? t.sessionStateDone
                              : t.sessionStateUpcoming}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-200 dark:border-white/10 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSkipSession();
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                  {t.skipSession}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRepeatSession();
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.repeatSession}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onReturnToActiveSession();
                    onClose();
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  {t.returnToActiveSession}
                </button>
              </div>
            </>
          )}

          {activeModal === 'settings' && (
            <div className="space-y-6">
              {pendingDurationPrompt ? (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 space-y-4">
                  <p className="text-sm font-semibold">{t.confirmActiveDurationChange}</p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateConfig(pendingDurationPrompt, true);
                        setPendingDurationPrompt(null);
                        onClose();
                      }}
                      className="min-h-[44px] rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
                    >
                      {t.applyToCurrentSession}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateConfig(pendingDurationPrompt, false);
                        setPendingDurationPrompt(null);
                        onClose();
                      }}
                      className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer"
                    >
                      {t.applyToNextSessions}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDurationPrompt(null)}
                      className="min-h-[40px] rounded-xl text-xs font-medium text-zinc-500 cursor-pointer"
                    >
                      {t.cancel}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Speech Durations */}
                  <div>
                    <div className="text-xs font-bold text-zinc-500 dark:text-zinc-400 mb-3">
                      {t.sectionSpeechDurations}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {(
                        [
                          { key: 'speaker1Ms', label: t.speaker1 },
                          { key: 'speaker2Ms', label: t.speaker2 },
                          { key: 'speaker3Ms', label: t.speaker3 },
                          { key: 'closingMs', label: t.closingSpeech },
                        ] as const
                      ).map((item) => {
                        const secTotal = Math.round(draftConfig[item.key] / 1000);
                        const mins = Math.floor(secTotal / 60);
                        const secs = secTotal % 60;
                        return (
                          <div
                            key={item.key}
                            className="rounded-2xl border border-zinc-200 dark:border-white/10 p-3 space-y-2"
                          >
                            <div className="text-xs font-semibold">{item.label}</div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={30}
                                value={mins}
                                onChange={(e) => {
                                  const m = Math.max(0, Math.min(30, Number(e.target.value)));
                                  setDraftConfig({
                                    ...draftConfig,
                                    [item.key]: Math.max(10_000, (m * 60 + secs) * 1000),
                                  });
                                }}
                                aria-label={`${item.label} ${t.minutes}`}
                                className="w-16 h-9 rounded-lg border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 text-center font-mono-tabular text-xs font-bold"
                              />
                              <span>:</span>
                              <input
                                type="number"
                                min={0}
                                max={59}
                                value={secs}
                                onChange={(e) => {
                                  const s = Math.max(0, Math.min(59, Number(e.target.value)));
                                  setDraftConfig({
                                    ...draftConfig,
                                    [item.key]: Math.max(10_000, (mins * 60 + s) * 1000),
                                  });
                                }}
                                aria-label={`${item.label} ${t.seconds}`}
                                className="w-16 h-9 rounded-lg border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 text-center font-mono-tabular text-xs font-bold"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* POI & Overtime */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-zinc-200 dark:border-white/10">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">{t.poiStatusLabel}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftConfig({ ...draftConfig, poiEnabled: !draftConfig.poiEnabled })
                          }
                          className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                            draftConfig.poiEnabled
                              ? 'bg-emerald-600 text-white'
                              : 'bg-red-600 text-white'
                          }`}
                        >
                          {draftConfig.poiEnabled ? t.on : t.off}
                        </button>
                      </div>
                      {draftConfig.poiEnabled && (
                        <>
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 dark:border-white/10 px-3 py-2">
                            <span className="text-[11px] font-bold">{t.poiConfirmationLabel}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftConfig({
                                  ...draftConfig,
                                  poiConfirmationEnabled: !draftConfig.poiConfirmationEnabled,
                                })
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                draftConfig.poiConfirmationEnabled
                                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                  : 'bg-zinc-200 dark:bg-white/10'
                              }`}
                            >
                              {draftConfig.poiConfirmationEnabled ? t.on : t.off}
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[10, 15, 20, 25, 30].map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                  setDraftConfig({ ...draftConfig, poiDurationMs: sec * 1000 })
                                }
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold border cursor-pointer ${
                                  draftConfig.poiDurationMs === sec * 1000
                                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                    : 'border-zinc-300 dark:border-white/15'
                                }`}
                              >
                                {sec}s
                              </button>
                            ))}
                          </div>
                          <div className="space-y-1.5 pt-1">
                            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                              {t.poiQuotaLabel}
                            </div>
                            {(
                              [
                                { num: 1 as const, label: t.speaker1, quota: draftConfig.poiQuota1 ?? 0 },
                                { num: 2 as const, label: t.speaker2, quota: draftConfig.poiQuota2 ?? 0 },
                                { num: 3 as const, label: t.speaker3, quota: draftConfig.poiQuota3 ?? 0 },
                              ]
                            ).map((sp) => {
                              const enabled = draftConfig.poiAllowedSpeakers.includes(sp.num);
                              return (
                                <div key={sp.num} className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                                  <span className="font-semibold truncate">{sp.label}</span>
                                  <div className="flex flex-wrap gap-1">
                                    <button
                                      type="button"
                                      onClick={() => setDraftSpeakerQuota(sp.num, 'OFF')}
                                      className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
                                        !enabled
                                          ? 'bg-red-600 text-white border-red-600'
                                          : 'border-zinc-300 dark:border-white/15'
                                      }`}
                                    >
                                      {t.off}
                                    </button>
                                    {[1, 2, 3, 4, 5].map((q) => (
                                      <button
                                        key={q}
                                        type="button"
                                        onClick={() => setDraftSpeakerQuota(sp.num, q)}
                                        className={`px-2 py-0.5 rounded border font-mono-tabular font-bold cursor-pointer ${
                                          enabled && sp.quota === q
                                            ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                            : 'border-zinc-300 dark:border-white/15'
                                        }`}
                                      >
                                        {q}x
                                      </button>
                                    ))}
                                    <button
                                      type="button"
                                      onClick={() => setDraftSpeakerQuota(sp.num, 0)}
                                      className={`px-2 py-0.5 rounded border font-bold cursor-pointer ${
                                        enabled && sp.quota === 0
                                          ? 'bg-emerald-600 text-white border-emerald-600'
                                          : 'border-zinc-300 dark:border-white/15'
                                      }`}
                                    >
                                      {t.poiQuotaUnlimited}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                      {!isPoiWindowValid(
                        Math.min(draftConfig.speaker1Ms, draftConfig.speaker2Ms, draftConfig.speaker3Ms),
                        draftConfig.poiOpenAfterMs,
                        draftConfig.poiCloseBeforeMs
                      ) && (
                        <p className="text-[11px] text-red-500">{t.poiWindowWarning}</p>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">{t.overtimeStatusLabel}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftConfig({
                              ...draftConfig,
                              overtimeEnabled: !draftConfig.overtimeEnabled,
                            })
                          }
                          className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                            draftConfig.overtimeEnabled
                              ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                              : 'bg-zinc-200 dark:bg-white/10'
                          }`}
                        >
                          {draftConfig.overtimeEnabled ? t.on : t.off}
                        </button>
                      </div>
                      {draftConfig.overtimeEnabled && (
                        <div className="flex flex-wrap gap-1.5">
                          {[5, 10, 15, 20, 25, 30].map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              onClick={() =>
                                setDraftConfig({ ...draftConfig, overtimeDurationMs: sec * 1000 })
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular font-semibold border cursor-pointer ${
                                draftConfig.overtimeDurationMs === sec * 1000
                                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                                  : 'border-zinc-300 dark:border-white/15'
                              }`}
                            >
                              {sec}s
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bell & Voice Live Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-zinc-200 dark:border-white/10">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                          <Bell className="w-3.5 h-3.5" />
                          {t.sectionBell}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBellConfig({ ...state.bellConfig, enabled: !state.bellConfig.enabled })
                          }
                          className="px-3 py-1 rounded-lg border border-zinc-300 dark:border-white/15 text-xs font-bold cursor-pointer"
                        >
                          {state.bellConfig.enabled ? t.on : t.off}
                        </button>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBellConfig({ ...state.bellConfig, soundType: 'electronic' })
                          }
                          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border cursor-pointer truncate ${
                            state.bellConfig.soundType === 'electronic'
                              ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                              : 'border-zinc-300 dark:border-white/15'
                          }`}
                        >
                          {t.bellTypeElectronic}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBellConfig({ ...state.bellConfig, soundType: 'gavel' })
                          }
                          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold border cursor-pointer truncate ${
                            state.bellConfig.soundType === 'gavel'
                              ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                              : 'border-zinc-300 dark:border-white/15'
                          }`}
                        >
                          {t.bellTypeGavel}
                        </button>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 -mt-1">
                        {t.bellTypeScopeHint}
                      </p>
                      <div className="flex items-start justify-between gap-3 rounded-xl border border-zinc-200 dark:border-white/10 p-3">
                        <div className="min-w-0">
                          <p id="poi-buzzer-label" className="text-xs font-bold">{t.poiBuzzerLabel}</p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{t.poiBuzzerDesc}</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={state.bellConfig.poiBuzzerEnabled}
                          aria-labelledby="poi-buzzer-label"
                          onClick={() => onUpdateBellConfig({ ...state.bellConfig, poiBuzzerEnabled: !state.bellConfig.poiBuzzerEnabled })}
                          className={`shrink-0 min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer transition ${
                            state.bellConfig.poiBuzzerEnabled
                              ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                              : 'bg-zinc-200 text-zinc-700 dark:bg-white/10 dark:text-zinc-300'
                          }`}
                        >
                          {state.bellConfig.poiBuzzerEnabled ? t.on : t.off}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTestSound('bell')}
                        className="w-full py-1.5 rounded-lg border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer"
                      >
                        {t.previewBell}
                      </button>
                      {state.bellConfig.poiBuzzerEnabled && (
                        <button
                          type="button"
                          onClick={() => onTestSound('buzzer')}
                          className="w-full py-1.5 rounded-lg border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer"
                        >
                          {t.previewPoiBuzzer}
                        </button>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                          <Volume2 className="w-3.5 h-3.5" />
                          {t.sectionVoice}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateVoiceConfig({ ...state.voiceConfig, enabled: !state.voiceConfig.enabled })
                          }
                          className="px-3 py-1 rounded-lg border border-zinc-300 dark:border-white/15 text-xs font-bold cursor-pointer"
                        >
                          {state.voiceConfig.enabled ? t.on : t.off}
                        </button>
                      </div>
                      <select
                        value={state.voiceConfig.voiceProfile}
                        onChange={(e) =>
                          onUpdateVoiceConfig({
                            ...state.voiceConfig,
                            voiceProfile: e.target.value as VoiceProfileId,
                          })
                        }
                        aria-label={t.voiceProfileLabel}
                        className="w-full h-9 rounded-lg border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-2.5 text-xs font-semibold"
                      >
                        <option value="formal_classic">{t.voiceClassic}</option>
                        <option value="crisp_alto">{t.voiceAlto}</option>
                        <option value="deep_baritone">{t.voiceBaritone}</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onTestSound('voice')}
                        className="w-full py-1.5 rounded-lg border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer"
                      >
                        {t.previewVoice}
                      </button>
                    </div>
                  </div>

                  {/* Mobile Display Mode Controls (available in Mobile / Remote contexts) */}
                  {isMobileContext && onChangeMobileMode && (
                    <div className="pt-3 border-t border-zinc-200 dark:border-white/10 space-y-3">
                      <div className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                        {t.mobileDisplaySettingsSection}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onChangeMobileMode('fullscreen')}
                          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                            mobileMode === 'fullscreen'
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                              : 'border-zinc-300 dark:border-white/15'
                          }`}
                        >
                          {t.mobileNormal}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onChangeMobileMode('split');
                            onChangeMobileOrientation?.('portrait');
                          }}
                          className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                            mobileMode === 'split'
                              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                              : 'border-zinc-300 dark:border-white/15'
                          }`}
                        >
                          {t.mobileSplit}
                        </button>
                      </div>

                      {mobileMode === 'fullscreen' && onChangeMobileOrientation && (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onChangeMobileOrientation('portrait')}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                              mobileOrientation === 'portrait'
                                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                                : 'border-zinc-300 dark:border-white/15'
                            }`}
                          >
                            {t.mobileOrientationPortrait}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeMobileOrientation('landscape')}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                              mobileOrientation === 'landscape'
                                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                                : 'border-zinc-300 dark:border-white/15'
                            }`}
                          >
                            {t.mobileOrientationLandscape}
                          </button>
                        </div>
                      )}

                      {mobileMode === 'fullscreen' && onChangeMobileLayoutStyle && (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onChangeMobileLayoutStyle('mobile')}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                              mobileLayoutStyle === 'mobile'
                                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                                : 'border-zinc-300 dark:border-white/15'
                            }`}
                          >
                            {t.mobileStyleMobileLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeMobileLayoutStyle('desktop-style')}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                              mobileLayoutStyle === 'desktop-style'
                                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                                : 'border-zinc-300 dark:border-white/15'
                            }`}
                          >
                            {t.mobileStyleDesktopLabel}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {configErrors.length > 0 && (
                    <div
                      role="alert"
                      className="rounded-2xl border border-red-500/40 bg-red-500/10 px-3.5 py-3 text-xs text-red-700 dark:text-red-300 space-y-1"
                    >
                      <div className="font-bold">{t.settingsFixErrors}</div>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {configErrors.map((err) => (
                          <li key={err}>{configErrorText[err]}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[44px] px-5 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer"
                    >
                      {t.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveSettings}
                      disabled={configErrors.length > 0}
                      className="min-h-[44px] px-6 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {t.apply}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {activeModal === 'more' && (
            <div className="space-y-6">
              {/* Connection Status & QR */}
              <div className="rounded-2xl border border-zinc-200 dark:border-white/10 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    {isOnline ? <Wifi className="w-4 h-4 text-emerald-500" /> : <WifiOff className="w-4 h-4 text-amber-500" />}
                    <span>{isOnline ? t.online : t.offline}</span>
                    <span className="text-zinc-400">·</span>
                    <span className="text-xs font-medium">
                      {remoteIsConnected ? t.remoteConnected : t.remoteWaiting}
                    </span>
                  </div>
                  {!remoteEnabled && (
                    <button
                      type="button"
                      onClick={() => void onEnableRemote()}
                      className="px-3.5 py-1.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
                    >
                      {t.enableRemoteBtn}
                    </button>
                  )}
                </div>

                {remoteEnabled && (
                  <div className="flex flex-col sm:flex-row items-center gap-4 pt-2 border-t border-zinc-200 dark:border-white/10">
                    <div className="p-3 rounded-xl bg-white border border-zinc-200 shrink-0">
                      <QRCodeSVG value={remoteUrl} size={132} level="M" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="text-2xl font-bold font-mono-tabular tracking-[0.2em] break-all select-all text-zinc-900 dark:text-white">
                        {state.sessionId}{state.sessionToken}
                      </div>
                      <div className="text-xs font-mono-tabular break-all text-zinc-600 dark:text-zinc-300">
                        {remoteUrl}
                      </div>
                      <button
                        type="button"
                        onClick={onDisconnectRemote}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border border-red-500/40 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-500/10 cursor-pointer"
                      >
                        <Unplug className="w-3.5 h-3.5" />
                        {t.disconnectRemote}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Match Lifecycle & History Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={onCancelMatch}
                  disabled={state.matchStatus === 'COMPLETED'}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-2xl border border-red-500/50 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-500/10 cursor-pointer sm:col-span-3 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <X className="w-4 h-4" />
                  {t.cancelMatchAction}
                </button>
                <button
                  type="button"
                  onClick={onRestartMatch}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-2xl border border-zinc-300 dark:border-white/15 text-xs font-bold hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.restartMatch}
                </button>
                <button
                  type="button"
                  onClick={onEndMatch}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-2xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer sm:col-span-2"
                >
                  <Power className="w-4 h-4" />
                  {t.endMatchManual}
                </button>
              </div>

              {/* Embedded Recent History */}
              <div className="pt-2 border-t border-zinc-200 dark:border-white/10">
                <div className="text-xs font-bold text-zinc-500 dark:text-zinc-400 mb-2.5">
                  {t.activityHistory}
                </div>
                {events.length === 0 ? (
                  <p className="text-xs text-zinc-500">{t.noHistoryYet}</p>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {events.slice(0, 30).map((evt) => (
                      <div
                        key={evt.eventId}
                        className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 bg-zinc-100/70 dark:bg-white/5 text-xs"
                      >
                        <span className="font-medium truncate">{evt.message}</span>
                        <span className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                          {formatSource(evt.source)} ·{' '}
                          {new Date(evt.timestampMs).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeModal === 'history' && (
            <div className="space-y-2">
              {events.length === 0 ? (
                <p className="text-sm text-zinc-500">{t.noHistoryYet}</p>
              ) : (
                events.map((evt) => (
                  <div
                    key={evt.eventId}
                    className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 bg-zinc-100/70 dark:bg-white/5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{evt.message}</div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {formatSource(evt.source)} · {t.sessionCounter} {evt.sessionIndex + 1}
                      </div>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                      {formatElapsedClockMs(evt.timestampMs % 86_400_000) &&
                        new Date(evt.timestampMs).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
