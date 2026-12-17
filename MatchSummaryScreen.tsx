import React, { useMemo, useState } from 'react';
import { FileDown, History, Home, Plus, RotateCcw, X } from 'lucide-react';
import {
  formatClockMs,
  formatElapsedClockMs,
  getEffectiveTeamNames,
  getSessionCompletionStatus,
  getSessionRemainingMsForReport,
} from '../engine/matchEngine';
import { getRoleLabel, getTeamLabel, getTranslations } from '../i18n/translations';
import type {
  DebateMatchState,
  MatchEvent,
  SessionCompletionStatus,
  ThemeMode,
} from '../types/debate';
import { exportMatchPdf } from '../utils/exportMatchPdf';
import { VantaBackground } from './VantaBackground';

interface MatchSummaryScreenProps {
  state: DebateMatchState;
  events: MatchEvent[];
  theme: ThemeMode;
  onRematch: () => void;
  onNewMatch: () => void;
  onBackHome: () => void;
}

export const MatchSummaryScreen: React.FC<MatchSummaryScreenProps> = ({
  state,
  events,
  theme,
  onRematch,
  onNewMatch,
  onBackHome,
}) => {
  const t = getTranslations(state.language);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const teamNames = useMemo(() => getEffectiveTeamNames(state), [state]);
  const totalPois = useMemo(
    () => state.sessions.reduce((acc, s) => acc + s.poiCount, 0),
    [state.sessions]
  );
  const totalOvertimeMs = useMemo(
    () => state.sessions.reduce((acc, s) => acc + s.overtimeUsedMs, 0),
    [state.sessions]
  );
  const totalActualMs = useMemo(
    () => state.sessions.reduce((acc, s) => acc + s.actualElapsedMs, 0),
    [state.sessions]
  );

  const showOvertime = totalOvertimeMs > 0;

  const teamComparison = useMemo(() => {
    const proSessions = state.sessions.filter((s) => s.team === 'PRO');
    const kontraSessions = state.sessions.filter((s) => s.team === 'KONTRA');

    const summarize = (list: typeof state.sessions) => ({
      actualMs: list.reduce((a, s) => a + s.actualElapsedMs, 0),
      initialMs: list.reduce((a, s) => a + s.initialDurationMs, 0),
      remainingMs: list.reduce((a, s) => a + getSessionRemainingMsForReport(s), 0),
      pois: list.reduce((a, s) => a + s.poiCount, 0),
      overtimeMs: list.reduce((a, s) => a + s.overtimeUsedMs, 0),
    });

    const pro = summarize(proSessions);
    const kontra = summarize(kontraSessions);
    const maxActual = Math.max(1, pro.actualMs, kontra.actualMs);
    const maxRemaining = Math.max(1, pro.remainingMs, kontra.remainingMs);
    const maxPois = Math.max(1, pro.pois, kontra.pois);
    return { pro, kontra, maxActual, maxRemaining, maxPois };
  }, [state.sessions]);

  const formatSource = (src: MatchEvent['source']) => {
    if (src === 'MONITOR') return t.sourceMonitor;
    if (src === 'REMOTE') return t.sourceRemote;
    return t.sourceSystem;
  };

  const renderStatusBadge = (status: SessionCompletionStatus) => {
    switch (status) {
      case 'DILEWATI':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-200/70 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[10px] font-bold tracking-wide">
            {t.statusDilewati}
          </span>
        );
      case 'MENGGUNAKAN_WAKTU_TAMBAHAN':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-200 text-[10px] font-bold tracking-wide">
            {t.statusUsingOvertime}
          </span>
        );
      case 'DIHABISKAN':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300 text-[10px] font-bold tracking-wide">
            {t.statusDihabiskan}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold tracking-wide">
            {t.statusSelesaiNormal}
          </span>
        );
    }
  };

  const timedSessions = state.sessions.filter((s) => s.role !== 'INTRO' && s.initialDurationMs > 0);
  const proDisplay = teamNames.pro
    ? `${getTeamLabel('PRO', state.language)} · ${teamNames.pro}`
    : getTeamLabel('PRO', state.language);
  const kontraDisplay = teamNames.kontra
    ? `${getTeamLabel('KONTRA', state.language)} · ${teamNames.kontra}`
    : getTeamLabel('KONTRA', state.language);

  return (
    <div
      data-testid="match-summary-screen"
      className="relative min-h-screen w-full overflow-x-hidden bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 p-4 sm:p-6 lg:p-8"
    >
      <VantaBackground theme={theme} className="opacity-70" />

      <div className="relative z-10 max-w-6xl w-full mx-auto flex flex-col gap-5">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {t.appName}
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight mt-0.5">
              {t.summaryTitle}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              {t.summarySubtitle}
            </p>
          </div>
          <div className="text-xs text-zinc-600 dark:text-zinc-300 flex items-center gap-2.5 flex-wrap">
            <span>
              {t.summaryModeLabel}:{' '}
              <strong>
                {state.config.motionType === 'impromptu'
                  ? t.impromptuMotionTitle
                  : t.preparedMotionTitle}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t.summaryLanguage}:{' '}
              <strong>{state.language === 'id' ? t.langIndonesian : t.langEnglish}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t.summaryFinalStatus}: <strong>{t.statusCompleted}</strong>
            </span>
          </div>
        </header>

        {/* Optional Motion Display Banner */}
        {state.config.motionTextEnabled && state.config.motionText.trim().length > 0 && (
          <div className="glass-surface rounded-2xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
              {t.motionHeading}
            </div>
            <p className="text-sm sm:text-base font-medium leading-relaxed">
              {state.config.motionText.trim()}
            </p>
          </div>
        )}

        {/* SECTION 1: STATISTIK PERTANDINGAN */}
        <section aria-labelledby="summary-stats-heading" className="space-y-3">
          <h2
            id="summary-stats-heading"
            className="text-xs font-bold tracking-wider uppercase text-zinc-500 dark:text-zinc-400"
          >
            {t.summarySectionStats}
          </h2>
          <div
            className={`grid gap-3 ${
              showOvertime ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">{t.sessionCounter}</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1">
                {state.sessions.length}
              </div>
            </div>
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {t.summaryTotalSpeechTime}
              </div>
              <div className="font-mono-tabular text-2xl font-bold mt-1">
                {formatElapsedClockMs(totalActualMs)}
              </div>
            </div>
            <div className="glass-surface rounded-2xl p-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">{t.summaryTotalPois}</div>
              <div className="font-mono-tabular text-2xl font-bold mt-1">{totalPois}</div>
            </div>
            {showOvertime && (
              <div
                data-testid="summary-overtime-stat"
                className="glass-surface rounded-2xl p-4"
              >
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  {t.summaryTotalOvertime}
                </div>
                <div className="font-mono-tabular text-2xl font-bold mt-1">
                  {formatElapsedClockMs(totalOvertimeMs)}
                </div>
              </div>
            )}
          </div>

          {/* Speaker Usage Bar Chart */}
          {timedSessions.length > 0 && (
            <div className="glass-surface rounded-2xl p-4 sm:p-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {timedSessions.map((s) => {
                  const pct = Math.min(
                    100,
                    Math.round((s.actualElapsedMs / Math.max(1, s.initialDurationMs)) * 100)
                  );
                  return (
                    <div key={s.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold break-words min-w-0 pr-2">
                          {getTeamLabel(s.team, state.language)} · {getRoleLabel(s.role, state.language)}
                        </span>
                        <span className="font-mono-tabular text-zinc-600 dark:text-zinc-400 shrink-0">
                          {formatElapsedClockMs(s.actualElapsedMs)} / {formatClockMs(s.initialDurationMs)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            s.overtimeUsedMs > 0
                              ? 'bg-red-500'
                              : s.team === 'PRO'
                              ? 'bg-zinc-900 dark:bg-zinc-100'
                              : 'bg-zinc-500 dark:bg-zinc-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* SECTION 2: PERBANDINGAN TIM */}
        <section aria-labelledby="summary-compare-heading" className="space-y-3">
          <h2
            id="summary-compare-heading"
            className="text-xs font-bold tracking-wider uppercase text-zinc-500 dark:text-zinc-400"
          >
            {t.summarySectionTeamCompare}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                key: 'PRO',
                label: proDisplay,
                stats: teamComparison.pro,
                barClass: 'bg-zinc-900 dark:bg-zinc-100',
              },
              {
                key: 'KONTRA',
                label: kontraDisplay,
                stats: teamComparison.kontra,
                barClass: 'bg-zinc-600 dark:bg-zinc-400',
              },
            ].map((item) => (
              <div key={item.key} className="glass-surface rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display font-bold text-base sm:text-lg break-words min-w-0">
                    {item.label}
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-zinc-600 dark:text-zinc-300 shrink-0">
                    {item.stats.pois} POI
                  </span>
                </div>

                {/* Actual Speech Duration Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400">{t.summaryColActual}</span>
                    <span className="font-mono-tabular font-semibold">
                      {formatElapsedClockMs(item.stats.actualMs)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.barClass}`}
                      style={{
                        width: `${Math.round((item.stats.actualMs / teamComparison.maxActual) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Remaining Speech Time Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400">{t.summaryColRemaining}</span>
                    <span className="font-mono-tabular font-semibold">
                      {formatClockMs(item.stats.remainingMs)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500/80"
                      style={{
                        width: `${Math.round(
                          (item.stats.remainingMs / teamComparison.maxRemaining) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                {/* POI Comparison Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400">{t.summaryColPois}</span>
                    <span className="font-mono-tabular font-semibold">{item.stats.pois}</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500/80"
                      style={{
                        width: `${Math.round((item.stats.pois / teamComparison.maxPois) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {showOvertime && (
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-200 dark:border-white/10">
                    <span className="text-zinc-500 dark:text-zinc-400">{t.summaryColOvertime}</span>
                    <span className="font-mono-tabular font-semibold text-red-600 dark:text-red-400">
                      {formatElapsedClockMs(item.stats.overtimeMs)}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 3: DETAIL SETIAP SESI */}
        <section aria-labelledby="summary-details-heading" className="space-y-3">
          <h2
            id="summary-details-heading"
            className="text-xs font-bold tracking-wider uppercase text-zinc-500 dark:text-zinc-400"
          >
            {t.summarySectionDetails}
          </h2>
          <div className="glass-surface rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-zinc-200 dark:border-white/10 text-xs text-zinc-500 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">{t.summaryColSession}</th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap">{t.summaryColTeam}</th>
                    <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">
                      {t.summaryColInitial}
                    </th>
                    <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">
                      {t.summaryColActual}
                    </th>
                    <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">
                      {t.summaryColRemaining}
                    </th>
                    <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">
                      {t.summaryColPois}
                    </th>
                    {showOvertime && (
                      <th
                        data-testid="summary-overtime-col-header"
                        className="py-3 px-4 font-semibold text-right whitespace-nowrap"
                      >
                        {t.summaryColOvertime}
                      </th>
                    )}
                    <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">
                      {t.summaryColStatus}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-white/10 text-xs sm:text-sm">
                  {state.sessions.map((s) => {
                    const remMs = getSessionRemainingMsForReport(s);
                    const status = getSessionCompletionStatus(s);
                    const customTeam = s.team === 'PRO' ? teamNames.pro : teamNames.kontra;
                    return (
                      <tr key={s.id} className="hover:bg-zinc-100/60 dark:hover:bg-white/[0.03]">
                        <td className="py-2.5 px-4 font-semibold whitespace-nowrap">
                          {String(s.index + 1).padStart(2, '0')} · {getRoleLabel(s.role, state.language)}
                        </td>
                        <td className="py-2.5 px-4 font-bold whitespace-nowrap">
                          <span>{getTeamLabel(s.team, state.language)}</span>
                          {customTeam ? (
                            <span className="ml-1.5 font-normal text-xs text-zinc-500 dark:text-zinc-400">
                              ({customTeam})
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular text-right text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                          {s.role === 'INTRO' ? '∞' : formatClockMs(s.initialDurationMs)}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular text-right font-semibold whitespace-nowrap">
                          {formatElapsedClockMs(s.actualElapsedMs)}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular text-right whitespace-nowrap">
                          {s.role === 'INTRO' ? (
                            <span className="text-zinc-400">—</span>
                          ) : remMs <= 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-500/10 text-red-700 dark:text-red-300 text-[10px] font-bold">
                              {t.summaryExhausted}
                            </span>
                          ) : (
                            formatClockMs(remMs)
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-mono-tabular text-right whitespace-nowrap">
                          {s.poiCount}
                        </td>
                        {showOvertime && (
                          <td className="py-2.5 px-4 font-mono-tabular text-right whitespace-nowrap">
                            {formatElapsedClockMs(s.overtimeUsedMs)}
                          </td>
                        )}
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          {renderStatusBadge(status)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Footer Actions */}
        <footer className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="inline-flex items-center gap-2 min-h-[46px] px-4 sm:px-5 rounded-2xl border border-zinc-300 dark:border-white/15 text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
            >
              <History className="w-4 h-4" />
              {t.summaryViewHistory}
            </button>
            <button
              type="button"
              data-testid="btn-export-pdf"
              onClick={() => exportMatchPdf(state, events)}
              className="inline-flex items-center gap-2 min-h-[46px] px-4 sm:px-5 rounded-2xl border border-zinc-300 dark:border-white/15 text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              {t.summaryExportPdf}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="btn-rematch"
              onClick={onRematch}
              className="inline-flex items-center gap-2 min-h-[46px] px-4 sm:px-5 rounded-2xl border border-zinc-300 dark:border-white/15 text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {t.summaryRematch}
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2 min-h-[46px] px-4 sm:px-5 rounded-2xl border border-zinc-300 dark:border-white/15 text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-white/10 transition cursor-pointer"
            >
              <Home className="w-4 h-4" />
              {t.summaryHome}
            </button>
            <button
              type="button"
              onClick={onNewMatch}
              className="inline-flex items-center gap-2 min-h-[46px] px-5 sm:px-6 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-sm font-bold hover:opacity-90 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t.summaryNewMatch}
            </button>
          </div>
        </footer>
      </div>

      {/* History Pop-up */}
      {showHistoryModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-surface w-full max-w-xl max-h-[80vh] flex flex-col rounded-3xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-white/10">
              <h2 className="font-display text-lg font-bold">{t.activityHistory}</h2>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                aria-label={t.close}
                className="w-11 h-11 rounded-xl border border-zinc-200 dark:border-white/15 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-2">
              {events.length === 0 ? (
                <p className="text-sm text-zinc-500">{t.noHistoryYet}</p>
              ) : (
                [...events]
                  .sort((a, b) => a.timestampMs - b.timestampMs)
                  .map((evt) => (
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
                        {new Date(evt.timestampMs).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
