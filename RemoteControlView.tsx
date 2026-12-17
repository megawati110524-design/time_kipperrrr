import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Maximize2,
  Monitor,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Square,
  Sun,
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
import type {
  DebateMatchState,
  MobileLayoutMode,
  MobileLayoutStyle,
  MobileOrientation,
  ThemeMode,
} from '../types/debate';
import { LandscapeControlBar, SplitScreenControlBar } from './CompactControlBars';
import type { DashboardModalKind } from './DashboardModals';
import { ImpromptuStageView } from './ImpromptuStageView';
import { TimerFlipDisplay } from './TimerFlipDisplay';

interface RemoteControlViewProps {
  state: DebateMatchState;
  nowMs: number;
  theme: ThemeMode;
  mobileMode: MobileLayoutMode;
  effectiveOrientation: MobileOrientation;
  effectiveLayoutStyle: MobileLayoutStyle;
  isStandaloneMobile: boolean;
  isOnline: boolean;
  isSyncedToCloud: boolean;
  isFullscreen: boolean;
  motionChoiceDismissed: boolean;
  onToggleTheme: (e?: React.MouseEvent) => void;
  onToggleFullscreen: () => void;
  onOpenDisplaySetup: () => void;
  onOpenModal: (modal: DashboardModalKind) => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onStartPoi: () => void;
  onAcceptPoi: () => void;
  onRejectPoi: () => void;
  onEndPoi: () => void;
  onPoiUnavailable: () => void;
  onPauseOvertime: () => void;
  onResumeOvertime: () => void;
  onStopOvertime: () => void;
  onPrevSession: () => void;
  onNextSession: () => void;
  onProceedStage: () => void;
  onKeepViewingMotion: () => void;
  onSendMotionText?: (text: string) => void;
  onSetMotionMode?: (textEnabled: boolean) => void;
}

export const RemoteControlView: React.FC<RemoteControlViewProps> = ({
  state,
  nowMs,
  theme,
  mobileMode,
  effectiveOrientation,
  effectiveLayoutStyle,
  isStandaloneMobile,
  isOnline,
  isSyncedToCloud,
  isFullscreen,
  motionChoiceDismissed,
  onToggleTheme,
  onToggleFullscreen,
  onOpenDisplaySetup,
  onOpenModal,
  onStart,
  onPause,
  onResume,
  onReset,
  onStartPoi,
  onAcceptPoi,
  onRejectPoi,
  onEndPoi,
  onPoiUnavailable,
  onPauseOvertime,
  onResumeOvertime,
  onStopOvertime,
  onPrevSession,
  onNextSession,
  onProceedStage,
  onKeepViewingMotion,
}) => {
  const t = getTranslations(state.language);
  const [pressedId, setPressedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewport = useViewportMode({
    containerRef,
    context: 'remote',
    explicitMobileMode: mobileMode,
    explicitOrientation: effectiveOrientation,
    explicitLayoutStyle: effectiveLayoutStyle,
  });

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

  const poiBannerTitle =
    poiAvailability === 'ACTIVE'
      ? t.poiActiveTitle
      : poiAvailability === 'PENDING_CONFIRMATION'
      ? t.poiPendingTitle
      : poiAvailability === 'OPEN'
      ? t.poiOpenTitle
      : poiAvailability === 'QUOTA_EXHAUSTED'
      ? t.poiQuotaExhaustedTitle
      : poiAvailability === 'BEFORE_OPEN'
      ? t.poiBeforeOpenTitle
      : poiAvailability === 'CLOSED'
      ? t.poiClosedTitle
      : t.poiDisabledTitle;

  const poiBannerDesc = state.poiState.noticeActive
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
    : t.poiDisabledDesc;

  const displayClock = isIntro
    ? formatElapsedClockMs(introElapsedMs)
    : isOvertime
    ? formatClockMs(overtimeRemainingMs)
    : formatClockMs(mainRemainingMs);

  const statusText = isIntro
    ? t.statusIntroNoLimit
    : isOvertime
    ? state.overtimeState.paused
      ? `${t.statusOvertime} · ${t.statusPaused}`
      : t.statusOvertime
    : state.timerState.status === 'FINISHED'
    ? t.statusTimeUp
    : state.timerState.status === 'PAUSED'
    ? t.statusPaused
    : state.timerState.status === 'RUNNING'
    ? t.statusSpeaking
    : t.statusIdle;

  const triggerPress = (id: string, fn: () => void) => {
    setPressedId(id);
    window.setTimeout(() => setPressedId(null), 140);
    fn();
  };

  const titleText = isStandaloneMobile ? t.appName : t.remoteAppName;
  const syncLabel = isStandaloneMobile
    ? isOnline
      ? t.online
      : t.offline
    : isSyncedToCloud
    ? t.syncActive
    : t.syncLocalOnly;

  const isSpinnerStage = state.matchStage === 'SPINNER';
  const isMotionStage = state.matchStage === 'MOTION';
  const isDebateStage = state.matchStage === 'DEBATE';
  const isPairedRemote = !isStandaloneMobile;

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
    ? `${t.sessionCounter} ${String(state.currentSessionIndex + 1).padStart(2, '0')}/${String(
        state.sessions.length
      ).padStart(2, '0')}`
    : state.matchStage === 'SPINNER'
    ? t.spinnerStageTitle
    : state.matchStage === 'MOTION'
    ? t.motionStageTitle
    : t.caseBuildingTitle;

  const renderPoiBanner = (compact = false) => (
    <div
      data-testid="remote-poi-status"
      className={`w-full ${compact ? 'max-w-md px-3 py-1.5 rounded-xl' : 'max-w-md px-3.5 py-2 rounded-2xl'} border flex items-center justify-between gap-2.5 text-left ${
        poiAvailability === 'ACTIVE'
          ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg'
          : poiAvailability === 'PENDING_CONFIRMATION'
          ? 'bg-amber-500/20 border-amber-500 text-amber-900 dark:text-amber-100'
          : poiAvailability === 'OPEN'
          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-800 dark:text-emerald-200'
          : poiAvailability === 'QUOTA_EXHAUSTED'
          ? 'bg-amber-500/15 border-amber-500/50 text-amber-800 dark:text-amber-200'
          : poiAvailability === 'CLOSED' || poiAvailability === 'BEFORE_OPEN'
          ? 'bg-red-500/12 border-red-500/45 text-red-700 dark:text-red-300'
          : 'glass-surface text-zinc-600 dark:text-zinc-400'
      }`}
    >
      <div className="min-w-0">
        <div className={`font-display font-extrabold leading-tight truncate ${compact ? 'text-xs' : 'text-sm'}`}>
          {poiBannerTitle}
        </div>
        <div className={`${compact ? 'text-[10px]' : 'text-[11px]'} opacity-90 truncate`}>
          {poiBannerDesc}
        </div>
        {poiQuotaLabel && (
          <div data-testid="remote-poi-quota" className="font-mono-tabular text-[10px] font-bold mt-0.5 opacity-90 truncate">
            {poiQuotaLabel}
          </div>
        )}
      </div>
      {poiAvailability === 'ACTIVE' && (
        <span className={`font-mono-tabular font-extrabold shrink-0 ${compact ? 'text-base' : 'text-xl'}`}>
          {formatClockMs(poiRemainingMs)}
        </span>
      )}
    </div>
  );

  // =========================================================================
  // 1. SPLIT SCREEN MODE (100% of allocated viewport, zero empty void, 7 circular icons)
  // =========================================================================
  if (viewport.layoutTier === 'split-screen') {
    return (
      <div
        ref={containerRef}
        data-testid="remote-split-screen"
        className="h-dvh w-full overflow-hidden flex flex-col justify-between bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 select-none"
      >
        {/* Compact Top Header */}
        <header className="shrink-0 px-3 py-1.5 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {isOnline ? (
                <Wifi className="w-3 h-3 text-emerald-500 shrink-0" />
              ) : (
                <WifiOff className="w-3 h-3 text-amber-500 shrink-0" />
              )}
              <span className="truncate">{titleText}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular shrink-0">{stageLabelHeader}</span>
            </div>
            {isDebateStage && (
              <div className="font-display text-xs font-extrabold truncate">
                {getTeamLabel(currentSession.team, state.language, currentTeamCustom)} ·{' '}
                {getRoleLabel(currentSession.role, state.language)}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenDisplaySetup}
              aria-label={t.displaySetupBtn}
              className="w-8 h-8 rounded-lg border border-zinc-200 dark:border-white/15 flex items-center justify-center cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => onToggleTheme(e)}
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
              className="w-8 h-8 rounded-lg border border-zinc-200 dark:border-white/15 flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </header>

        {/* Center Operational Stage using 100% of remaining vertical area */}
        <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-3 py-1.5 gap-1.5 text-center">
          {!isDebateStage ? (
            <ImpromptuStageView
              state={state}
              nowMs={nowMs}
              theme={theme}
              compact
              isLandscapeMobile={false}
              isPairedRemote={isPairedRemote}
              onProceedToCaseBuilding={onProceedStage}
              onKeepViewingMotion={onKeepViewingMotion}
              motionChoiceDismissed={motionChoiceDismissed}
            />
          ) : (
            <>
              <div
                className={`text-[10px] font-bold tracking-[0.14em] uppercase ${
                  isOvertime || state.timerState.status === 'FINISHED'
                    ? 'text-red-600 dark:text-red-400'
                    : state.timerState.status === 'PAUSED'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {statusText}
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
                fontSizeStyle="clamp(2.75rem, 17dvh, 4.75rem)"
                compactOvertimeButtons
                mainTestId="remote-main-timer"
              />

              {renderPoiBanner(true)}
            </>
          )}
        </main>

        {/* Single Horizontal Row of 7 Circular Icon-Only Controls + More Popover */}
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
      </div>
    );
  }

  // =========================================================================
  // 2. MOBILE DESKTOP-STYLE LAYOUT (Chrome Desktop Site & Mobile Desktop-Style PWA)
  // =========================================================================
  if (viewport.layoutTier === 'desktop') {
    return (
      <div
        ref={containerRef}
        data-testid="mobile-desktop-style-view"
        className="h-dvh w-full overflow-hidden flex flex-col justify-between bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 select-none relative"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 dark:bg-[radial-gradient(ellipse_at_50%_18%,rgba(255,255,255,0.06),transparent_62%)] bg-[radial-gradient(ellipse_at_50%_18%,rgba(24,24,27,0.04),transparent_62%)]"
        />

        {/* Top Desktop-Style Bar */}
        <header className="relative z-10 shrink-0 px-4 sm:px-6 py-2.5 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-xs sm:text-sm font-bold tracking-tight truncate">
              {titleText}
            </span>
            <span className="text-zinc-400" aria-hidden="true">·</span>
            <span className="font-mono-tabular text-xs font-semibold text-zinc-600 dark:text-zinc-300 whitespace-nowrap shrink-0">
              {stageLabelHeader}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-500" />
              )}
              <span>{syncLabel}</span>
            </div>

            <button
              type="button"
              onClick={onOpenDisplaySetup}
              aria-label={t.displaySetupBtn}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.displaySetupBtn}</span>
            </button>

            <button
              type="button"
              onClick={(e) => onToggleTheme(e)}
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
              className="w-9 h-9 rounded-xl border border-zinc-300 dark:border-white/15 flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
              className="w-9 h-9 rounded-xl border border-zinc-300 dark:border-white/15 flex items-center justify-center cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-4 sm:px-8 py-2 gap-2.5 sm:gap-4">
          {!isDebateStage ? (
            <ImpromptuStageView
              state={state}
              nowMs={nowMs}
              theme={theme}
              compact={false}
              isLandscapeMobile={false}
              isPairedRemote={isPairedRemote}
              onProceedToCaseBuilding={onProceedStage}
              onKeepViewingMotion={onKeepViewingMotion}
              motionChoiceDismissed={motionChoiceDismissed}
            />
          ) : (
            <>
              <div className="w-full max-w-4xl flex items-center justify-between text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                <div className="break-words max-w-[46%]">
                  {prevSession
                    ? `${t.previousSpeakerLabel}: ${formatSessionLabel(
                        prevSession,
                        state.language,
                        teamNames
                      )}`
                    : ''}
                </div>
                <div className="break-words max-w-[46%] text-right">
                  {nextSession
                    ? `${t.nextSpeakerLabel}: ${formatSessionLabel(
                        nextSession,
                        state.language,
                        teamNames
                      )}`
                    : ''}
                </div>
              </div>

              <div className="text-center space-y-1 max-w-full">
                <div className="flex items-center justify-center gap-2.5 sm:gap-3 flex-wrap">
                  <span className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
                    {getTeamLabel(currentSession.team, state.language, currentTeamCustom)}
                  </span>
                  <span className="text-2xl sm:text-4xl text-zinc-400" aria-hidden="true">·</span>
                  <span className="font-display text-2xl sm:text-4xl font-semibold text-zinc-700 dark:text-zinc-200">
                    {getRoleLabel(currentSession.role, state.language)}
                  </span>
                </div>
                <div
                  className={`text-xs sm:text-sm font-bold tracking-[0.16em] uppercase ${
                    isOvertime || state.timerState.status === 'FINISHED'
                      ? 'text-red-600 dark:text-red-400'
                      : state.timerState.status === 'PAUSED'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {statusText}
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
                fontSizeStyle="clamp(4rem, 16dvh, 9.5rem)"
                mainTestId="remote-main-timer"
              />

              {renderPoiBanner(false)}
            </>
          )}
        </main>

        {/* Adaptive Bottom Desktop-Style Operator Dock */}
        <footer className="relative z-10 shrink-0 px-3 sm:px-5 py-2.5 border-t border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl">
          <div className="max-w-5xl mx-auto space-y-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={startDisabled}
                onClick={handlePrimaryPlayPause}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-bold text-xs disabled:opacity-40 cursor-pointer whitespace-nowrap"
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
                disabled={isSpinnerStage}
                onClick={onReset}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl border border-zinc-300 dark:border-white/15 font-semibold text-xs disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.resetTimer}
              </button>

              {poiAvailability === 'PENDING_CONFIRMATION' ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="btn-accept-poi"
                    onClick={onAcceptPoi}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {t.acceptPoi}
                  </button>
                  <button
                    type="button"
                    data-testid="btn-reject-poi"
                    onClick={onRejectPoi}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-red-600 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    {t.declinePoi}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={poiAvailability !== 'OPEN'}
                  onClick={onStartPoi}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-emerald-600 text-white font-bold text-xs disabled:opacity-35 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  {t.startPoi}
                </button>
              )}

              <button
                type="button"
                disabled={poiAvailability !== 'ACTIVE'}
                onClick={onEndPoi}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 rounded-xl bg-red-600 text-white font-bold text-xs disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5" />
                {t.endPoi}
              </button>

              <button
                type="button"
                disabled={poiAvailability !== 'BEFORE_OPEN'}
                onClick={onPoiUnavailable}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-200 font-bold text-xs disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                {t.poiUnavailableBtn}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={isFirstStep}
                onClick={onPrevSession}
                className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-bold disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{t.previousSession}</span>
              </button>
              <button
                type="button"
                disabled={nextDisabled}
                onClick={onNextSession}
                className="inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 text-xs font-bold disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                <span>{t.nextSession}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenModal('time')}
                className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{t.menuTime}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenModal('navigation')}
                className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{t.menuNavigation}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenModal('settings')}
                className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>{t.menuSettings}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenModal('more')}
                className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
                <span>{t.menuMore}</span>
              </button>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // 3. FULL SCREEN — LANDSCAPE MODE (Compact Top Bar + Wide Stage + 7-Item Single-Row Bar)
  // =========================================================================
  if (viewport.layoutTier === 'landscape') {
    return (
      <div
        ref={containerRef}
        data-testid="remote-fullscreen-landscape"
        className="h-dvh w-full overflow-hidden flex flex-col justify-between bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 select-none"
      >
        {/* Preserved Compact Top Bar */}
        <header className="shrink-0 px-3 sm:px-4 py-1.5 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <span className="font-display font-bold truncate">{titleText}</span>
            <span className="text-zinc-400 shrink-0" aria-hidden="true">·</span>
            <span className="font-mono-tabular font-semibold text-zinc-600 dark:text-zinc-300 shrink-0">
              {stageLabelHeader}
            </span>
            <span className="text-zinc-400 hidden sm:inline shrink-0" aria-hidden="true">·</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 shrink-0">
              {isOnline ? (
                <Wifi className="w-3 h-3 text-emerald-500" />
              ) : (
                <WifiOff className="w-3 h-3 text-amber-500" />
              )}
              <span>{syncLabel}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenDisplaySetup}
              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-xl border border-zinc-300 dark:border-white/15 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t.displaySetupBtn}</span>
            </button>
            <button
              type="button"
              onClick={(e) => onToggleTheme(e)}
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
              className="w-8 h-8 rounded-xl border border-zinc-300 dark:border-white/15 flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Full-Width Horizontal Stage */}
        <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-4 py-1.5 gap-1.5 text-center">
          {!isDebateStage ? (
            <ImpromptuStageView
              state={state}
              nowMs={nowMs}
              theme={theme}
              compact={false}
              isLandscapeMobile
              isPairedRemote={isPairedRemote}
              onProceedToCaseBuilding={onProceedStage}
              onKeepViewingMotion={onKeepViewingMotion}
              motionChoiceDismissed={motionChoiceDismissed}
            />
          ) : (
            <div className="w-full max-w-5xl flex items-center justify-between gap-4">
              {/* Left: Speaker Identity + Status + POI Banner */}
              <div className="flex-1 min-w-0 flex flex-col items-start justify-center gap-1.5 text-left">
                <div className="font-display text-lg sm:text-2xl font-extrabold leading-tight break-words w-full">
                  {getTeamLabel(currentSession.team, state.language, currentTeamCustom)} ·{' '}
                  {getRoleLabel(currentSession.role, state.language)}
                </div>
                <div className="flex items-center gap-2 text-[11px] w-full">
                  <span
                    className={`font-bold tracking-[0.14em] uppercase shrink-0 ${
                      isOvertime || state.timerState.status === 'FINISHED'
                        ? 'text-red-600 dark:text-red-400'
                        : state.timerState.status === 'PAUSED'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {statusText}
                  </span>
                  {nextSession && (
                    <>
                      <span className="text-zinc-400" aria-hidden="true">·</span>
                      <span className="text-zinc-500 dark:text-zinc-400 truncate">
                        {t.nextSpeakerLabel}: {formatSessionLabel(nextSession, state.language, teamNames)}
                      </span>
                    </>
                  )}
                </div>
                {renderPoiBanner(true)}
              </div>

              {/* Right: Dominant Animated Flip Clock */}
              <div className="shrink-0 w-[230px] sm:w-[290px] flex items-center justify-center">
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
                  fontSizeStyle="clamp(3.25rem, 23dvh, 5.75rem)"
                  compactOvertimeButtons
                  mainTestId="remote-main-timer"
                />
              </div>
            </div>
          )}
        </main>

        {/* Single Horizontal Row 7-Item Control Bar + More Popover */}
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
      </div>
    );
  }

  // =========================================================================
  // 4. FULL SCREEN — PORTRAIT MODE (Default Full Screen Vertical One-Handed, ZERO scroll)
  // =========================================================================
  return (
    <div
      ref={containerRef}
      data-testid="remote-fullscreen-portrait"
      className="h-dvh w-full overflow-hidden flex flex-col justify-between bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 select-none"
    >
      {/* Compact Header */}
      <header className="shrink-0 px-4 py-2.5 border-b border-zinc-200/80 dark:border-white/10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display text-sm font-bold truncate">{titleText}</div>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
            {isOnline ? (
              <Wifi className="w-3 h-3 text-emerald-500 shrink-0" />
            ) : (
              <WifiOff className="w-3 h-3 text-amber-500 shrink-0" />
            )}
            <span className="truncate">{syncLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular shrink-0">{stageLabelHeader}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenDisplaySetup}
            aria-label={t.displaySetupBtn}
            className="w-11 h-11 rounded-xl border border-zinc-300 dark:border-white/15 flex items-center justify-center cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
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

      {/* Center Focal Match Stage */}
      <main className="flex-1 min-h-0 flex flex-col items-center justify-center px-4 py-2 gap-2.5 text-center">
        {!isDebateStage ? (
          <ImpromptuStageView
            state={state}
            nowMs={nowMs}
            theme={theme}
            compact={false}
            isLandscapeMobile={false}
            isPairedRemote={isPairedRemote}
            onProceedToCaseBuilding={onProceedStage}
            onKeepViewingMotion={onKeepViewingMotion}
            motionChoiceDismissed={motionChoiceDismissed}
          />
        ) : (
          <>
            {(prevSession || nextSession) && (
              <div className="w-full max-w-md flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                <span className="break-words max-w-[46%]">
                  {prevSession ? formatSessionLabel(prevSession, state.language, teamNames) : ''}
                </span>
                <span className="break-words max-w-[46%] text-right">
                  {nextSession
                    ? `${t.nextSpeakerLabel}: ${formatSessionLabel(
                        nextSession,
                        state.language,
                        teamNames
                      )}`
                    : ''}
                </span>
              </div>
            )}

            <div className="space-y-1 max-w-full">
              <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                {getTeamLabel(currentSession.team, state.language, currentTeamCustom)} ·{' '}
                {getRoleLabel(currentSession.role, state.language)}
              </div>
              <div
                className={`text-xs font-bold tracking-[0.16em] uppercase ${
                  isOvertime || state.timerState.status === 'FINISHED'
                    ? 'text-red-600 dark:text-red-400'
                    : state.timerState.status === 'PAUSED'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {statusText}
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
              fontSizeStyle="clamp(3.75rem, 17vw, 6.25rem)"
              compactOvertimeButtons
              mainTestId="remote-main-timer"
            />

            {renderPoiBanner(false)}
          </>
        )}
      </main>

      {/* One-Handed Thumb-Zone Bottom Dock (Zero scroll, zero truncated labels, >=44px hit targets) */}
      <footer className="shrink-0 px-3.5 pb-3 pt-2.5 border-t border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl">
        <div className="max-w-md mx-auto space-y-2">
          <div className="grid grid-cols-3 gap-2">
            {state.timerState.status === 'RUNNING' ? (
              <button
                type="button"
                disabled={isMotionStage}
                onClick={() => triggerPress('pause', onPause)}
                className={`col-span-2 min-h-[46px] rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer transition whitespace-nowrap ${
                  pressedId === 'pause' ? 'scale-95' : ''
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
                className={`col-span-2 min-h-[46px] rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer transition whitespace-nowrap ${
                  pressedId === 'start' ? 'scale-95' : ''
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
              className="min-h-[46px] rounded-2xl border border-zinc-300 dark:border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              {t.resetTimer}
            </button>
          </div>

          {poiAvailability === 'PENDING_CONFIRMATION' ? (
            <div className="grid grid-cols-2 gap-2" data-testid="portrait-poi-confirm-pair">
              <button
                type="button"
                data-testid="btn-accept-poi"
                onClick={() => triggerPress('accept-poi', onAcceptPoi)}
                className="min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer px-2 whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                {t.acceptPoi}
              </button>
              <button
                type="button"
                data-testid="btn-reject-poi"
                onClick={() => triggerPress('reject-poi', onRejectPoi)}
                className="min-h-[44px] rounded-xl bg-red-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer px-2 whitespace-nowrap"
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
                onClick={() => triggerPress('start-poi', onStartPoi)}
                className="min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-35 cursor-pointer px-2 whitespace-nowrap"
              >
                {t.startPoi}
              </button>
              <button
                type="button"
                disabled={poiAvailability !== 'ACTIVE'}
                onClick={() => triggerPress('end-poi', onEndPoi)}
                className="min-h-[44px] rounded-xl bg-red-600 text-white text-xs font-bold disabled:opacity-35 cursor-pointer px-2 whitespace-nowrap"
              >
                {t.endPoi}
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={poiAvailability !== 'BEFORE_OPEN'}
            onClick={() => triggerPress('unavail-poi', onPoiUnavailable)}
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
};
