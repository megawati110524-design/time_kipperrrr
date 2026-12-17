import React from 'react';
import { FitTimer } from './FitTimer';
import { formatClockMs } from '../engine/matchEngine';
import { getContinuousTimerColor } from '../engine/timerColor';
import { getTranslations } from '../i18n/translations';
import type { DebateLanguage, ThemeMode } from '../types/debate';

interface TimerFlipDisplayProps {
  displayClock: string;
  remainingMs: number;
  totalMs: number;
  theme: ThemeMode;
  language: DebateLanguage;
  isOvertime: boolean;
  isFinished: boolean;
  isUntimed: boolean;
  isPoiActive: boolean;
  poiRemainingMs: number;
  overtimePaused: boolean;
  onPauseOvertime: () => void;
  onResumeOvertime: () => void;
  onStopOvertime: () => void;
  fontSizeStyle: string;
  compactOvertimeButtons?: boolean;
  mainTestId?: string;
  /** Hanya untuk sesi tanpa timer (Perkenalan Tim): judul & tim yang sedang diperkenalkan. */
  untimedTitle?: string;
  untimedSubtitle?: string;
}

export const TimerFlipDisplay: React.FC<TimerFlipDisplayProps> = ({
  displayClock,
  remainingMs,
  totalMs,
  theme,
  language,
  isOvertime,
  isFinished,
  isUntimed,
  isPoiActive,
  poiRemainingMs,
  overtimePaused,
  onPauseOvertime,
  onResumeOvertime,
  onStopOvertime,
  compactOvertimeButtons = false,
  mainTestId = 'main-timer-display',
  untimedTitle,
  untimedSubtitle,
}) => {
  const t = getTranslations(language);
  const colorInfo = getContinuousTimerColor({
    remainingMs,
    totalMs,
    theme,
    isOvertime,
    isFinished,
    isUntimed,
  });

  return (
    <div className="timer-flip-scene w-full min-w-0 flex flex-col items-center justify-center">
      <div
        data-testid="timer-flip-card"
        className={`timer-flip-card w-full flex flex-col items-center justify-center ${
          isPoiActive ? 'is-flipped' : ''
        }`}
      >
        {/* Front Face: Primary Debate Speech Clock */}
        <div className="timer-flip-face w-full flex flex-col items-center justify-center">
          {isUntimed && untimedTitle ? (
            // Perkenalan Tim: tanpa timer. Hanya judul dan tim yang sedang diperkenalkan.
            <div
              data-testid="team-intro-panel"
              className="w-full text-center flex flex-col items-center justify-center gap-2 px-2"
            >
              <div className="text-xs sm:text-sm font-extrabold tracking-[0.25em] uppercase opacity-70">
                {untimedTitle}
              </div>
              {untimedSubtitle && (
                <div
                  className="font-extrabold leading-tight break-words"
                  style={{ fontSize: 'clamp(1.6rem, 7vw, 3.4rem)', color: colorInfo.color }}
                >
                  {untimedSubtitle}
                </div>
              )}
            </div>
          ) : (
            <FitTimer
            data-testid={mainTestId}
            className={`font-mono-tabular font-extrabold tracking-tight leading-none transition-colors duration-200 ${
              colorInfo.shouldBlinkZero ? 'animate-timer-zero-blink' : ''
            }`}
            style={{ color: colorInfo.color, textShadow: colorInfo.textShadow }}
          >
            {displayClock}
            </FitTimer>

          )}

          {isOvertime && !isPoiActive && (
            <div className={`flex items-center gap-2 ${compactOvertimeButtons ? 'mt-1.5' : 'mt-2.5'}`}>
              {overtimePaused ? (
                <button
                  type="button"
                  onClick={onResumeOvertime}
                  className={`${
                    compactOvertimeButtons ? 'min-h-[32px] px-2.5 text-[11px]' : 'min-h-[36px] px-4 text-xs'
                  } rounded-xl bg-red-600 text-white font-bold cursor-pointer whitespace-nowrap`}
                >
                  {t.resumeOvertime}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPauseOvertime}
                  className={`${
                    compactOvertimeButtons ? 'min-h-[32px] px-2.5 text-[11px]' : 'min-h-[36px] px-4 text-xs'
                  } rounded-xl border border-red-500/50 text-red-600 dark:text-red-300 font-bold cursor-pointer whitespace-nowrap`}
                >
                  {t.pauseOvertime}
                </button>
              )}
              <button
                type="button"
                onClick={onStopOvertime}
                className={`${
                  compactOvertimeButtons ? 'min-h-[32px] px-2.5 text-[11px]' : 'min-h-[36px] px-4 text-xs'
                } rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-bold cursor-pointer whitespace-nowrap`}
              >
                {t.stopOvertime}
              </button>
            </div>
          )}
        </div>

        {/* Back Face: Active POI Countdown */}
        <div
          data-testid="poi-flip-back-face"
          aria-hidden={!isPoiActive}
          className="timer-flip-back absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-emerald-600 text-white shadow-xl border border-emerald-400/50 px-4 py-2"
        >
          <div className="text-[10px] sm:text-xs font-extrabold tracking-[0.2em] uppercase opacity-90">
            {t.poiTimeTitle} · {t.poiActiveTitle}
          </div>
          <div
            data-testid="poi-flip-timer-display"
            className="font-mono-tabular font-extrabold tracking-tight leading-none mt-1"
            style={{ fontSize: 'calc(var(--fit, 3rem) * 0.75)' }}
          >
            {formatClockMs(poiRemainingMs)}
          </div>
        </div>
      </div>
    </div>
  );
};
