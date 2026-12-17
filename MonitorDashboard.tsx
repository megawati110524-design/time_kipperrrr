import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Maximize2,
  Minimize2,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Square,
  Sun,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  formatClockMs,
  formatElapsedClockMs,
  formatPoiQuotaBadge,
  getEffectiveTeamNames,
  getIntroElapsedMs,
  getMainRemainingMs,
  getOvertimeRemainingMs,
  getPoiAvailability,
  getPoiRemainingMs,
} from '../engine/matchEngine';
import { useViewportMode } from '../hooks/useViewportMode';
import {
  formatSessionLabel,
  getRoleLabel,
  getTeamLabel,
  getTranslations,
} from '../i18n/translations';
import type { DebateMatchState, DeviceCategory, MatchEvent, ThemeMode } from '../types/debate';
import { LandscapeControlBar, SplitScreenControlBar } from './CompactControlBars';
import type { DashboardModalKind } from './DashboardModals';
import { ImpromptuStageView } from './ImpromptuStageView';
import { TimerFlipDisplay } from './TimerFlipDisplay';

interface MonitorDashboardProps {
  state: DebateMatchState;
  events: MatchEvent[];
  nowMs: number;
  theme: ThemeMode;
  deviceCategory: DeviceCategory;
  isOnline: boolean;
  isFullscreen: boolean;
  audioUnlocked: boolean;
  motionChoiceDismissed: boolean;
  onUnlockAudio: () => void;
  onToggleTheme: (e?: React.MouseEvent) => void;
  onToggleFullscreen: () => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onStartPoi: () => void;
  onAcceptPoi: () => void;
  onRejectPoi: () => void;
  onEndPoi: () => void;
  onPoiUnavailable: () => void;
  onPrevSession: () => void;
  onNextSession: () => void;
  onProceedStage: () => void;
  onKeepViewingMotion: () => void;
  onPauseOvertime: () => void;
  onResumeOvertime: () => void;
  onStopOvertime: () => void;
  onOpenModal: (modal: DashboardModalKind) => void;
}

export const MonitorDashboard: React.FC<MonitorDashboardProps> = ({
  state,
  nowMs,
  theme,
  deviceCategory,
  isOnline,
  isFullscreen,
  audioUnlocked,
  motionChoiceDismissed,
  onUnlockAudio,
  onToggleTheme,
  onToggleFullscreen,
  onStart,
  onPause,
  onResume,
  onReset,
  onStartPoi,
  onAcceptPoi,
  onRejectPoi,
  onEndPoi,
  onPoiUnavailable,
  onPrevSession,
  onNextSession,
  onProceedStage,
  onKeepViewingMotion,
  onPauseOvertime,
  onResumeOvertime,
  onStopOvertime,
  onOpenModal,
}) => {
  const t = getTranslations(state.language);
  const [pressedId, setPressedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewport = useViewportMode({ containerRef, context: 'monitor' });

  const currentSession = state.sessions[state.currentSessionIndex];
  const prevSession =
    state.currentSessionIndex > 0 ? state.sessions[state.currentSessionIndex - 1] : null;
  const nextSession =
    state.currentSessionIndex < state.sessions.length - 1
      ? state.sessions[state.currentSessionIndex + 1]
      : null;

  const teamNames = getEffectiveTeamNames(state);
  const currentTeamCustom =
    currentSession.team === 'PRO' ? teamNames.pro : teamNames.kontra;

  const isIntro = currentSession.role === 'INTRO';
  const introSubtitle = isIntro
    ? currentSession.team === 'PRO'
      ? `${getTeamLabel('PRO', state.language)}${getEffectiveTeamNames(state).pro ? ` — ${getEffectiveTeamNames(state).pro}` : ''}`
      : `${getTeamLabel('KONTRA', state.language)}${getEffectiveTeamNames(state).kontra ? ` — ${getEffectiveTeamNames(state).kontra}` : ''}`
    : '';
  const isOvertime = state.timerState.phase === 'OVERTIME' && state.overtimeState.active;
  const mainRemainingMs = getMainRemainingMs(state, nowMs);
  const introElapsedMs = getIntroElapsedMs(state, nowMs);
  const overtimeRemainingMs = getOvertimeRemainingMs(state, nowMs);
  const poiRemainingMs = getPoiRemainingMs(state, nowMs);
  const poiAvailability = getPoiAvailability(state, nowMs);
  const poiQuotaLabel = formatPoiQuotaBadge(state.config, currentSession, state.language);

  const displayClock = isIntro
    ? formatElapsedClockMs(introElapsedMs)
    : isOvertime
    ? formatClockMs(overtimeRemainingMs)
    : formatClockMs(mainRemainingMs);

  const getTimerStatusText = () => {
    if (isIntro) return t.statusIntroNoLimit;
    if (isOvertime) {
      return state.overtimeState.paused ? `${t.statusOvertime} · ${t.statusPaused}` : t.statusOvertime;
    }
    if (state.timerState.status === 'FINISHED') return t.statusTimeUp;
    if (state.timerState.status === 'PAUSED') return t.statusPaused;
    if (state.timerState.status === 'RUNNING') return t.statusSpeaking;
    return t.statusIdle;
  };

  const triggerPress = (id: string, fn: () => void) => {
    setPressedId(id);
    window.setTimeout(() => setPressedId(null), 140);
    fn();
  };

  const isTablet = deviceCategory === 'tablet';
  const remoteConnected = state.remoteConnectedAtMs > 0 && !state.revoked;

  const isSpinnerStage = state.matchStage === 'SPINNER';
  const isMotionStage = state.matchStage === 'MOTION';
  const isDebateStage = state.matchStage === 'DEBATE';

  const spinnerReadyToProceed =
    state.allocationState.status === 'REVEALED' &&
    nowMs >= state.allocationState.startedAtMs + state.allocationState.durationMs + 3000;

  const startDisabled =
    state.poiState.active ||
    state.matchStatus === 'COMPLETED' ||
    (isSpinnerStage && state.allocationState.status !== 'IDLE') ||
    isMotionStage;

  const nextDisabled = isSpinnerStage && !spinnerReadyToProceed;
  const isFirstStep =
    isSpinnerStage ||
    (isDebateStage && state.currentSessionIndex === 0 && state.config.motionType !== 'impromptu');

  const handlePrimaryPlayPause = () => {
    if (isSpinnerStage) {
      if (state.allocationState.status === 'IDLE') onStart();
      return;
    }
    if (state.timerState.status === 'RUNNING') {
      onPause();
    } else if (state.timerState.status === 'PAUSED') {
      onResume();
    } else {
      onStart();
    }
  };

  const stageLabelHeader = isDebateStage
    ? `${t.sessionCounter} ${String(state.currentSessionIndex + 1).padStart(2, '0')} / ${String(
        state.sessions.length
      ).padStart(2, '0')}`
    : state.matchStage === 'SPINNER'
    ? t.spinnerStageTitle
    : state.matchStage === 'MOTION'
    ? t.motionStageTitle
    : t.caseBuildingTitle;

  const renderPoiBanner = (compact = false) => (
    <div
      data-testid="poi-status-banner"
      className={`w-full ${compact ? 'max-w-md px-3 py-1.5 rounded-xl' : 'max-w-3xl px-5 py-3 sm:py-3.5 rounded-2xl'} border flex items-center justify-between gap-3 transition-colors ${
        poiAvailability === 'ACTIVE'
          ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg'
          : poiAvailability === 'PENDING_CONFIRMATION'
          ? 'bg-amber-500/20 border-amber-500 text-amber-900 dark:text-amber-100'
          : poiAvailability === 'OPEN'
          ? 'bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-500/50 text-emerald-800 dark:text-emerald-200'
          : poiAvailability === 'QUOTA_EXHAUSTED'
          ? 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500/50 text-amber-800 dark:text-amber-200'
          : poiAvailability === 'CLOSED' || poiAvailability === 'BEFORE_OPEN'
          ? 'bg-red-500/12 dark:bg-red-500/18 border-red-500/45 text-red-700 dark:text-red-300'
          : 'glass-surface text-zinc-600 dark:text-zinc-400'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={`w-3 h-3 rounded-full shrink-0 ${
            poiAvailability === 'ACTIVE'
              ? 'bg-white'
              : poiAvailability === 'PENDING_CONFIRMATION'
              ? 'bg-amber-500 animate-pulse'
              : poiAvailability === 'OPEN'
              ? 'bg-emerald-500'
              : poiAvailability === 'QUOTA_EXHAUSTED'
              ? 'bg-amber-500'
              : poiAvailability === 'CLOSED' || poiAvailability === 'BEFORE_OPEN'
              ? 'bg-red-500'
              : 'bg-zinc-400 dark:bg-zinc-600'
          }`}
        />
        <div className="min-w-0">
          <div className={`font-display font-extrabold tracking-tight leading-tight ${compact ? 'text-xs' : 'text-base sm:text-xl'}`}>
            {poiAvailability === 'ACTIVE' && t.poiActiveTitle}
            {poiAvailability === 'PENDING_CONFIRMATION' && t.poiPendingTitle}
            {poiAvailability === 'OPEN' && t.poiOpenTitle}
            {poiAvailability === 'QUOTA_EXHAUSTED' && t.poiQuotaExhaustedTitle}
            {poiAvailability === 'BEFORE_OPEN' && t.poiBeforeOpenTitle}
            {poiAvailability === 'CLOSED' && t.poiClosedTitle}
            {poiAvailability === 'DISABLED' && t.poiDisabledTitle}
          </div>
          <div className={`${compact ? 'text-[10px]' : 'text-xs sm:text-sm'} font-medium opacity-90 truncate`}>
            {state.poiState.noticeActive
              ? t.poiUnavailableNotice
              : poiAvailability === 'ACTIVE'
              ? t.poiActiveDesc
              : poiAvailability === 'PENDING_CONFIRMATION'
              ? t.poiPendingDesc
              : poiAvailability === 'OPEN'
              ? t.poiOpenDesc
              : poiAvailability === 'QUOTA_EXHAUSTED'
              ? t.poiQuotaExhaustedDesc
              : poiAvailability === 'BEFORE_OPEN'
              ? t.poiBeforeOpenDesc
              : poiAvailability === 'CLOSED'
              ? t.poiClosedDesc
              : t.poiDisabledDesc}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {poiQuotaLabel && (
          <div
            data-testid="poi-quota-display"
            className="font-mono-tabular text-[10px] sm:text-xs font-bold tracking-wide text-right opacity-95"
          >
            {poiQuotaLabel}
          </div>
        )}
        {poiAvailability === 'ACTIVE' && (
          <div
            data-testid="poi-timer-display"
            className={`font-mono-tabular font-extrabold shrink-0 ${compact ? 'text-lg' : 'text-2xl sm:text-4xl'}`}
          >
            {formatClockMs(poiRemainingMs)}
          </div>
        )}
      </div>
    </div>
  );

  // =========================================================================
  // RESPONSIVE SPLIT SCREEN OR LANDSCAPE PHONE WHEN MONITOR WINDOW IS RESIZED
  // =========================================================================
  if (viewport.layoutTier === 'split-screen' || viewport.layoutTier === 'landscape') {
    const isSplit = viewport.layoutTier === 'split-screen';
    return (
      <div
        ref={containerRef}
        data-testid={isSplit ? 'monitor-split-screen' : 'monitor-landscape-compact'}
        className="h-dvh w-full overflow-hidden flex flex-col justify-between bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 select-none relative"
      >
        {/* Compact Header */}
        <header className="relative z-10 shrink-0 px-3 py-1.5 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <span className="font-display font-bold truncate">THE DEBATE TIMEKEEPER</span>
            <span className="text-zinc-400 shrink-0" aria-hidden="true">·</span>
            <span className="font-mono-tabular font-semibold text-zinc-600 dark:text-zinc-300 truncate">
              {stageLabelHeader}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onUnlockAudio}
              aria-label={audioUnlocked ? t.audioReady : t.activateAudio}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                audioUnlocked
                  ? 'border-zinc-300 dark:border-white/15'
                  : 'border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-300'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => onToggleTheme(e)}
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
              className="w-8 h-8 rounded-lg border border-zinc-300 dark:border-white/15 flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </header>

        {/* Center Stage utilizing 100% available space */}
        <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-3 py-1.5 gap-1.5 text-center">
          {!isDebateStage ? (
            <ImpromptuStageView
              state={state}
              nowMs={nowMs}
              theme={theme}
              compact={isSplit}
              isLandscapeMobile={!isSplit}
              isPairedRemote={false}
              onProceedToCaseBuilding={onProceedStage}
              onKeepViewingMotion={onKeepViewingMotion}
              motionChoiceDismissed={motionChoiceDismissed}
            />
          ) : (
            <>
              <div className="space-y-0.5 max-w-full">
                <div className="font-display text-base sm:text-xl font-extrabold break-words">
                  {getTeamLabel(currentSession.team, state.language, currentTeamCustom)} ·{' '}
                  {getRoleLabel(currentSession.role, state.language)}
                </div>
                <div
                  data-testid="timer-status-text"
                  className={`text-[10px] font-bold tracking-[0.16em] uppercase ${
                    isOvertime || state.timerState.status === 'FINISHED'
                      ? 'text-red-600 dark:text-red-400'
                      : state.timerState.status === 'PAUSED'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {getTimerStatusText()}
                </div>
              </div>

              <TimerFlipDisplay
                displayClock={displayClock}
                remainingMs={isOvertime ? overtimeRemainingMs : mainRemainingMs}
                totalMs={
                  isOvertime
                    ? state.overtimeState.durationMs
                    : state.timerState.initialDurationMs
                }
                theme={theme}
                language={state.language}
                isOvertime={isOvertime}
                isFinished={state.timerState.status === 'FINISHED'}
                isUntimed={isIntro}
                untimedTitle={isIntro ? t.teamIntro : undefined}
                untimedSubtitle={isIntro ? introSubtitle : undefined}
                isPoiActive={state.poiState.active}
                poiRemainingMs={poiRemainingMs}
                overtimePaused={state.overtimeState.paused}
                onPauseOvertime={onPauseOvertime}
                onResumeOvertime={onResumeOvertime}
                onStopOvertime={onStopOvertime}
                fontSizeStyle={
                  isSplit
                    ? 'clamp(2.75rem, 15dvh, 4.75rem)'
                    : 'clamp(2.85rem, 19dvh, 5.25rem)'
                }
                compactOvertimeButtons
              />

              {renderPoiBanner(true)}
            </>
          )}
        </main>

        {isSplit ? (
          <SplitScreenControlBar
            state={state}
            poiAvailability={poiAvailability}
            isFirstStep={isFirstStep}
            nextDisabled={nextDisabled}
            startDisabled={startDisabled}
            onStartOrPauseOrResume={handlePrimaryPlayPause}
            onStartPoi={onStartPoi}
            onAcceptPoi={onAcceptPoi}
            onRejectPoi={onRejectPoi}
            onEndPoi={onEndPoi}
            onPoiUnavailable={onPoiUnavailable}
            onPrev={onPrevSession}
            onNext={onNextSession}
            onReset={onReset}
            onOpenModal={onOpenModal}
          />
        ) : (
          <LandscapeControlBar
            state={state}
            poiAvailability={poiAvailability}
            isFirstStep={isFirstStep}
            nextDisabled={nextDisabled}
            startDisabled={startDisabled}
            onStartOrPauseOrResume={handlePrimaryPlayPause}
            onStartPoi={onStartPoi}
            onAcceptPoi={onAcceptPoi}
            onRejectPoi={onRejectPoi}
            onEndPoi={onEndPoi}
            onPoiUnavailable={onPoiUnavailable}
            onPrev={onPrevSession}
            onNext={onNextSession}
            onReset={onReset}
            onOpenModal={onOpenModal}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // RESPONSIVE PORTRAIT WHEN MONITOR WINDOW IS NARROW MOBILE WIDTH
  // =========================================================================
  if (viewport.layoutTier === 'portrait') {
    return (
      <div
        ref={containerRef}
        data-testid="monitor-portrait-compact"
        className="h-dvh w-full overflow-hidden flex flex-col justify-between bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 select-none relative"
      >
        <header className="shrink-0 px-4 py-2.5 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display text-sm font-bold truncate">THE DEBATE TIMEKEEPER</div>
            <div className="text-[11px] font-mono-tabular text-zinc-500 dark:text-zinc-400 truncate">
              {stageLabelHeader}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onUnlockAudio}
              aria-label={audioUnlocked ? t.audioReady : t.activateAudio}
              className={`w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer ${
                audioUnlocked
                  ? 'border-zinc-300 dark:border-white/15'
                  : 'border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-300'
              }`}
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => onToggleTheme(e)}
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
              className="w-11 h-11 rounded-xl border border-zinc-300 dark:border-white/15 flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-4 py-2 gap-2.5 text-center">
          {!isDebateStage ? (
            <ImpromptuStageView
              state={state}
              nowMs={nowMs}
              theme={theme}
              compact={false}
              isLandscapeMobile={false}
              isPairedRemote={false}
              onProceedToCaseBuilding={onProceedStage}
              onKeepViewingMotion={onKeepViewingMotion}
              motionChoiceDismissed={motionChoiceDismissed}
            />
          ) : (
            <>
              <div className="space-y-1 max-w-full">
                <div className="font-display text-2xl font-extrabold tracking-tight leading-tight">
                  {getTeamLabel(currentSession.team, state.language, currentTeamCustom)} ·{' '}
                  {getRoleLabel(currentSession.role, state.language)}
                </div>
                <div
                  data-testid="timer-status-text"
                  className={`text-xs font-bold tracking-[0.16em] uppercase ${
                    isOvertime || state.timerState.status === 'FINISHED'
                      ? 'text-red-600 dark:text-red-400'
                      : state.timerState.status === 'PAUSED'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {getTimerStatusText()}
                </div>
              </div>

              <TimerFlipDisplay
                displayClock={displayClock}
                remainingMs={isOvertime ? overtimeRemainingMs : mainRemainingMs}
                totalMs={
                  isOvertime
                    ? state.overtimeState.durationMs
                    : state.timerState.initialDurationMs
                }
                theme={theme}
                language={state.language}
                isOvertime={isOvertime}
                isFinished={state.timerState.status === 'FINISHED'}
                isUntimed={isIntro}
                untimedTitle={isIntro ? t.teamIntro : undefined}
                untimedSubtitle={isIntro ? introSubtitle : undefined}
                isPoiActive={state.poiState.active}
                poiRemainingMs={poiRemainingMs}
                overtimePaused={state.overtimeState.paused}
                onPauseOvertime={onPauseOvertime}
                onResumeOvertime={onResumeOvertime}
                onStopOvertime={onStopOvertime}
                fontSizeStyle="clamp(3.75rem, 17vw, 6rem)"
                compactOvertimeButtons
              />

              {renderPoiBanner(false)}
            </>
          )}
        </main>

        <footer data-monitor-controls=""
className="shrink-0 px-3.5 pb-3 pt-2.5 border-t border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl">
          <div className="max-w-md mx-auto space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={startDisabled}
                onClick={handlePrimaryPlayPause}
                className="col-span-2 min-h-[46px] rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {state.timerState.status === 'RUNNING' ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                {state.timerState.status === 'RUNNING'
                  ? t.pauseTimer
                  : state.timerState.status === 'PAUSED'
                  ? t.resumeTimer
                  : t.startTimer}
              </button>
              <button
                type="button"
                onClick={onReset}
                className="min-h-[46px] rounded-2xl border border-zinc-300 dark:border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                {t.resetTimer}
              </button>
            </div>

            {poiAvailability === 'PENDING_CONFIRMATION' ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="btn-accept-poi"
                  onClick={onAcceptPoi}
                  className="min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {t.acceptPoi}
                </button>
                <button
                  type="button"
                  data-testid="btn-reject-poi"
                  onClick={onRejectPoi}
                  className="min-h-[44px] rounded-xl bg-red-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  {t.declinePoi}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={poiAvailability !== 'OPEN'}
                  onClick={onStartPoi}
                  className="min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-35 cursor-pointer px-2 whitespace-nowrap"
                >
                  {t.startPoi}
                </button>
                <button
                  type="button"
                  disabled={poiAvailability !== 'ACTIVE'}
                  onClick={onEndPoi}
                  className="min-h-[44px] rounded-xl bg-red-600 text-white text-xs font-bold disabled:opacity-35 cursor-pointer px-2 whitespace-nowrap"
                >
                  {t.endPoi}
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={poiAvailability !== 'BEFORE_OPEN'}
              onClick={onPoiUnavailable}
              className="w-full min-h-[44px] rounded-xl border border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs font-bold disabled:opacity-35 cursor-pointer px-3 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {t.poiUnavailableBtn}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isFirstStep}
                onClick={onPrevSession}
                className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" />
                {t.previousSession}
              </button>
              <button
                type="button"
                disabled={nextDisabled}
                onClick={onNextSession}
                className="min-h-[44px] rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                {t.nextSession}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(['time', 'navigation', 'settings', 'more'] as const).map((modalKey) => (
                <button
                  key={modalKey}
                  type="button"
                  onClick={() => onOpenModal(modalKey)}
                  className="min-h-[44px] rounded-xl border border-zinc-300 dark:border-white/15 text-[11px] font-semibold flex items-center justify-center cursor-pointer px-1 whitespace-nowrap"
                >
                  {modalKey === 'time'
                    ? t.menuTime
                    : modalKey === 'navigation'
                    ? t.menuNavigation
                    : modalKey === 'settings'
                    ? t.menuSettings
                    : t.menuMore}
                </button>
              ))}
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // DESKTOP / TABLET MONITOR DASHBOARD (Tested bottom dock layout preserved!)
  // =========================================================================
  return (
    <div
      ref={containerRef}
      data-testid="monitor-dashboard"
      className="h-dvh w-full overflow-hidden flex flex-col justify-between bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 select-none relative"
    >
      {/* Subtle Liquid Glass ambient lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 dark:bg-[radial-gradient(ellipse_at_50%_18%,rgba(255,255,255,0.06),transparent_62%)] bg-[radial-gradient(ellipse_at_50%_18%,rgba(24,24,27,0.04),transparent_62%)]"
      />

      {/* TOP STATUS BAR */}
      <header className="relative z-10 shrink-0 px-4 sm:px-8 pt-3 pb-2 flex items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-white/10">
        <div className="flex items-center gap-4 min-w-0">
          <span className="font-display text-sm sm:text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            THE DEBATE TIMEKEEPER
          </span>
          <span className="text-zinc-400 hidden sm:inline" aria-hidden="true">·</span>
          <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-zinc-600 dark:text-zinc-300 whitespace-nowrap shrink-0 truncate">
            {stageLabelHeader}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 mr-2 whitespace-nowrap">
            {isOnline ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-500" />
            )}
            <span>{isOnline ? t.online : t.offline}</span>
            <span aria-hidden="true">·</span>
            <span>{remoteConnected ? t.remoteConnected : t.remoteWaiting}</span>
          </div>

          <button
            type="button"
            onClick={onUnlockAudio}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 ${
              audioUnlocked
                ? 'border-zinc-300 dark:border-white/15 text-zinc-700 dark:text-zinc-300'
                : 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{audioUnlocked ? t.audioReady : t.activateAudio}</span>
          </button>

          <button
            type="button"
            onClick={(e) => onToggleTheme(e)}
            aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
            className="w-9 h-9 rounded-xl border border-zinc-300 dark:border-white/15 flex items-center justify-center hover:bg-zinc-200/60 dark:hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
            className="w-9 h-9 rounded-xl border border-zinc-300 dark:border-white/15 flex items-center justify-center hover:bg-zinc-200/60 dark:hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* CENTER MATCH STAGE */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-4 sm:px-10 py-2 gap-3 sm:gap-4">
        {!isDebateStage ? (
          <ImpromptuStageView
            state={state}
            nowMs={nowMs}
            theme={theme}
            compact={false}
            isLandscapeMobile={false}
            isPairedRemote={false}
            onProceedToCaseBuilding={onProceedStage}
            onKeepViewingMotion={onKeepViewingMotion}
            motionChoiceDismissed={motionChoiceDismissed}
          />
        ) : (
          <>
            {/* Previous / Next subtle speaker rail */}
            <div className="w-full max-w-6xl flex items-center justify-between text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              <div className="break-words max-w-[42%]">
                {prevSession ? (
                  <span>
                    {t.previousSpeakerLabel}:{' '}
                    {formatSessionLabel(prevSession, state.language, teamNames)}
                  </span>
                ) : (
                  <span>&nbsp;</span>
                )}
              </div>
              <div className="break-words max-w-[42%] text-right">
                {nextSession ? (
                  <span>
                    {t.nextSpeakerLabel}:{' '}
                    {formatSessionLabel(nextSession, state.language, teamNames)}
                  </span>
                ) : (
                  <span>&nbsp;</span>
                )}
              </div>
            </div>

            {/* Active Team & Speaker Identity */}
            <div className="text-center space-y-1">
              <div className="flex items-center justify-center gap-3 sm:gap-4 flex-wrap">
                <span
                  data-testid="active-team-label"
                  className="font-display text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-zinc-950 dark:text-white"
                >
                  {getTeamLabel(currentSession.team, state.language, currentTeamCustom)}
                </span>
                <span className="text-2xl sm:text-4xl text-zinc-400 dark:text-zinc-600" aria-hidden="true">
                  ·
                </span>
                <span
                  data-testid="active-role-label"
                  className="font-display text-2xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-zinc-700 dark:text-zinc-200"
                >
                  {getRoleLabel(currentSession.role, state.language)}
                </span>
              </div>

              <div
                data-testid="timer-status-text"
                className={`text-xs sm:text-sm font-bold tracking-[0.18em] uppercase ${
                  isOvertime || state.timerState.status === 'FINISHED'
                    ? 'text-red-600 dark:text-red-400'
                    : state.timerState.status === 'PAUSED'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {getTimerStatusText()}
              </div>
            </div>

            {/* GIANT ANIMATED TIMER CARD FLIP */}
            <TimerFlipDisplay
              displayClock={displayClock}
              remainingMs={isOvertime ? overtimeRemainingMs : mainRemainingMs}
              totalMs={
                isOvertime
                  ? state.overtimeState.durationMs
                  : state.timerState.initialDurationMs
              }
              theme={theme}
              language={state.language}
              isOvertime={isOvertime}
              isFinished={state.timerState.status === 'FINISHED'}
              isUntimed={isIntro}
              untimedTitle={isIntro ? t.teamIntro : undefined}
              untimedSubtitle={isIntro ? introSubtitle : undefined}
              isPoiActive={state.poiState.active}
              poiRemainingMs={poiRemainingMs}
              overtimePaused={state.overtimeState.paused}
              onPauseOvertime={onPauseOvertime}
              onResumeOvertime={onResumeOvertime}
              onStopOvertime={onStopOvertime}
              fontSizeStyle={
                isTablet
                  ? 'clamp(4.5rem, 16vw, 9.5rem)'
                  : 'clamp(5.25rem, 17vh, 13rem)'
              }
            />

            {/* HIGH-VISIBILITY POI INDICATOR CARD */}
            {renderPoiBanner(false)}
          </>
        )}
      </main>

      {/* BOTTOM OPERATOR CONTROL DOCK (Preserved layout & positions!) */}
      <footer data-monitor-controls=""
className="relative z-10 shrink-0 px-3 sm:px-5 pb-3 pt-2.5 border-t border-zinc-200/80 dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl">
        <div className="w-full max-w-[1400px] mx-auto flex flex-wrap xl:flex-nowrap items-center justify-center xl:justify-between gap-2">
          {/* Group 1: Main Timer */}
          <div className="flex items-center gap-2 shrink-0">
            {state.timerState.status === 'RUNNING' ? (
              <button
                type="button"
                disabled={isMotionStage}
                onClick={() => triggerPress('pause', onPause)}
                className={`inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-bold text-xs transition cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                  pressedId === 'pause' ? 'scale-95' : 'hover:opacity-90'
                }`}
              >
                <Pause className="w-4 h-4" />
                {t.pauseTimer}
              </button>
            ) : (
              <button
                type="button"
                disabled={startDisabled}
                onClick={() =>
                  triggerPress('start', state.timerState.status === 'PAUSED' ? onResume : onStart)
                }
                className={`inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-bold text-xs transition cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0 ${
                  pressedId === 'start' ? 'scale-95' : 'hover:opacity-90'
                }`}
              >
                <Play className="w-4 h-4" />
                {state.timerState.status === 'PAUSED' ? t.resumeTimer : t.startTimer}
              </button>
            )}

            <button
              type="button"
              disabled={isSpinnerStage}
              onClick={() => triggerPress('reset', onReset)}
              className={`inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-zinc-300 dark:border-white/15 font-semibold text-xs hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-40 transition cursor-pointer whitespace-nowrap shrink-0 ${
                pressedId === 'reset' ? 'scale-95' : ''
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.resetTimer}
            </button>
          </div>

          {/* Group 2: Direct POI Controls (TERIMA/TOLAK swaps cleanly into slot when confirmation pending) */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-2 shrink-0">
            {poiAvailability === 'PENDING_CONFIRMATION' ? (
              <div className="flex items-center gap-2 shrink-0" data-testid="desktop-poi-confirm-pair">
                <button
                  type="button"
                  data-testid="btn-accept-poi"
                  onClick={() => triggerPress('accept-poi', onAcceptPoi)}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  {t.acceptPoi}
                </button>
                <button
                  type="button"
                  data-testid="btn-reject-poi"
                  onClick={() => triggerPress('reject-poi', onRejectPoi)}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-700 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  {t.declinePoi}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={poiAvailability !== 'OPEN'}
                onClick={() => triggerPress('start-poi', onStartPoi)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                {t.startPoi}
              </button>
            )}

            <button
              type="button"
              disabled={poiAvailability !== 'ACTIVE'}
              onClick={() => triggerPress('end-poi', onEndPoi)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-700 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Square className="w-3.5 h-3.5" />
              {t.endPoi}
            </button>

            <button
              type="button"
              disabled={poiAvailability !== 'BEFORE_OPEN'}
              onClick={() => triggerPress('poi-unavail', onPoiUnavailable)}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200 font-bold text-xs hover:bg-amber-500/20 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              {t.poiUnavailableBtn}
            </button>
          </div>

          {/* Group 3: Session Navigation & Pop-up Menus */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={isFirstStep}
              onClick={onPrevSession}
              aria-label={t.previousSession}
              className="inline-flex items-center gap-1 min-h-[42px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-bold hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden 2xl:inline">{t.previousSession}</span>
            </button>

            <button
              type="button"
              data-testid="monitor-next-btn"
              disabled={nextDisabled}
              onClick={onNextSession}
              className="inline-flex items-center gap-1 min-h-[42px] px-3.5 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 text-xs font-bold hover:opacity-90 disabled:opacity-35 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{t.nextSession}</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="h-5 w-px bg-zinc-300 dark:bg-white/15 mx-0.5 hidden sm:block" />

            <button
              type="button"
              onClick={() => onOpenModal('time')}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{t.menuTime}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('navigation')}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{t.menuNavigation}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('settings')}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{t.menuSettings}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('more')}
              className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
              <span>{t.menuMore}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
