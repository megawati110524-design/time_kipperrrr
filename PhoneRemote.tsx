import React, { useEffect, useRef, useState } from 'react';
import { useRemoteDisplay } from '../sync/remoteDisplay';
import { getMatchKey, loadPreferences, savePreferences } from '../sync/matchSyncService';
import { applyLayoutViewport } from '../utils/layoutViewport';
import { MotionAnnouncePanel } from './MotionAnnouncePanel';
import type { RemoteControlView } from './RemoteControlView';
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
import { formatSessionLabel, getTeamLabel, getTranslations } from '../i18n/translations';

type Props = React.ComponentProps<typeof RemoteControlView>;

const Btn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className = '', ...rest }) => (
  <button
    type="button"
    {...rest}
    className={`min-h-[52px] min-w-0 rounded-2xl px-2 py-2 text-sm font-bold leading-tight active:scale-95 transition disabled:opacity-30 ${className}`}
  />
);

/** Dashboard operator: satu kolom di HP, dua kolom di layar lebar. */
export const PhoneRemote: React.FC<Props> = (p) => {
  const { state, nowMs } = p;
  const [notice, setNotice] = useState('');
  const snapshot = {
    status: state.timerState.status,
    index: state.currentSessionIndex,
    stage: state.matchStage,
    config: JSON.stringify(state.config),
    poi: state.poiState.active,
  };
  const previous = useRef(snapshot);

  useEffect(() => {
    const before = previous.current;
    previous.current = snapshot;
    if (state.lastCommandSource !== 'MONITOR') return;
    const en = state.language === 'en';
    const text =
      snapshot.index !== before.index || snapshot.stage !== before.stage
        ? en ? 'Monitor changed the session' : 'Monitor memindahkan sesi'
        : snapshot.poi !== before.poi
        ? en ? 'Monitor updated the POI' : 'Monitor mengubah interupsi'
        : snapshot.status !== before.status
        ? snapshot.status === 'RUNNING'
          ? en ? 'Monitor started the timer' : 'Monitor menjalankan timer'
          : snapshot.status === 'PAUSED'
          ? en ? 'Monitor paused the timer' : 'Monitor menjeda timer'
          : en ? 'Monitor updated the timer' : 'Monitor memperbarui timer'
        : snapshot.config !== before.config
        ? en ? 'Monitor changed settings' : 'Monitor mengubah pengaturan'
        : '';
    if (text) setNotice(text);
  }, [snapshot.status, snapshot.index, snapshot.stage, snapshot.config, snapshot.poi]);

  // Notifikasi hilang tepat 3 detik setelah muncul.
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const display = useRemoteDisplay(getMatchKey(state.sessionId, state.sessionToken));
  const [layout, setLayout] = useState(loadPreferences().layoutChoice ?? 'auto');
  const chooseLayout = (choice: 'auto' | 'mobile' | 'desktop') => {
    setLayout(choice);
    savePreferences({ layoutChoice: choice });
    applyLayoutViewport(choice);
  };
  const t = getTranslations(state.language);
  const id = state.language !== 'en';
  const session = state.sessions[state.currentSessionIndex];
  const lastTap = useRef(0);
  const confirmIf = (needed: boolean, action: () => void) => {
    if (Date.now() - lastTap.current < 600) return;
    const question =
      state.language === 'en'
        ? 'This changes the running session or timer. Continue?'
        : 'Ini mengubah sesi atau timer yang sedang dipakai. Lanjutkan?';
    if (needed && !window.confirm(question)) return;
    lastTap.current = Date.now();
    action();
  };
  const names = getEffectiveTeamNames(state);
  const teamName = session.team === 'PRO' ? names.pro : names.kontra;
  const overtime = state.timerState.phase === 'OVERTIME' && state.overtimeState.active;
  const running = state.timerState.status === 'RUNNING';
  const paused = state.timerState.status === 'PAUSED';
  const spinner = state.matchStage === 'SPINNER';
  const motion = state.matchStage === 'MOTION';
  const debate = state.matchStage === 'DEBATE';
  const poi = getPoiAvailability(state, nowMs);
  const quota = formatPoiQuotaBadge(state.config, session, state.language);
  const clock =
    session.role === 'INTRO'
      ? formatElapsedClockMs(getIntroElapsedMs(state, nowMs))
      : overtime
      ? formatClockMs(getOvertimeRemainingMs(state, nowMs))
      : formatClockMs(getMainRemainingMs(state, nowMs));
  const spinnerWaiting =
    spinner &&
    !(
      state.allocationState.status === 'REVEALED' &&
      nowMs >= state.allocationState.startedAtMs + state.allocationState.durationMs + 3000
    );
  const startDisabled =
    state.poiState.active ||
    state.matchStatus === 'COMPLETED' ||
    motion ||
    (spinner && state.allocationState.status !== 'IDLE');
  const first =
    spinner || (debate && state.currentSessionIndex === 0 && state.config.motionType !== 'impromptu');
  const card = 'rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900 p-3';
  const outline = 'border border-zinc-300 dark:border-white/15';
  const solid = 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950';

  return (
    <div className="h-dvh overflow-y-auto overflow-x-hidden bg-zinc-100 dark:bg-zinc-950 text-zinc-950 dark:text-white">
      {notice && (
        <div role="status" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+6px)] z-40 flex justify-center px-4">
          <span className="rounded-full bg-black text-white text-xs font-bold px-4 py-2 shadow-lg">{notice}</span>
        </div>
      )}
      <div className="mx-auto w-full max-w-md md:max-w-5xl grid grid-cols-1 md:grid-cols-2 items-start gap-3 p-3 pb-10">
        <header className="md:col-span-2 flex items-center justify-between gap-2 rounded-2xl bg-indigo-600 text-white p-3">
          <div className="min-w-0">
            <h1 className="text-base font-extrabold">REMOTE CONTROL · v6</h1>
            <p className="text-xs opacity-60">
              {state.sessionId}
              {state.sessionToken}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
              p.isSyncedToCloud && p.isOnline ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-zinc-950'
            }`}
          >
            {p.isSyncedToCloud && p.isOnline ? t.syncActive : t.syncLocalOnly}
          </span>
        </header>

        {motion && p.onSendMotionText && (
          <MotionAnnouncePanel
            language={state.language}
            matchKey={getMatchKey(state.sessionId, state.sessionToken)}
            currentMotionText={state.config.motionText}
            motionTextEnabled={state.config.motionTextEnabled}
            onSendMotionText={p.onSendMotionText}
            onSetMotionMode={p.onSetMotionMode ?? (() => undefined)}
          />
        )}

        <Btn className={`md:col-span-2 !min-h-[44px] ${display.hidden ? solid : outline}`} disabled={!p.isOnline} onClick={display.toggle}>
          {display.hidden
            ? id ? 'Tampilkan tombol Monitor' : 'Show Monitor buttons'
            : id ? 'Sembunyikan tombol Monitor' : 'Hide Monitor buttons'}
        </Btn>

        <section className={`${card} text-center`}>
          <p className="text-xs font-bold opacity-70 break-words">
            {debate
              ? `${t.sessionCounter} ${state.currentSessionIndex + 1}/${state.sessions.length}`
              : spinner
              ? t.spinnerStageTitle
              : motion
              ? t.motionStageTitle
              : t.caseBuildingTitle}
          </p>
          {debate && (
            <p className="text-sm font-bold break-words">
              {getTeamLabel(session.team, state.language)}
              {teamName ? ` · ${teamName}` : ''} · {formatSessionLabel(session, state.language)}
            </p>
          )}
          <div className={`font-mono-tabular font-extrabold leading-none my-2 text-6xl whitespace-nowrap ${overtime ? 'text-red-500' : ''}`}>
            {clock}
          </div>
          <p className="text-xs font-bold opacity-70">
            {overtime ? t.statusOvertime : running ? t.statusSpeaking : paused ? t.statusPaused : t.statusIdle}
          </p>
        </section>

        <section className="grid grid-cols-2 gap-2">
          {overtime ? (
            <>
              <Btn className={`${solid} col-span-2`} onClick={state.overtimeState.paused ? p.onResumeOvertime : p.onPauseOvertime}>
                {state.overtimeState.paused ? t.resumeTimer : t.pauseTimer}
              </Btn>
              <Btn className={`${outline} col-span-2`} onClick={p.onStopOvertime}>
                {id ? 'Akhiri waktu tambahan' : 'End overtime'}
              </Btn>
            </>
          ) : (
            <Btn
              className={`${solid} col-span-2 !min-h-[64px] !text-lg`}
              disabled={running ? motion : startDisabled}
              onClick={running ? p.onPause : paused && !spinner ? p.onResume : p.onStart}
            >
              {running ? t.pauseTimer : paused ? t.resumeTimer : t.startTimer}
            </Btn>
          )}
          <Btn className={outline} disabled={first} onClick={() => confirmIf(running, p.onPrevSession)}>
            {t.previousSession}
          </Btn>
          <Btn className={outline} disabled={spinnerWaiting} onClick={() => confirmIf(running, p.onNextSession)}>
            {t.nextSession}
          </Btn>
          <Btn className={`${outline} col-span-2`} disabled={spinner} onClick={() => confirmIf(true, p.onReset)}>
            {t.resetTimer}
          </Btn>
        </section>

        {debate && (
          <section className={`${card} grid grid-cols-2 gap-2`}>
            <p className="col-span-2 text-xs font-bold">
              {id ? 'Interupsi' : 'Point of information'}
              {quota ? ` · ${quota}` : ''}
              {poi === 'ACTIVE' ? ` · ${formatClockMs(getPoiRemainingMs(state, nowMs))}` : ''}
            </p>
            {poi === 'PENDING_CONFIRMATION' ? (
              <>
                <Btn className="bg-emerald-600 text-white" onClick={p.onAcceptPoi}>{t.acceptPoi}</Btn>
                <Btn className="bg-red-600 text-white" onClick={p.onRejectPoi}>{t.declinePoi}</Btn>
              </>
            ) : (
              <>
                <Btn className="bg-emerald-600 text-white" disabled={poi !== 'OPEN'} onClick={p.onStartPoi}>{t.startPoi}</Btn>
                <Btn className="bg-red-600 text-white" disabled={poi !== 'ACTIVE'} onClick={p.onEndPoi}>{t.endPoi}</Btn>
              </>
            )}
            <Btn className={`${outline} col-span-2`} disabled={poi !== 'BEFORE_OPEN'} onClick={p.onPoiUnavailable}>
              {t.poiUnavailableBtn}
            </Btn>
          </section>
        )}

        <section className={`${card} grid grid-cols-2 gap-2`}>
          <Btn className={outline} onClick={() => p.onOpenModal('time')}>{id ? 'Atur waktu' : 'Time'}</Btn>
          <Btn className={outline} onClick={() => p.onOpenModal('navigation')}>{id ? 'Pilih sesi' : 'Sessions'}</Btn>
          <Btn className={outline} onClick={() => p.onOpenModal('settings')}>{id ? 'Pengaturan' : 'Settings'}</Btn>
          <Btn className={outline} onClick={() => p.onOpenModal('history')}>{id ? 'Riwayat' : 'History'}</Btn>
          <Btn className={`${outline} col-span-2`} onClick={() => p.onOpenModal('more')}>{t.menuMore}</Btn>
        </section>

        <section className={card}>
          <p className="text-xs font-bold mb-2">{id ? 'Urutan sesi' : 'Session order'}</p>
          <ol className="space-y-1 text-xs">
            {state.sessions.map((s, i) => (
              <li
                key={i}
                className={`rounded-lg px-2 py-1.5 break-words ${
                  i === state.currentSessionIndex ? 'bg-indigo-600 text-white font-bold' : 'opacity-70'
                }`}
              >
                {i + 1}. {getTeamLabel(s.team, state.language)} · {formatSessionLabel(s, state.language)}
              </li>
            ))}
          </ol>
        </section>

        <section className={`${card} text-xs space-y-1 break-words`}>
          <p className="font-bold">{id ? 'Pertandingan' : 'Match'}</p>
          <p className="opacity-70">
            {state.config.motionType === 'impromptu' ? 'Impromptu Motion' : 'Prepared Motion'} ·{' '}
            {id ? 'Bahasa Indonesia' : 'English'} · {state.matchStatus}
          </p>
          {state.config.motionText && <p>{state.config.motionText}</p>}
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1">
            {(
              [
                [id ? 'ID pertandingan' : 'Match ID', `${state.sessionId}${state.sessionToken}`],
                ['PRO', names.pro || '-'],
                ['KONTRA', names.kontra || '-'],
                [id ? 'Pembicara 1' : 'Speaker 1', formatClockMs(state.config.speaker1Ms)],
                [id ? 'Pembicara 2' : 'Speaker 2', formatClockMs(state.config.speaker2Ms)],
                [id ? 'Pembicara 3' : 'Speaker 3', formatClockMs(state.config.speaker3Ms)],
                [id ? 'Penutup' : 'Closing', formatClockMs(state.config.closingMs)],
                [id ? 'Durasi interupsi' : 'POI duration', state.config.poiEnabled ? formatClockMs(state.config.poiDurationMs) : '-'],
                [id ? 'Interupsi dipakai' : 'POIs used', String(state.sessions.reduce((n, s) => n + s.poiCount, 0))],
                [id ? 'Sesi selesai' : 'Completed', `${state.sessions.filter((s) => s.completed).length}/${state.sessions.length}`],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="opacity-60">{label}</dt>
                <dd className="font-bold break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={`${card} grid gap-2`}>
          <p className="text-xs font-bold">{id ? 'Tampilan Remote ini' : 'This Remote layout'}</p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['auto', 'Auto'],
                ['mobile', 'Mobile Style'],
                ['desktop', 'Desktop Style'],
              ] as const
            ).map(([value, label]) => (
              <Btn key={value} className={layout === value ? solid : outline} onClick={() => chooseLayout(value)}>
                {label}
              </Btn>
            ))}
          </div>
          <Btn className={outline} onClick={() => p.onToggleTheme()}>
            {p.theme === 'dark' ? t.themeLight : t.themeDark}
          </Btn>
        </section>
      </div>
    </div>
  );
};
