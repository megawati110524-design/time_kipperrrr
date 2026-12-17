import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Hand,
  MoreHorizontal,
  Pause,
  Play,
  Square,
  X,
} from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { DebateMatchState, PoiAvailability } from '../types/debate';
import type { DashboardModalKind } from './DashboardModals';
import { MorePopoverMenu } from './MorePopoverMenu';

interface CompactBarProps {
  state: DebateMatchState;
  poiAvailability: PoiAvailability;
  isFirstStep: boolean;
  nextDisabled: boolean;
  startDisabled: boolean;
  onStartOrPauseOrResume: () => void;
  onStartPoi: () => void;
  onAcceptPoi: () => void;
  onRejectPoi: () => void;
  onEndPoi: () => void;
  onPoiUnavailable: () => void;
  onPrev: () => void;
  onNext: () => void;
  onReset: () => void;
  onOpenModal: (modal: DashboardModalKind) => void;
}

export const LandscapeControlBar: React.FC<CompactBarProps> = ({
  state,
  poiAvailability,
  isFirstStep,
  nextDisabled,
  startDisabled,
  onStartOrPauseOrResume,
  onStartPoi,
  onAcceptPoi,
  onRejectPoi,
  onEndPoi,
  onPoiUnavailable,
  onPrev,
  onNext,
  onReset,
  onOpenModal,
}) => {
  const t = getTranslations(state.language);
  const [moreOpen, setMoreOpen] = useState(false);

  const isRunning =
    state.timerState.status === 'RUNNING' ||
    (state.matchStage === 'SPINNER' && state.allocationState.status === 'SPINNING');

  const primaryLabel = isRunning
    ? t.pauseTimer
    : state.timerState.status === 'PAUSED'
    ? t.resumeTimer
    : t.startTimer;

  return (
    <>
      <footer
        data-testid="landscape-control-bar"
        data-monitor-controls=""
        className="relative z-20 shrink-0 px-2.5 sm:px-4 py-2 border-t border-zinc-200/80 dark:border-white/10 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-xl"
      >
        <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-1.5 flex-nowrap">
          {/* 1. MULAI / JEDA / LANJUTKAN (Icon + Text) */}
          <button
            type="button"
            data-testid="landscape-btn-play"
            disabled={startDisabled}
            onClick={onStartOrPauseOrResume}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-[11px] sm:text-xs font-bold disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isRunning ? <Pause className="w-3.5 h-3.5 shrink-0" /> : <Play className="w-3.5 h-3.5 shrink-0" />}
            <span>{primaryLabel}</span>
          </button>

          {/* 2. INTERUPSI (Icon + Text, or TERIMA / TOLAK confirmation pair) */}
          {poiAvailability === 'PENDING_CONFIRMATION' ? (
            <div className="flex items-center gap-1 shrink-0" data-testid="landscape-poi-confirm-pair">
              <button
                type="button"
                data-testid="btn-accept-poi"
                onClick={onAcceptPoi}
                className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{t.acceptPoi}</span>
              </button>
              <button
                type="button"
                data-testid="btn-reject-poi"
                onClick={onRejectPoi}
                className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 rounded-xl bg-red-600 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
                <span>{t.declinePoi}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid="landscape-btn-poi"
              disabled={poiAvailability !== 'OPEN'}
              onClick={onStartPoi}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-emerald-600 text-white text-[11px] sm:text-xs font-bold disabled:opacity-35 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Hand className="w-3.5 h-3.5 shrink-0" />
              <span>{t.landscapePoiLabel}</span>
            </button>
          )}

          {/* 3. AKHIRI INTERUPSI (Icon + Text) */}
          <button
            type="button"
            data-testid="landscape-btn-end-poi"
            disabled={poiAvailability !== 'ACTIVE'}
            onClick={onEndPoi}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-red-600 text-white text-[11px] sm:text-xs font-bold disabled:opacity-35 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Square className="w-3.5 h-3.5 shrink-0" />
            <span>{t.endPoi}</span>
          </button>

          {/* 4. SEBELUMNYA (Left Arrow Icon ONLY) */}
          <button
            type="button"
            data-testid="landscape-btn-prev"
            disabled={isFirstStep}
            onClick={onPrev}
            aria-label={t.previousSession}
            title={t.previousSession}
            className="w-10 h-10 rounded-xl border border-zinc-300 dark:border-white/15 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* 5. BERIKUTNYA (Right Arrow Icon ONLY) */}
          <button
            type="button"
            data-testid="landscape-btn-next"
            disabled={nextDisabled}
            onClick={onNext}
            aria-label={t.nextSession}
            title={t.nextSession}
            className="w-10 h-10 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 flex items-center justify-center hover:opacity-90 disabled:opacity-35 cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* 6. Indikator interupsi belum tersedia (Icon ONLY) */}
          <button
            type="button"
            data-testid="landscape-btn-poi-unavail"
            disabled={poiAvailability !== 'BEFORE_OPEN'}
            onClick={onPoiUnavailable}
            aria-label={t.poiUnavailableBtn}
            title={t.poiUnavailableBtn}
            className={`w-10 h-10 rounded-xl border flex items-center justify-center transition shrink-0 ${
              poiAvailability === 'BEFORE_OPEN'
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300 cursor-pointer'
                : 'border-zinc-200 dark:border-white/10 text-zinc-400 dark:text-zinc-600 opacity-50 cursor-default'
            }`}
          >
            <AlertCircle className="w-4 h-4" />
          </button>

          {/* 7. More (Ellipsis Icon + "More" Text) */}
          <button
            type="button"
            data-testid="landscape-btn-more"
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            onClick={() => setMoreOpen((v) => !v)}
            className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-zinc-300 dark:border-white/15 text-[11px] sm:text-xs font-bold hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
          >
            <MoreHorizontal className="w-4 h-4 shrink-0" />
            <span>{t.landscapeMoreBtn}</span>
          </button>
        </div>
      </footer>

      <MorePopoverMenu
        open={moreOpen}
        language={state.language}
        onClose={() => setMoreOpen(false)}
        onReset={onReset}
        onOpenModal={onOpenModal}
      />
    </>
  );
};

export const SplitScreenControlBar: React.FC<CompactBarProps> = ({
  state,
  poiAvailability,
  isFirstStep,
  nextDisabled,
  startDisabled,
  onStartOrPauseOrResume,
  onStartPoi,
  onAcceptPoi,
  onRejectPoi,
  onEndPoi,
  onPoiUnavailable,
  onPrev,
  onNext,
  onReset,
  onOpenModal,
}) => {
  const t = getTranslations(state.language);
  const [moreOpen, setMoreOpen] = useState(false);

  const isRunning =
    state.timerState.status === 'RUNNING' ||
    (state.matchStage === 'SPINNER' && state.allocationState.status === 'SPINNING');

  const circleBase =
    'w-[38px] h-[38px] min-[370px]:w-[42px] min-[370px]:h-[42px] rounded-full flex items-center justify-center transition shrink-0';

  return (
    <>
      <footer
        data-testid="split-control-bar"
        data-monitor-controls=""
        className="relative z-20 shrink-0 px-2.5 py-2 border-t border-zinc-200/80 dark:border-white/10 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-xl"
      >
        <div className="w-full max-w-md mx-auto flex items-center justify-between gap-1 flex-nowrap">
          {/* 1. Mulai / Jeda */}
          <button
            type="button"
            data-testid="split-btn-play"
            disabled={startDisabled}
            onClick={onStartOrPauseOrResume}
            aria-label={
              isRunning
                ? t.pauseTimer
                : state.timerState.status === 'PAUSED'
                ? t.resumeTimer
                : t.startTimer
            }
            title={
              isRunning
                ? t.pauseTimer
                : state.timerState.status === 'PAUSED'
                ? t.resumeTimer
                : t.startTimer
            }
            className={`${circleBase} bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-40 cursor-pointer`}
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          {/* 2. Interupsi (or compact Accept / Decline circles when confirmation pending) */}
          {poiAvailability === 'PENDING_CONFIRMATION' ? (
            <div className="flex items-center gap-1 shrink-0" data-testid="split-poi-confirm-pair">
              <button
                type="button"
                data-testid="btn-accept-poi"
                onClick={onAcceptPoi}
                aria-label={t.acceptPoi}
                title={t.acceptPoi}
                className="w-[34px] h-[34px] rounded-full bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="btn-reject-poi"
                onClick={onRejectPoi}
                aria-label={t.declinePoi}
                title={t.declinePoi}
                className="w-[34px] h-[34px] rounded-full bg-red-600 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid="split-btn-poi"
              disabled={poiAvailability !== 'OPEN'}
              onClick={onStartPoi}
              aria-label={t.startPoi}
              title={t.startPoi}
              className={`${circleBase} bg-emerald-600 text-white disabled:opacity-35 cursor-pointer`}
            >
              <Hand className="w-4 h-4" />
            </button>
          )}

          {/* 3. Akhiri Interupsi */}
          <button
            type="button"
            data-testid="split-btn-end-poi"
            disabled={poiAvailability !== 'ACTIVE'}
            onClick={onEndPoi}
            aria-label={t.endPoi}
            title={t.endPoi}
            className={`${circleBase} bg-red-600 text-white disabled:opacity-35 cursor-pointer`}
          >
            <Square className="w-4 h-4" />
          </button>

          {/* 4. Sebelumnya */}
          <button
            type="button"
            data-testid="split-btn-prev"
            disabled={isFirstStep}
            onClick={onPrev}
            aria-label={t.previousSession}
            title={t.previousSession}
            className={`${circleBase} border border-zinc-300 dark:border-white/15 disabled:opacity-35 cursor-pointer`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* 5. Berikutnya */}
          <button
            type="button"
            data-testid="split-btn-next"
            disabled={nextDisabled}
            onClick={onNext}
            aria-label={t.nextSession}
            title={t.nextSession}
            className={`${circleBase} bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 disabled:opacity-35 cursor-pointer`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* 6. Indikator interupsi belum tersedia */}
          <button
            type="button"
            data-testid="split-btn-poi-unavail"
            disabled={poiAvailability !== 'BEFORE_OPEN'}
            onClick={onPoiUnavailable}
            aria-label={t.poiUnavailableBtn}
            title={t.poiUnavailableBtn}
            className={`${circleBase} border ${
              poiAvailability === 'BEFORE_OPEN'
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300 cursor-pointer'
                : 'border-zinc-200 dark:border-white/10 text-zinc-400 dark:text-zinc-600 opacity-50 cursor-default'
            }`}
          >
            <AlertCircle className="w-4 h-4" />
          </button>

          {/* 7. More */}
          <button
            type="button"
            data-testid="split-btn-more"
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            aria-label={t.landscapeMoreBtn}
            title={t.landscapeMoreBtn}
            onClick={() => setMoreOpen((v) => !v)}
            className={`${circleBase} border border-zinc-300 dark:border-white/15 cursor-pointer`}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </footer>

      <MorePopoverMenu
        open={moreOpen}
        language={state.language}
        onClose={() => setMoreOpen(false)}
        onReset={onReset}
        onOpenModal={onOpenModal}
      />
    </>
  );
};
