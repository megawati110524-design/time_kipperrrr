import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FitTimer } from './FitTimer';
import { VolumeX } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { formatClockMs, getEffectiveTeamNames, getMainRemainingMs } from '../engine/matchEngine';
import { getContinuousTimerColor } from '../engine/timerColor';
import { getTranslations } from '../i18n/translations';
import type { DebateMatchState, ThemeMode } from '../types/debate';
import { TeamNameMarquee, TeamNameMarqueeGroup } from './TeamNameMarquee';

interface ImpromptuStageViewProps {
  state: DebateMatchState;
  nowMs: number;
  theme: ThemeMode;
  compact: boolean;
  isLandscapeMobile: boolean;
  isPairedRemote: boolean;
  onProceedToCaseBuilding: () => void;
  onKeepViewingMotion: () => void;
  motionChoiceDismissed: boolean;
}

export const ImpromptuStageView: React.FC<ImpromptuStageViewProps> = ({
  state,
  nowMs,
  theme,
  compact,
  isLandscapeMobile,
  isPairedRemote,
  onProceedToCaseBuilding,
  onKeepViewingMotion,
  motionChoiceDismissed,
}) => {
  const t = getTranslations(state.language);
  const alloc = state.allocationState;

  // Deterministic 7s wheel rotation via requestAnimationFrame
  const [wheelAngleDeg, setWheelAngleDeg] = useState<number>(0);
  const lastTickSectorRef = useRef<number>(-1);
  const landedCueRef = useRef<string>('');

  // Number of equal sectors (6 wedges: alternating Team 1 / Team 2)
  const sectors = 6;
  const sectorDeg = 360 / sectors;

  // Target final angle so pointer at top (0 deg / 12 o'clock) lands cleanly on winnerIndex parity wedge
  // Wedge i spans [i * 60, (i+1) * 60] clockwise from top.
  // Even indices (0, 2, 4) = Team 1; Odd indices (1, 3, 5) = Team 2.
  const targetFinalAngle = useMemo(() => {
    const chosenSector = alloc.winnerIndex === 0 ? 2 : 3;
    const centerOffset = chosenSector * sectorDeg + sectorDeg / 2;
    // Rotate clockwise 7 full spins so centerOffset ends under top pointer (0deg => 360 - centerOffset)
    return 7 * 360 + (360 - centerOffset);
  }, [alloc.winnerIndex, sectorDeg]);

  useEffect(() => {
    if (state.matchStage !== 'SPINNER') return;

    if (alloc.status === 'IDLE') {
      setWheelAngleDeg(0);
      lastTickSectorRef.current = -1;
      landedCueRef.current = '';
      return;
    }

    if (alloc.status === 'STOPPED' || alloc.status === 'REVEALED') {
      setWheelAngleDeg(targetFinalAngle);
      const landKey = `${state.sessionId}_${alloc.startedAtMs}`;
      if (!isPairedRemote && landedCueRef.current !== landKey) {
        landedCueRef.current = landKey;
        soundEngine.playSpinnerLand(state.bellConfig.enabled ? state.bellConfig.volume * 0.55 : 0);
      }
      return;
    }

    let rafId = 0;
    const step = () => {
      const elapsed = Math.max(0, Date.now() - alloc.startedAtMs);
      const progress = Math.min(1, elapsed / Math.max(1, alloc.durationMs));
      const eased = 1 - Math.pow(1 - progress, 3);
      const angle = eased * targetFinalAngle;
      setWheelAngleDeg(angle);

      const sectorNow = Math.floor(angle / sectorDeg);
      if (sectorNow !== lastTickSectorRef.current && progress < 0.98) {
        lastTickSectorRef.current = sectorNow;
        if (!isPairedRemote && state.bellConfig.enabled) {
          soundEngine.playSpinnerTick(state.bellConfig.volume * 0.35);
        }
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    state.matchStage,
    state.sessionId,
    state.bellConfig.enabled,
    state.bellConfig.volume,
    alloc.status,
    alloc.startedAtMs,
    alloc.durationMs,
    targetFinalAngle,
    sectorDeg,
    isPairedRemote,
  ]);

  const team1Label = state.config.team1Name.trim() || 'Tim 1';
  const team2Label = state.config.team2Name.trim() || 'Tim 2';
  const effectiveTeams = getEffectiveTeamNames(state);

  // =========================================================================
  // STAGE 1: SPINNER (7s Deterministic Team Side Allocation)
  // =========================================================================
  if (state.matchStage === 'SPINNER') {
    const isRevealed = alloc.status === 'REVEALED';
    const isSpinning = alloc.status === 'SPINNING';
    const isStopped = alloc.status === 'STOPPED';

    const wheelSizeClass = compact
      ? 'w-32 h-32'
      : isLandscapeMobile
      ? 'w-44 h-44'
      : 'w-56 h-56 sm:w-72 sm:h-72';

    return (
      <div
        data-testid="stage-spinner"
        className={`w-full h-full flex ${
          isLandscapeMobile && !compact
            ? 'flex-row items-center justify-center gap-6 px-4'
            : 'flex-col items-center justify-center gap-3 px-4 text-center'
        }`}
      >
        <div className={isLandscapeMobile && !compact ? 'space-y-2 max-w-sm text-left' : 'space-y-1 max-w-xl'}>
          <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-zinc-500 dark:text-zinc-400">
            {t.impromptuMotionTitle}
          </div>
          <h2
            className={`font-display font-extrabold tracking-tight ${
              compact ? 'text-base' : 'text-2xl sm:text-3xl'
            }`}
          >
            {t.spinnerStageTitle}
          </h2>
          {!compact && (
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
              {alloc.status === 'IDLE'
                ? t.spinnerStageSubtitle
                : isSpinning
                ? t.spinnerSpinningStatus
                : `${t.spinnerWinnerLabel}: ${alloc.proTeamName}`}
            </p>
          )}
        </div>

        {/* If REVEALED, show crisp PRO (left) vs KONTRA (right) cards */}
        {isRevealed ? (
          <TeamNameMarqueeGroup
            testId="spinner-result-cards"
            className={`w-full max-w-3xl grid grid-cols-2 ${compact ? 'gap-2' : 'gap-4'}`}
          >
            <div className="rounded-3xl border-2 border-emerald-500/60 bg-emerald-500/12 dark:bg-emerald-500/18 p-4 sm:p-6 text-center">
              <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-emerald-700 dark:text-emerald-300">
                {t.spinnerProSide}
              </div>
              <TeamNameMarquee
                testId="allocated-pro-name"
                className={`font-display font-extrabold mt-1 ${
                  compact ? 'text-lg' : 'text-2xl sm:text-4xl'
                }`}
                text={alloc.proTeamName}
              />
            </div>

            <div className="rounded-3xl border border-zinc-300 dark:border-white/20 glass-surface p-4 sm:p-6 text-center">
              <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-zinc-500 dark:text-zinc-400">
                {t.spinnerKontraSide}
              </div>
              <TeamNameMarquee
                testId="allocated-kontra-name"
                className={`font-display font-extrabold mt-1 ${
                  compact ? 'text-lg' : 'text-2xl sm:text-4xl'
                }`}
                text={alloc.kontraTeamName}
              />
            </div>
          </TeamNameMarqueeGroup>
        ) : (
          <div className="relative flex flex-col items-center justify-center shrink-0">
            {/* Top Pointer */}
            <div
              aria-hidden="true"
              className="w-0 h-0 border-l-[10px] border-r-[10px] border-t-[16px] border-l-transparent border-r-transparent border-t-emerald-500 -mb-2 z-20 drop-shadow"
            />
            <div className={`relative ${wheelSizeClass}`}>
              <svg
                viewBox="0 0 200 200"
                className="w-full h-full drop-shadow-xl"
                style={{ transform: `rotate(${wheelAngleDeg}deg)` }}
                aria-label={t.spinnerStageTitle}
              >
                <g transform="translate(100,100)">
                  {Array.from({ length: sectors }).map((_, idx) => {
                    const startDeg = idx * sectorDeg - 90;
                    const endDeg = (idx + 1) * sectorDeg - 90;
                    const startRad = (startDeg * Math.PI) / 180;
                    const endRad = (endDeg * Math.PI) / 180;
                    const x1 = Math.cos(startRad) * 94;
                    const y1 = Math.sin(startRad) * 94;
                    const x2 = Math.cos(endRad) * 94;
                    const y2 = Math.sin(endRad) * 94;
                    const midRad = ((startDeg + endDeg) / 2) * (Math.PI / 180);
                    const tx = Math.cos(midRad) * 56;
                    const ty = Math.sin(midRad) * 56;
                    const isTeam1 = idx % 2 === 0;
                    const fill = isTeam1
                      ? theme === 'dark'
                        ? '#fafafa'
                        : '#18181b'
                      : theme === 'dark'
                      ? '#27272a'
                      : '#e4e4e7';
                    const textColor = isTeam1
                      ? theme === 'dark'
                        ? '#09090b'
                        : '#fafafa'
                      : theme === 'dark'
                      ? '#fafafa'
                      : '#09090b';

                    return (
                      <g key={idx}>
                        <path
                          d={`M 0 0 L ${x1} ${y1} A 94 94 0 0 1 ${x2} ${y2} Z`}
                          fill={fill}
                          stroke={theme === 'dark' ? '#3f3f46' : '#a1a1aa'}
                          strokeWidth="1.5"
                        />
                        <text
                          x={tx}
                          y={ty}
                          fill={textColor}
                          fontSize="10"
                          fontWeight="700"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${startDeg + sectorDeg / 2 + 90}, ${tx}, ${ty})`}
                        >
                          {(isTeam1 ? team1Label : team2Label).slice(0, 11)}
                        </text>
                      </g>
                    );
                  })}
                  <circle
                    cx="0"
                    cy="0"
                    r="16"
                    fill={theme === 'dark' ? '#09090b' : '#ffffff'}
                    stroke="#10b981"
                    strokeWidth="3"
                  />
                </g>
              </svg>
            </div>
            {(isSpinning || isStopped) && (
              <div className="mt-2 font-mono-tabular text-xs font-bold tracking-wider uppercase text-emerald-600 dark:text-emerald-400">
                {isStopped ? `${t.spinnerWinnerLabel}: ${alloc.proTeamName}` : t.spinnerSpinningStatus}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // STAGE 2: MOTION PRESENTATION (45s Silent Countdown, zero bells/voice)
  // =========================================================================
  if (state.matchStage === 'MOTION') {
    const remMs = getMainRemainingMs(state, nowMs);
    const totalMs = state.timerState.initialDurationMs;
    const isFinished = state.timerState.status === 'FINISHED' || remMs <= 0;
    const colorInfo = getContinuousTimerColor({
      remainingMs: remMs,
      totalMs,
      theme,
      isFinished,
    });
    const motionHasText =
      state.config.motionTextEnabled && state.config.motionText.trim().length > 0;

    return (
      <div
        data-testid="stage-motion"
        className="w-full h-full flex flex-col items-center justify-center px-4 text-center gap-2 sm:gap-3"
      >
        <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] uppercase text-zinc-500 dark:text-zinc-400">
          <VolumeX className="w-3.5 h-3.5" />
          <span>{t.motionStageTitle}</span>
          <span aria-hidden="true">·</span>
          <span>{t.motionStageSilentBadge}</span>
        </div>

        {/* Timer */}
        <FitTimer
          data-testid="motion-timer-display"
          className={`font-mono-tabular font-extrabold tracking-tight leading-none ${
            colorInfo.shouldBlinkZero ? 'animate-timer-zero-blink' : ''
          }`}
          style={{
            color: colorInfo.color,
            textShadow: colorInfo.textShadow,
          }}
        >
          {formatClockMs(remMs)}
        </FitTimer>

        {/* Motion Text or Judge-Reads Notice */}
        <div
          className={`glass-surface w-full max-w-3xl rounded-2xl ${
            compact ? 'px-3 py-2 max-h-20 overflow-y-auto' : 'px-5 py-4 max-h-44 overflow-y-auto'
          }`}
        >
          {motionHasText ? (
            <p
              className={`font-display font-bold leading-snug text-zinc-950 dark:text-white ${
                compact ? 'text-xs' : 'text-base sm:text-2xl'
              }`}
            >
              “{state.config.motionText.trim()}”
            </p>
          ) : (
            <p className={`font-medium text-zinc-600 dark:text-zinc-300 ${compact ? 'text-xs' : 'text-sm sm:text-base'}`}>
              {t.motionJudgeReadsNotice}
            </p>
          )}
        </div>

        {/* 00:00 End Prompt: Tetap Lihat Mosi vs Lanjut Case Building */}
        {isFinished && !motionChoiceDismissed && (
          <div
            data-testid="motion-finished-choice"
            className="glass-surface rounded-2xl px-4 py-2.5 border border-emerald-500/40 flex flex-wrap items-center justify-center gap-2 max-w-2xl"
          >
            <span className="text-xs font-semibold">{t.motionExpiredChoicePrompt}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onKeepViewingMotion}
                className="min-h-[36px] px-3.5 rounded-xl border border-zinc-300 dark:border-white/20 text-xs font-bold cursor-pointer"
              >
                {t.motionKeepViewing}
              </button>
              <button
                type="button"
                onClick={onProceedToCaseBuilding}
                className="min-h-[36px] px-3.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold cursor-pointer"
              >
                {t.motionProceedToCaseBuilding}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // STAGE 3: CASE BUILDING
  // =========================================================================
  const remMs = getMainRemainingMs(state, nowMs);
  const totalMs = state.timerState.initialDurationMs;
  const isFinished = state.timerState.status === 'FINISHED' || remMs <= 0;
  const colorInfo = getContinuousTimerColor({
    remainingMs: remMs,
    totalMs,
    theme,
    isFinished,
  });

  return (
    <div
      data-testid="stage-case-building"
      className="w-full h-full flex flex-col items-center justify-center px-4 text-center gap-2 sm:gap-3"
    >
      <div className="space-y-1">
        <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-zinc-500 dark:text-zinc-400">
          {t.caseBuildingTitle}
        </div>
        <div className={`flex items-center justify-center gap-2 flex-wrap font-display font-bold ${compact ? 'text-xs' : 'text-base sm:text-xl'}`}>
          <span>{t.teamPro}: {effectiveTeams.pro || team1Label}</span>
          <span className="text-zinc-400" aria-hidden="true">vs</span>
          <span>{t.teamKontra}: {effectiveTeams.kontra || team2Label}</span>
        </div>
        <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-zinc-500 dark:text-zinc-400">
          {isFinished
            ? t.statusTimeUp
            : state.timerState.status === 'PAUSED'
            ? t.statusPaused
            : state.timerState.status === 'RUNNING'
            ? t.caseBuildingSubtitle
            : t.caseBuildingReadyStatus}
        </div>
      </div>

      <FitTimer
        data-testid="case-building-timer-display"
        className={`font-mono-tabular font-extrabold tracking-tight leading-none ${
          colorInfo.shouldBlinkZero ? 'animate-timer-zero-blink' : ''
        }`}
        style={{
          color: colorInfo.color,
          textShadow: colorInfo.textShadow,
        }}
      >
        {formatClockMs(remMs)}
      </FitTimer>
    </div>
  );
};
