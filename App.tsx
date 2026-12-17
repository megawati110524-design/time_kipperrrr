import { useMonitorControls } from './sync/remoteDisplay';
import { PhoneRemote } from './components/PhoneRemote';
import { applyLayoutViewport, isPhoneScreen } from './utils/layoutViewport';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { startAnnouncementReceiver, useAnnounceStatus } from './sync/announceAudio';
import { CommandStatusToast } from './components/CommandStatusToast';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardModals, type DashboardModalKind } from './components/DashboardModals';
import { DeviceSelectionScreen } from './components/DeviceSelectionScreen';
import { LanguageSelectionScreen } from './components/LanguageSelectionScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { MatchSummaryScreen } from './components/MatchSummaryScreen';
import { MobileDisplaySetupScreen } from './components/MobileDisplaySetupScreen';
import { MonitorDashboard } from './components/MonitorDashboard';
import { RemoteControlView } from './components/RemoteControlView';
import { SetupTimerScreen } from './components/SetupTimerScreen';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  normalizeMobileMode,
  readBrowserDeviceProfile,
  resolveMobileConstraints,
  tryLockMobileOrientation,
} from './engine/displaySystem';
import {
  ALLOCATION_STOP_HOLD_MS,
  applyCommand,
  createInitialMatchState,
  DEFAULT_BELL_CONFIG,
  DEFAULT_MATCH_CONFIG,
  DEFAULT_VOICE_CONFIG,
  formatClockMs,
  generateRandomId, generateShortCode,
  getMainRemainingMs,
  getOvertimeRemainingMs,
  getPoiRemainingMs,
  isPoiWindowValid,
  normalizeMatchState,
  type DebateCommand,
} from './engine/matchEngine';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { getTranslations } from './i18n/translations';
import { triggerThemeRadialTransition } from './utils/themeTransition';
import {
  dispatchSyncedCommand,
  reconcileAfterReconnect,
  requestSoundTest,
  subscribeSoundTests,
  subscribeToDeviceAcks,
  writeDeviceAck,
  fetchMatchSession,
  getMatchKey,
  loadLocalEvents,
  loadLocalMatchState,
  loadPreferences,
  markRemoteConnected,
  publishInitialMatchSession,
  revokeRemoteSession,
  saveLocalEvents,
  saveLocalMatchState,
  savePreferences,
  subscribeToMatch,
  subscribeToMatchEvents,
} from './sync/matchSyncService';
import type {
  AppScreen,
  CommandSource,
  DebateLanguage,
  DebateMatchState,
  DeviceCategory,
  MatchConfig,
  MatchEvent,
  MobileLayoutMode,
  MobileLayoutStyle,
  MobileOrientation,
  MonitorDisplayMode,
  ThemeMode,
  CommandRecord,
  DeviceAck,
} from './types/debate';

interface PendingConfirmState {
  title: string;
  description?: string;
  danger?: boolean;
  onConfirm: () => void;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(err: Error) {
    return { hasError: true, message: err.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-zinc-950 text-zinc-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl border border-white/15 bg-zinc-900 p-6 text-center space-y-4">
            <h1 className="font-display text-xl font-bold">THE DEBATE TIMEKEEPER</h1>
            <p className="text-sm text-zinc-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-6 rounded-xl bg-white text-zinc-950 text-sm font-bold cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DebateTimekeeperApp() {
  const initialPrefs = useMemo(() => loadPreferences(), []);
  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  // Link pendek: ?r=sesi.token (link lama tetap didukung).
  const code = urlParams.get('r') ?? '';
  const [shortSession, shortToken] =
    code.length === 7 ? [code.slice(0, 4), code.slice(4)] : code.split('.');
  const remoteSessionParam = shortSession || urlParams.get('session');
  const remoteTokenParam = shortToken || urlParams.get('token');
  const isRemoteEntry = (urlParams.has('r') || urlParams.get('remote') === '1') && !!remoteSessionParam && !!remoteTokenParam;
  const isAutostart = urlParams.get('autostart') === '1';

  const [browserProfile, setBrowserProfile] = useState(() => readBrowserDeviceProfile());
  const detectedDevice = browserProfile.detectedDevice;

  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme ?? 'dark');
  const [language, setLanguage] = useState<DebateLanguage>(initialPrefs.language ?? 'id');
  const [deviceCategory, setDeviceCategory] = useState<DeviceCategory>(
    isRemoteEntry ? 'mobile' : initialPrefs.deviceCategory ?? detectedDevice
  );
  const [mobileMode, setMobileMode] = useState<MobileLayoutMode>(() =>
    normalizeMobileMode(initialPrefs.mobileMode)
  );
  const [mobileOrientation, setMobileOrientation] = useState<MobileOrientation>(() => {
    const mode = normalizeMobileMode(initialPrefs.mobileMode);
    if (mode === 'split') return 'portrait';
    return initialPrefs.mobileOrientation ?? browserProfile.viewportOrientation;
  });
  const [mobileLayoutStyle, setMobileLayoutStyle] = useState<MobileLayoutStyle>(
    () => initialPrefs.mobileLayoutStyle ?? browserProfile.recommendedLayoutStyle
  );
  const [layoutChoice, setLayoutChoice] = useState(initialPrefs.layoutChoice ?? 'auto');
  const [monitorDisplayMode, setMonitorDisplayMode] = useState<MonitorDisplayMode>(
    initialPrefs.monitorDisplayMode ?? 'normal'
  );

  const [screen, setScreen] = useState<AppScreen>(() => {
    if (isRemoteEntry) return 'remote';
    if (isAutostart) return 'monitor';
    return initialPrefs.hasCompletedFirstLoad ? 'welcome' : 'loading';
  });

  // Tracks whether Mobile Display Setup was opened mid-match from Remote/Mobile operational view
  const [mobileSetupReturnToMatch, setMobileSetupReturnToMatch] = useState<boolean>(false);

  const [remoteEnabled, setRemoteEnabled] = useState<boolean>(isRemoteEntry);
  const [isSyncedToCloud, setIsSyncedToCloud] = useState<boolean>(false);
  const [activeModal, setActiveModal] = useState<DashboardModalKind>(null);
  const [confirmState, setConfirmState] = useState<PendingConfirmState | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [motionChoiceDismissed, setMotionChoiceDismissed] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const isOnline = useOnlineStatus();

  const resolvedMobile = useMemo(
    () =>
      resolveMobileConstraints({
        mobileMode,
        requestedOrientation: mobileOrientation,
        layoutStyle: mobileLayoutStyle,
        isChromeDesktopSite: browserProfile.isChromeDesktopSite,
      }),
    [mobileMode, mobileOrientation, mobileLayoutStyle, browserProfile.isChromeDesktopSite]
  );

  const [matchState, setMatchState] = useState<DebateMatchState>(() => {
    if (isRemoteEntry && remoteSessionParam && remoteTokenParam) {
      const local = loadLocalMatchState();
      if (
        local &&
        local.sessionId === remoteSessionParam &&
        local.sessionToken === remoteTokenParam
      ) {
        return normalizeMatchState(local);
      }
      return createInitialMatchState({
        language: initialPrefs.language ?? 'id',
        sessionId: remoteSessionParam,
        sessionToken: remoteTokenParam,
      });
    }
    const local = loadLocalMatchState();
    if (local &&
      !local.revoked &&
      local.matchStatus !== 'COMPLETED' &&
      local.matchStatus !== 'CANCELLED') {
      const restored = normalizeMatchState(local);
      // Pertandingan lama berkode panjang diberi kode 7 karakter.
      return /^\d{4}$/.test(restored.sessionId) && /^\d{3}$/.test(restored.sessionToken)
        ? restored
        : { ...restored, sessionId: generateShortCode(4), sessionToken: generateShortCode(3) };
    }
    return createInitialMatchState({
      language: initialPrefs.language ?? 'id',
      config: DEFAULT_MATCH_CONFIG,
      bellConfig: DEFAULT_BELL_CONFIG,
      voiceConfig: DEFAULT_VOICE_CONFIG,
    });
  });

  const [events, setEvents] = useState<MatchEvent[]>(() => loadLocalEvents());
  const stateRef = useRef(matchState);
  stateRef.current = matchState;

  // Paired remote (`?remote=1`) defers audio & tick expirations to Monitor,
  // whereas standalone mobile owns its own bells, announcements, expirations, and match summary.
  const isPairedRemote = isRemoteEntry;
  const roleSource: CommandSource = isPairedRemote ? 'REMOTE' : 'MONITOR';

  // Keep Tailwind .dark class synced with state
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    savePreferences({ theme });
  }, [theme]);

  useEffect(() => {
    if (matchState.matchStage !== 'MOTION') {
      setMotionChoiceDismissed(false);
    }
  }, [matchState.matchStage]);

  const handleToggleTheme = useCallback((e?: React.MouseEvent) => {
    triggerThemeRadialTransition(e, () => {
      setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    });
  }, []);

  // Listen to browser fullscreenchange
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Track responsive physical rotation & Chrome Desktop Site viewport changes
  const lastLandscapeRef = useRef<boolean>(
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );
  useEffect(() => {
    const onResize = () => {
      const nextProfile = readBrowserDeviceProfile();
      setBrowserProfile(nextProfile);

      const nowLandscape = window.innerWidth > window.innerHeight;
      if (nowLandscape !== lastLandscapeRef.current) {
        lastLandscapeRef.current = nowLandscape;
        if (mobileMode !== 'split') {
          const nextOrient: MobileOrientation = nowLandscape ? 'landscape' : 'portrait';
          setMobileOrientation(nextOrient);
          savePreferences({ mobileOrientation: nextOrient });
        }
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [mobileMode]);

  const handleSelectMobileMode = useCallback((mode: MobileLayoutMode) => {
    const normalized = normalizeMobileMode(mode);
    setMobileMode(normalized);
    if (normalized === 'split') {
      setMobileOrientation('portrait');
      savePreferences({ mobileMode: normalized, mobileOrientation: 'portrait' });
      void tryLockMobileOrientation('portrait');
    } else {
      savePreferences({ mobileMode: normalized });
    }
  }, []);

  const handleSelectMobileOrientation = useCallback(
    (orientation: MobileOrientation) => {
      if (mobileMode === 'split') {
        setMobileOrientation('portrait');
        savePreferences({ mobileOrientation: 'portrait' });
        return;
      }
      setMobileOrientation(orientation);
      savePreferences({ mobileOrientation: orientation });
      void tryLockMobileOrientation(orientation);
    },
    [mobileMode]
  );

  const handleSelectMobileLayoutStyle = useCallback((style: MobileLayoutStyle) => {
    setMobileLayoutStyle(style);
    savePreferences({ mobileLayoutStyle: style });
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in embedded frames without user gesture
    }
  }, []);

  // Warm the POI buzzer file so it is cached and ready (no per-event download).
  useEffect(() => {
    soundEngine.preloadPoiBuzzer();
  }, []);

  const unlockAudio = useCallback(async () => {
    const ok = await soundEngine.unlock();
    setAudioUnlocked(ok);
  }, []);

  // BroadcastChannel for zero-latency local multi-tab sync
  const broadcastRef = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('debate_timekeeper_sync_v1');
    broadcastRef.current = ch;
    ch.onmessage = (ev: MessageEvent<{ state: DebateMatchState; events?: MatchEvent[] }>) => {
      const incoming = ev.data?.state ? normalizeMatchState(ev.data.state) : null;
      if (!incoming) return;
      if (
        incoming.sessionId === stateRef.current.sessionId &&
        incoming.sessionToken === stateRef.current.sessionToken &&
        incoming.revision > stateRef.current.revision
      ) {
        setMatchState(incoming);
        saveLocalMatchState(incoming);
        if (ev.data.events && ev.data.events.length > 0) {
          setEvents((prev) => {
            const ids = new Set(prev.map((p) => p.eventId));
            const merged = [...ev.data.events!.filter((e) => !ids.has(e.eventId)), ...prev].slice(0, 120);
            saveLocalEvents(merged);
            return merged;
          });
        }
      }
    };
    return () => {
      ch.close();
      broadcastRef.current = null;
    };
  }, []);

  // Firestore Realtime Subscription when remoteEnabled or Remote view active
  useEffect(() => {
    if (!remoteEnabled && !isRemoteEntry) return;
    const sid = matchState.sessionId;
    const stok = matchState.sessionToken;

    if (isRemoteEntry) {
      void fetchMatchSession(sid, stok).then((remoteDoc) => {
        if (remoteDoc && !remoteDoc.revoked) {
          const normalized = normalizeMatchState(remoteDoc);
          setMatchState(normalized);
          saveLocalMatchState(normalized);
          setIsSyncedToCloud(true);
        }
      });
      void markRemoteConnected(sid, stok);
    }

    const unsubMatch = subscribeToMatch(
      sid,
      stok,
      (incomingRaw) => {
        const incoming = normalizeMatchState(incomingRaw);
        setIsSyncedToCloud(true);
        setMatchState((prev) => {
          if (incoming.revision <= prev.revision && prev.sessionId === incoming.sessionId) {
            return prev;
          }
          saveLocalMatchState(incoming);
          return incoming;
        });
      },
      () => {
        setIsSyncedToCloud(false);
      }
    );

    const unsubEvents = subscribeToMatchEvents(sid, stok, (remoteEvents) => {
      if (remoteEvents.length > 0) {
        setEvents(remoteEvents);
        saveLocalEvents(remoteEvents);
      }
    });

    return () => {
      unsubMatch();
      unsubEvents();
    };
  }, [remoteEnabled, isRemoteEntry, matchState.sessionId, matchState.sessionToken]);

  // ---------------------------------------------------------------------
  // Pelacakan status perintah: TERKIRIM -> DITERIMA -> BERHASIL | GAGAL
  //  - TERKIRIM : perintah dikirim, belum ada konfirmasi server.
  //  - DITERIMA : server (RTDB) sudah menerima & menerapkan perintah pada state otoritatif.
  //  - BERHASIL : perangkat tujuan menulis ACK dengan revisi >= revisi hasil perintah.
  //  - GAGAL    : offline, timeout, ditolak oleh aturan state, atau tidak ada ACK.
  // ---------------------------------------------------------------------
  const ACK_TIMEOUT_MS = 8000;
  const [commandLog, setCommandLog] = useState<CommandRecord[]>([]);
  const [peerAck, setPeerAck] = useState<DeviceAck | undefined>(undefined);
  const lastTapRef = useRef<{ key: string; at: number } | null>(null);
  const isNetworked = remoteEnabled || isRemoteEntry;
  const selfRole = isPairedRemote ? 'REMOTE' : 'MONITOR';
  const peerRole = isPairedRemote ? 'MONITOR' : 'REMOTE';

  const patchCommand = useCallback((commandId: string, patch: Partial<CommandRecord>) => {
    setCommandLog((prev) =>
      prev.map((r) => (r.commandId === commandId ? { ...r, ...patch, updatedAtMs: Date.now() } : r))
    );
  }, []);

  const pushCommandRecord = useCallback((rec: CommandRecord) => {
    setCommandLog((prev) => [rec, ...prev].slice(0, 12));
  }, []);

  type DistributiveCommandInput<T = DebateCommand> = T extends DebateCommand
    ? Omit<T, 'commandId' | 'source'> & { source?: CommandSource }
    : never;

  const DEBOUNCE_EXEMPT = new Set([
    'ADJUST_TIME',
    'SET_REMAINING_TIME',
    'SET_OVERTIME_REMAINING',
    'UPDATE_CONFIG',
    'UPDATE_BELL_CONFIG',
    'UPDATE_VOICE_CONFIG',
    'SET_LANGUAGE',
  ]);

  const dispatch = useCallback(
    async (command: DistributiveCommandInput) => {
      const source = command.source ?? roleSource;
      const tracked = isNetworked && source !== 'SYSTEM';

      // Cegah double tap: perintah identik dalam 350 ms dari perangkat yang sama diabaikan.
      if (source !== 'SYSTEM' && !DEBOUNCE_EXEMPT.has(command.type)) {
        const key = JSON.stringify(command);
        const last = lastTapRef.current;
        const tapNow = Date.now();
        if (last && last.key === key && tapNow - last.at < 350) return;
        lastTapRef.current = { key, at: tapNow };
      }

      const fullCommand = {
        ...command,
        commandId: `cmd_${Date.now()}_${generateRandomId(8)}`,
        source,
      } as DebateCommand;

      const now = Date.now();
      const current = stateRef.current;
      const matchKey = getMatchKey(current.sessionId, current.sessionToken);

      const record: CommandRecord = {
        commandId: fullCommand.commandId,
        type: fullCommand.type,
        source,
        status: 'TERKIRIM',
        createdAtMs: now,
        updatedAtMs: now,
      };

      // ---- Remote terpasang: TIDAK menerapkan perubahan lokal sebelum server menerima. ----
      if (isPairedRemote && source !== 'SYSTEM') {
        pushCommandRecord(record);
        if (!isOnline) {
          patchCommand(record.commandId, { status: 'GAGAL', reason: 'OFFLINE' });
          return;
        }
        const res = await dispatchSyncedCommand(matchKey, fullCommand, now);
        if (res.kind === 'error') {
          patchCommand(record.commandId, { status: 'GAGAL', reason: res.reason });
          return;
        }
        if (res.kind === 'noop') {
          if (res.nextState) {
            setMatchState((prev) =>
              res.nextState!.revision > prev.revision ? res.nextState! : prev
            );
          }
          patchCommand(record.commandId, { status: 'GAGAL', reason: 'REJECTED' });
          return;
        }
        setMatchState((prev) => (res.nextState.revision > prev.revision ? res.nextState : prev));
        saveLocalMatchState(res.nextState);
        if (res.events.length > 0) {
          setEvents((prev) => {
            const merged = [...res.events, ...prev].slice(0, 120);
            saveLocalEvents(merged);
            return merged;
          });
        }
        patchCommand(record.commandId, {
          status: 'DITERIMA',
          resultRevision: res.nextState.revision,
        });
        return;
      }

      // ---- Monitor / standalone: state lokal adalah sumber waktu (offline-first). ----
      const { nextState, events: newEvents } = applyCommand(current, fullCommand, now);
      if (nextState.revision === current.revision) {
        if (tracked) {
          pushCommandRecord(record);
          patchCommand(record.commandId, { status: 'GAGAL', reason: 'REJECTED' });
        }
        return;
      }

      setMatchState(nextState);
      saveLocalMatchState(nextState);

      if (newEvents.length > 0) {
        setEvents((prev) => {
          const merged = [...newEvents, ...prev].slice(0, 120);
          saveLocalEvents(merged);
          return merged;
        });
      }

      broadcastRef.current?.postMessage({ state: nextState, events: newEvents });

      if (!isNetworked) return;
      if (tracked) pushCommandRecord(record);

      if (!isOnline) {
        // Diterapkan lokal (timer tetap benar), tetapi belum sampai ke Remote.
        if (tracked) patchCommand(record.commandId, { status: 'GAGAL', reason: 'OFFLINE' });
        return;
      }
      const synced = await dispatchSyncedCommand(matchKey, fullCommand, now);
      if (synced.kind === 'applied') {
        if (synced.nextState.revision > nextState.revision) {
          setMatchState(synced.nextState);
          saveLocalMatchState(synced.nextState);
        }
        if (tracked) {
          patchCommand(record.commandId, {
            status: 'DITERIMA',
            resultRevision: synced.nextState.revision,
          });
        }
      } else if (synced.kind === 'error') {
        if (tracked) patchCommand(record.commandId, { status: 'GAGAL', reason: synced.reason });
      } else if (tracked) {
        // Server sudah memiliki state yang sama / lebih baru: perintah ini tidak menambah perubahan.
        patchCommand(record.commandId, { status: 'GAGAL', reason: 'REJECTED' });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roleSource, isNetworked, isPairedRemote, isOnline, patchCommand, pushCommandRecord]
  );

  // Tulis ACK untuk setiap revisi yang sudah diterapkan & dirender di perangkat ini.
  const lastAckedRevisionRef = useRef(-1);
  useEffect(() => {
    if (!isNetworked || !isOnline) return;
    if (screen !== 'monitor' && screen !== 'remote' && screen !== 'summary') return;
    if (matchState.revoked) return;
    if (lastAckedRevisionRef.current === matchState.revision) return;
    lastAckedRevisionRef.current = matchState.revision;
    void writeDeviceAck(
      getMatchKey(matchState.sessionId, matchState.sessionToken),
      selfRole,
      matchState.revision,
      matchState.recentCommandIds
    );
  }, [
    isNetworked,
    isOnline,
    screen,
    selfRole,
    matchState.revision,
    matchState.revoked,
    matchState.sessionId,
    matchState.sessionToken,
  ]);

  // Setelah kembali online, tulis ulang ACK terakhir (ACK hanya ditulis saat revisi berubah).
  useEffect(() => {
    if (isOnline) lastAckedRevisionRef.current = -1;
  }, [isOnline]);

  // Pantau ACK dari perangkat lawan.
  useEffect(() => {
    if (!isNetworked) return;
    setPeerAck(undefined);
    return subscribeToDeviceAcks(
      getMatchKey(matchState.sessionId, matchState.sessionToken),
      (acks) => setPeerAck(acks[peerRole])
    );
  }, [isNetworked, peerRole, matchState.sessionId, matchState.sessionToken]);

  // DITERIMA -> BERHASIL ketika ACK lawan >= revisi hasil perintah.
  useEffect(() => {
    if (!peerAck) return;
    setCommandLog((prev) => {
      let changed = false;
      const next = prev.map((r) => {
        // BERHASIL hanya bila perangkat tujuan melaporkan perintah ini ada di state yang SUDAH ia terapkan.
        // Membandingkan nomor revisi saja tidak cukup: state yang bercabang (offline) bisa punya revisi
        // lebih tinggi tanpa memuat perintah tersebut.
        const confirmed =
          peerAck.recent !== undefined
            ? peerAck.recent.includes(r.commandId)
            : r.resultRevision !== undefined && peerAck.revision >= r.resultRevision;
        if (r.status === 'DITERIMA' && confirmed) {
          changed = true;
          return { ...r, status: 'BERHASIL' as const, updatedAtMs: Date.now() };
        }
        return r;
      });
      return changed ? next : prev;
    });
  }, [peerAck]);

  // Tanpa ACK dalam batas waktu -> GAGAL (kecuali Remote memang belum pernah terhubung).
  useEffect(() => {
    if (!isNetworked) return;
    const id = window.setInterval(() => {
      const t0 = Date.now();
      const neverConnected = !isPairedRemote && stateRef.current.remoteConnectedAtMs === 0;
      setCommandLog((prev) => {
        let changed = false;
        const next = prev.map((r) => {
          if (r.status === 'DITERIMA' && t0 - r.updatedAtMs > ACK_TIMEOUT_MS) {
            changed = true;
            return neverConnected
              ? { ...r, status: 'BERHASIL' as const, reason: 'NO_PEER', updatedAtMs: t0 }
              : { ...r, status: 'GAGAL' as const, reason: 'NO_ACK', updatedAtMs: t0 };
          }
          if (r.status === 'TERKIRIM' && t0 - r.updatedAtMs > 15_000) {
            changed = true;
            return { ...r, status: 'GAGAL' as const, reason: 'TIMEOUT', updatedAtMs: t0 };
          }
          return r;
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isNetworked, isPairedRemote]);

  // Reconnect: rekonsiliasi state Monitor dengan server (perintah Remote tidak boleh tertimpa).
  useEffect(() => {
    if (isPairedRemote || !remoteEnabled || !isOnline) return;
    if (screen !== 'monitor') return;
    let cancelled = false;
    const id = window.setTimeout(() => {
      void reconcileAfterReconnect(stateRef.current).then((res) => {
        if (cancelled || res.action !== 'adopted' || !res.state) return;
        const adopted = res.state;
        setMatchState((prev) => (adopted.revision >= prev.revision || res.droppedCommandIds.length > 0 ? adopted : prev));
        saveLocalMatchState(adopted);
        if (res.droppedCommandIds.length > 0) {
          const dropped = new Set(res.droppedCommandIds);
          setCommandLog((prev) =>
            prev.map((r) =>
              dropped.has(r.commandId)
                ? { ...r, status: 'GAGAL' as const, reason: 'CONFLICT', updatedAtMs: Date.now() }
                : r
            )
          );
        }
      });
    }, 800);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [isPairedRemote, remoteEnabled, isOnline, screen]);

  // Local audio execution (runs on Monitor & Standalone Mobile; skipped on paired QR remote)
  const mountedAtMs = useRef(Date.now());
  useEffect(() => {
    if (isPairedRemote) return;
    const cue = matchState.pendingAudioCue;
    if (!cue) return;
    if (Date.now() - cue.issuedAtMs > 12_000 || cue.issuedAtMs < mountedAtMs.current - 3_000) {
      soundEngine.markCueProcessed(cue.cueId);
      return;
    }
    soundEngine.enqueueCue({
      cueId: cue.cueId,
      kind: cue.kind,
      language: matchState.language,
      bellConfig: matchState.bellConfig,
      voiceConfig: matchState.voiceConfig,
      onComplete:
        cue.kind === 'POI_UNAVAILABLE'
          ? () => {
              void dispatch({ type: 'POI_UNAVAILABLE_COMPLETE', source: 'SYSTEM' });
            }
          : undefined,
    });
  }, [
    isPairedRemote,
    matchState.pendingAudioCue,
    matchState.language,
    matchState.bellConfig,
    matchState.voiceConfig,
    dispatch,
  ]);

  // Timestamp ticker + automatic expirations
  useEffect(() => {
    if (screen !== 'monitor' && screen !== 'remote') return;

    const checkTick = () => {
      const tNow = Date.now();
      setNowMs(tNow);

      const st = stateRef.current;
      if (st.revoked || st.matchStatus === 'COMPLETED' || st.matchStatus === 'CANCELLED') return;

      if (!isPairedRemote) {
        if (st.matchStage === 'SPINNER') {
          const alloc = st.allocationState;
          const shouldStop = alloc.status === 'SPINNING' && tNow >= alloc.startedAtMs + alloc.durationMs;
          const shouldReveal =
            alloc.status === 'STOPPED' &&
            tNow >= alloc.startedAtMs + alloc.durationMs + ALLOCATION_STOP_HOLD_MS;
          if (shouldStop || shouldReveal) {
            void dispatch({ type: 'SYNC_STAGE_AND_ALERTS', source: 'SYSTEM' });
          }
          return;
        }

        if (st.matchStage === 'MOTION') {
          if (st.timerState.status === 'RUNNING' && getMainRemainingMs(st, tNow) <= 0) {
            void dispatch({ type: 'SYNC_STAGE_AND_ALERTS', source: 'SYSTEM' });
          }
          return;
        }

        if (st.matchStage === 'CASE_BUILDING') {
          if (st.timerState.status !== 'RUNNING') return;
          const dur = st.timerState.initialDurationMs;
          const rem = getMainRemainingMs(st, tNow);
          const fired = st.firedAlertIds;
          const needsCbSync =
            rem <= 0 ||
            (dur > 10 * 60_000 &&
              ((rem <= 5 * 60_000 && !fired.includes('cb_5m')) ||
                (rem <= 10 * 60_000 && !fired.includes('cb_10m')))) ||
            (dur > 5 * 60_000 &&
              dur < 10 * 60_000 &&
              ((rem <= 2 * 60_000 && !fired.includes('cb_2m')) ||
                (rem <= 5 * 60_000 && !fired.includes('cb_5m'))));
          if (needsCbSync) {
            void dispatch({ type: 'SYNC_STAGE_AND_ALERTS', source: 'SYSTEM' });
          }
          return;
        }

        // DEBATE stage expirations, auto-resume, POI windows, and warning bells
        if (
          st.timerState.phase === 'MAIN' &&
          st.timerState.status !== 'FINISHED' &&
          (st.timerState.status === 'RUNNING' || st.poiState.active) &&
          getMainRemainingMs(st, tNow) <= 0
        ) {
          void dispatch({ type: 'TICK_EXPIRE', source: 'SYSTEM' });
          return;
        }
        if (st.poiState.active && getPoiRemainingMs(st, tNow) <= 0) {
          void dispatch({ type: 'TICK_EXPIRE', source: 'SYSTEM' });
          return;
        }
        if (
          st.timerState.phase === 'OVERTIME' &&
          st.overtimeState.active &&
          !st.overtimeState.paused &&
          getOvertimeRemainingMs(st, tNow) <= 0
        ) {
          void dispatch({ type: 'TICK_EXPIRE', source: 'SYSTEM' });
          return;
        }
        if (st.poiState.noticeActive && st.poiState.noticeUntilMs > 0 && tNow >= st.poiState.noticeUntilMs) {
          void dispatch({ type: 'POI_UNAVAILABLE_COMPLETE', source: 'SYSTEM' });
          return;
        }

        const needsAutoResume =
          !st.poiState.active &&
          st.poiState.pendingAutoResumeAtMs > 0 &&
          tNow >= st.poiState.pendingAutoResumeAtMs &&
          st.timerState.phase === 'MAIN' &&
          st.timerState.status === 'PAUSED';
        if (needsAutoResume) {
          void dispatch({ type: 'SYNC_STAGE_AND_ALERTS', source: 'SYSTEM' });
          return;
        }

        const curSession = st.sessions[st.currentSessionIndex];
        if (
          curSession &&
          st.timerState.phase === 'MAIN' &&
          st.timerState.status === 'RUNNING' &&
          !st.poiState.active
        ) {
          const totalMs = st.timerState.initialDurationMs;
          const mainRem = getMainRemainingMs(st, tNow);
          const elapsed = Math.max(0, totalMs - mainRem);
          const fired = st.firedAlertIds;

          const speakerSupported =
            curSession.role !== 'INTRO' &&
            curSession.role !== 'CLOSING' &&
            st.config.poiEnabled &&
            (curSession.speakerNumber === null ||
              st.config.poiAllowedSpeakers.includes(curSession.speakerNumber)) &&
            isPoiWindowValid(totalMs, st.config.poiOpenAfterMs, st.config.poiCloseBeforeMs);

          const needsClose =
            speakerSupported &&
            !st.poiState.windowClosed &&
            st.config.poiCloseBeforeMs > 0 &&
            mainRem > 0 &&
            mainRem <= st.config.poiCloseBeforeMs;
          const needsOpen =
            speakerSupported &&
            !st.poiState.windowOpened &&
            !st.poiState.windowClosed &&
            elapsed >= st.config.poiOpenAfterMs &&
            mainRem > st.config.poiCloseBeforeMs;

          const warn1mKey = `sp_${st.currentSessionIndex}_1m`;
          const needsWarn1m =
            (curSession.role === 'SPEAKER_1' ||
              curSession.role === 'SPEAKER_2' ||
              curSession.role === 'SPEAKER_3') &&
            totalMs > 60_000 &&
            mainRem > 0 &&
            mainRem <= 60_000 &&
            !fired.includes(warn1mKey);

          const warn30sKey = `sp_${st.currentSessionIndex}_30s`;
          const needsWarn30s =
            curSession.role === 'CLOSING' &&
            totalMs > 30_000 &&
            mainRem > 0 &&
            mainRem <= 30_000 &&
            !fired.includes(warn30sKey);

          if (needsClose || needsOpen || needsWarn1m || needsWarn30s) {
            void dispatch({ type: 'SYNC_STAGE_AND_ALERTS', source: 'SYSTEM' });
          }
        }
      }
    };

    const interval = window.setInterval(checkTick, 100);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkTick();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [screen, isPairedRemote, dispatch]);

  // Transition standalone controller (Monitor or Standalone Mobile) to Summary when match completes
  // Remote yang terpasang juga menampilkan hasil, berdasarkan status pertandingan otoritatif (COMPLETED),
  // bukan karena timer satu sesi mencapai nol.
  useEffect(() => {
    if ((screen === 'monitor' || screen === 'remote') && matchState.matchStatus === 'COMPLETED') {
      setActiveModal(null);
      setScreen('summary');
    }
  }, [screen, matchState.matchStatus]);

  // Rematch dari perangkat lawan: keluar dari halaman hasil saat state otoritatif kembali aktif.
  useEffect(() => {
    if (
      screen === 'summary' &&
      (matchState.matchStatus === 'READY' || matchState.matchStatus === 'IN_PROGRESS')
    ) {
      setMotionChoiceDismissed(false);
      setScreen(isPairedRemote || deviceCategory === 'mobile' ? 'remote' : 'monitor');
    }
  }, [screen, matchState.matchStatus, isPairedRemote, deviceCategory]);

  const t = getTranslations(matchState.language);

  // Batalkan Pertandingan: Monitor kembali ke persiapan setelah Remote sempat mengonfirmasi (maks. 3 dtk).
  useEffect(() => {
    if (isPairedRemote || matchState.matchStatus !== 'CANCELLED') return;
    if (screen !== 'monitor' && screen !== 'remote') return;
    const remoteSawIt = !remoteEnabled || (peerAck !== undefined && peerAck.revision >= matchState.revision);
    const id = window.setTimeout(() => void startNewMatch(), remoteSawIt ? 1200 : 3000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPairedRemote, matchState.matchStatus, matchState.revision, screen, remoteEnabled, peerAck]);

  // Uji Suara: Remote hanya mengirim perintah; Monitor yang memutar suara.
  const [soundTestNote, setSoundTestNote] = useState('');
  useEffect(() => {
    if (!soundTestNote) return;
    const id = window.setTimeout(() => setSoundTestNote(''), 4000);
    return () => window.clearTimeout(id);
  }, [soundTestNote]);

  const playSoundTestLocally = (kind: 'bell' | 'buzzer' | 'voice') => {
    const st = stateRef.current;
    void soundEngine.unlock().then(() => {
      if (kind === 'bell') soundEngine.previewBell(st.bellConfig);
      else if (kind === 'buzzer') soundEngine.previewPoiBuzzer();
      else soundEngine.previewVoiceSample(st.language, st.voiceConfig);
    });
  };

  const handleTestSound = (kind: 'bell' | 'buzzer' | 'voice') => {
    if (!isPairedRemote) {
      playSoundTestLocally(kind);
      return;
    }
    const key = getMatchKey(stateRef.current.sessionId, stateRef.current.sessionToken);
    void requestSoundTest(key, kind).then((res) =>
      setSoundTestNote(
        res === 'PLAYED' ? t.soundTestPlaying : res === 'OFFLINE' ? t.soundTestOffline : t.soundTestNoMonitor
      )
    );
  };

  const soundTestEnabled = !isPairedRemote && remoteEnabled && screen === 'monitor';
  useEffect(() => {
    if (!soundTestEnabled) return;
    return subscribeSoundTests(
      getMatchKey(matchState.sessionId, matchState.sessionToken),
      playSoundTestLocally
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soundTestEnabled, matchState.sessionId, matchState.sessionToken]);

  // Monitor menerima pengumuman mosi (suara langsung / rekaman) dari Remote.
  const announceAudioRef = useRef<HTMLAudioElement | null>(null);
  const announceEnabled = !isPairedRemote && remoteEnabled && screen === 'monitor';
  const announceKey = getMatchKey(matchState.sessionId, matchState.sessionToken);
  const announceStatus = useAnnounceStatus(announceKey, announceEnabled);
  useEffect(() => {
    const el = announceAudioRef.current;
    if (!announceEnabled || !el) return;
    // Rekaman selesai diputar -> bunyi akhir 3 kali (hanya Monitor yang membunyikan audio).
    return startAnnouncementReceiver(announceKey, el, (playing) => {
      if (!playing && announceModeRef.current === 'recorded' && announceWasPlayingRef.current) {
        const bc = stateRef.current.bellConfig;
        if (bc.enabled) void soundEngine.playBellPattern(bc.soundType, 3, bc.volume);
      }
      announceWasPlayingRef.current = playing;
    });
  }, [announceEnabled, announceKey]);

  // Siaran langsung selesai (LIVE -> ENDED) -> bunyi akhir 3 kali di Monitor.
  const announceModeRef = useRef<'live' | 'recorded' | null>(null);
  const announceWasPlayingRef = useRef(false);
  const prevAnnouncePhaseRef = useRef<string>('IDLE');
  useEffect(() => {
    announceModeRef.current = announceStatus?.mode ?? null;
    const phase = announceStatus?.phase ?? 'IDLE';
    if (prevAnnouncePhaseRef.current === 'LIVE' && phase === 'ENDED') {
      const bc = stateRef.current.bellConfig;
      if (bc.enabled) void soundEngine.playBellPattern(bc.soundType, 3, bc.volume);
    }
    prevAnnouncePhaseRef.current = phase;
  }, [announceStatus]);
  const announceBanner = (() => {
    if (!announceEnabled || !announceStatus) return '';
    if (Date.now() - announceStatus.atMs > 5 * 60_000) return '';
    const id = matchState.language !== 'en';
    switch (announceStatus.phase) {
      case 'EDITING':
        return id ? 'Juri sedang mengedit mosi' : 'Judge is editing the motion';
      case 'PREPARING':
        return id ? 'Persiapan pengumuman mosi…' : 'Preparing motion announcement…';
      case 'LIVE':
        return id ? 'Juri sedang mengumumkan mosi' : 'Judge is announcing the motion';
      case 'SENDING':
        return id ? 'Menerima rekaman pengumuman…' : 'Receiving announcement recording…';
      case 'READY':
        return id ? 'Rekaman pengumuman siap diputar' : 'Announcement recording ready';
      case 'PLAYING':
        return id ? 'Memutar pengumuman mosi' : 'Playing motion announcement';
      default:
        return '';
    }
  })();

  useMonitorControls(
    !isPairedRemote,
    getMatchKey(matchState.sessionId, matchState.sessionToken),
    screen
  );
  const RemoteComponent = isPairedRemote ? PhoneRemote : RemoteControlView;

  const handleSetupConfigChange = (nextCfg: MatchConfig) => {
    setMatchState((prev) => {
      const updated = createInitialMatchState({
        language: prev.language,
        config: nextCfg,
        bellConfig: prev.bellConfig,
        voiceConfig: prev.voiceConfig,
        sessionId: prev.sessionId,
        sessionToken: prev.sessionToken,
      });
      const preserved: DebateMatchState = {
        ...updated,
        remoteConnectedAtMs: prev.remoteConnectedAtMs,
      };
      saveLocalMatchState(preserved);
      return preserved;
    });
  };

  const handleEnableRemote = async () => {
    setRemoteEnabled(true);
    const ok = await publishInitialMatchSession(stateRef.current);
    setIsSyncedToCloud(ok);
  };

  const handleRegenerateRemote = async () => {
    const old = stateRef.current;
    void revokeRemoteSession(old.sessionId, old.sessionToken);
    const freshSid = generateShortCode(4);
    const freshTok = generateShortCode(3);
    const next: DebateMatchState = {
      ...old,
      sessionId: freshSid,
      sessionToken: freshTok,
      revoked: false,
      revision: 1,
      remoteConnectedAtMs: 0,
    };
    setMatchState(next);
    saveLocalMatchState(next);
    setRemoteEnabled(true);
    const ok = await publishInitialMatchSession(next);
    setIsSyncedToCloud(ok);
  };

  const handleStartFromWelcome = async () => {
    await unlockAudio();
    if (monitorDisplayMode === 'fullscreen' && detectedDevice !== 'mobile') {
      await toggleFullscreen();
    }
    setScreen('device');
  };

  const handleLaunchDashboard = async () => {
    await unlockAudio();
    saveLocalMatchState(stateRef.current);
    if (remoteEnabled && isOnline) {
      void publishInitialMatchSession(stateRef.current);
    }
    if (deviceCategory === 'mobile') {
      if (resolvedMobile.mobileMode === 'fullscreen') {
        void tryLockMobileOrientation(resolvedMobile.effectiveOrientation);
      }
      setScreen('remote');
      return;
    }
    if (monitorDisplayMode === 'fullscreen' && !document.fullscreenElement) {
      await toggleFullscreen();
    }
    setScreen('monitor');
  };

  const requestReset = () => {
    setConfirmState({
      title: t.confirmResetTimer,
      danger: true,
      onConfirm: () => {
        setConfirmState(null);
        setMotionChoiceDismissed(false);
        void dispatch({ type: 'RESET_TIMER' });
      },
    });
  };

  const requestPrevSession = () => {
    if (matchState.timerState.status === 'RUNNING' || matchState.poiState.active) {
      setConfirmState({
        title: t.confirmSwitchWhileRunning,
        onConfirm: () => {
          setConfirmState(null);
          void dispatch({ type: 'PREV_SESSION' });
        },
      });
      return;
    }
    void dispatch({ type: 'PREV_SESSION' });
  };

  const requestNextSession = () => {
    if (matchState.matchStage === 'MOTION' || matchState.matchStage === 'CASE_BUILDING') {
      requestProceedStage();
      return;
    }
    if (matchState.timerState.status === 'RUNNING' || matchState.poiState.active) {
      setConfirmState({
        title: t.confirmSwitchWhileRunning,
        onConfirm: () => {
          setConfirmState(null);
          void dispatch({ type: 'NEXT_SESSION' });
        },
      });
      return;
    }
    void dispatch({ type: 'NEXT_SESSION' });
  };

  const requestProceedStage = () => {
    if (matchState.matchStage === 'MOTION') {
      const duration = formatClockMs(matchState.config.caseBuildingDurationMs);
      const early = getMainRemainingMs(matchState, Date.now()) > 0;
      setConfirmState({
        title: (early ? t.motionEarlyProceedConfirm : t.caseBuildingEnterConfirm).replace('{duration}', duration),
        description: early ? t.caseBuildingEnterConfirm.replace('{duration}', duration) : undefined,
        onConfirm: () => {
          setConfirmState(null);
          void dispatch({ type: 'PROCEED_STAGE' });
        },
      });
      return;
    }
    if (matchState.matchStage === 'CASE_BUILDING' && matchState.timerState.status !== 'IDLE') {
      setConfirmState({
        title: t.caseBuildingStartConfirm,
        onConfirm: () => {
          setConfirmState(null);
          void dispatch({ type: 'PROCEED_STAGE' });
        },
      });
      return;
    }
    void dispatch({ type: 'PROCEED_STAGE' });
  };

  const requestSelectSession = (idx: number) => {
    if (matchState.timerState.status === 'RUNNING' || matchState.poiState.active) {
      setConfirmState({
        title: t.confirmSwitchWhileRunning,
        onConfirm: () => {
          setConfirmState(null);
          void dispatch({ type: 'SELECT_SESSION', sessionIndex: idx });
        },
      });
      return;
    }
    void dispatch({ type: 'SELECT_SESSION', sessionIndex: idx });
  };

  const requestEndMatch = () => {
    setConfirmState({
      title: t.confirmEndMatch,
      danger: true,
      onConfirm: () => {
        setConfirmState(null);
        setActiveModal(null);
        void dispatch({ type: 'END_MATCH' });
      },
    });
  };

  const requestCancelMatch = () => {
    setConfirmState({
      title: t.confirmCancelMatch,
      danger: true,
      onConfirm: () => {
        setConfirmState(null);
        setActiveModal(null);
        void dispatch({ type: 'CANCEL_MATCH' });
      },
    });
  };

  const requestRestartMatch = () => {
    setConfirmState({
      title: t.confirmRestartMatch,
      danger: true,
      onConfirm: () => {
        setConfirmState(null);
        setActiveModal(null);
        void dispatch({ type: 'RESTART_MATCH' });
      },
    });
  };

  const requestDisconnectRemote = () => {
    setConfirmState({
      title: t.confirmDisconnectRemote,
      danger: true,
      onConfirm: () => {
        setConfirmState(null);
        void revokeRemoteSession(stateRef.current.sessionId, stateRef.current.sessionToken);
        setRemoteEnabled(false);
        setIsSyncedToCloud(false);
        if (isPairedRemote) {
          setScreen('welcome');
        }
      },
    });
  };

  const startNewMatch = async () => {
    const old = stateRef.current;
    if (remoteEnabled) {
      await revokeRemoteSession(old.sessionId, old.sessionToken);
    }
    const fresh = createInitialMatchState({
      language,
      config: old.config,
      bellConfig: old.bellConfig,
      voiceConfig: old.voiceConfig,
    });
    setMotionChoiceDismissed(false);
    setMatchState(fresh);
    saveLocalMatchState(fresh);
    setEvents([]);
    saveLocalEvents([]);
    setRemoteEnabled(false);
    setScreen('setup');
  };

  const handleRematch = async () => {
    setMotionChoiceDismissed(false);
    await dispatch({ type: 'REMATCH' });
    setScreen(isPairedRemote || deviceCategory === 'mobile' ? 'remote' : 'monitor');
  };

  const sharedModals = (
    <DashboardModals
      activeModal={activeModal}
      state={matchState}
      events={events}
      nowMs={nowMs}
      isOnline={isOnline}
      remoteEnabled={remoteEnabled}
      isMobileContext={deviceCategory === 'mobile' || isPairedRemote || screen === 'remote'}
      mobileMode={resolvedMobile.mobileMode}
      mobileOrientation={resolvedMobile.effectiveOrientation}
      mobileLayoutStyle={resolvedMobile.effectiveLayoutStyle}
      onChangeMobileMode={handleSelectMobileMode}
      onChangeMobileOrientation={handleSelectMobileOrientation}
      onChangeMobileLayoutStyle={handleSelectMobileLayoutStyle}
      onClose={() => setActiveModal(null)}
      onAdjustTime={(deltaMs) => void dispatch({ type: 'ADJUST_TIME', deltaMs })}
      onSetRemainingTime={(ms) => void dispatch({ type: 'SET_REMAINING_TIME', remainingMs: ms })}
      onRestoreInitialDuration={() => void dispatch({ type: 'RESTORE_INITIAL_DURATION' })}
      onStopMainTimer={() => void dispatch({ type: 'STOP_MAIN_TIMER' })}
      onPauseOvertime={() => void dispatch({ type: 'PAUSE_OVERTIME' })}
      onResumeOvertime={() => void dispatch({ type: 'RESUME_OVERTIME' })}
      onStopOvertime={() => void dispatch({ type: 'STOP_OVERTIME' })}
      onSetOvertimeRemaining={(ms) =>
        void dispatch({ type: 'SET_OVERTIME_REMAINING', remainingMs: ms })
      }
      onSelectSession={requestSelectSession}
      onSkipSession={() => void dispatch({ type: 'SKIP_SESSION' })}
      onRepeatSession={() => void dispatch({ type: 'REPEAT_SESSION' })}
      onReturnToActiveSession={() => void dispatch({ type: 'RETURN_TO_ACTIVE_SESSION' })}
      onUpdateConfig={(cfg, applyToCurrentSession) =>
        void dispatch({ type: 'UPDATE_CONFIG', config: cfg, applyToCurrentSession })
      }
      onUpdateBellConfig={(bc) => void dispatch({ type: 'UPDATE_BELL_CONFIG', bellConfig: bc })}
      onUpdateVoiceConfig={(vc) => void dispatch({ type: 'UPDATE_VOICE_CONFIG', voiceConfig: vc })}
      onEnableRemote={handleEnableRemote}
      onDisconnectRemote={requestDisconnectRemote}
      onEndMatch={requestEndMatch}
      onCancelMatch={requestCancelMatch}
      onSetSessionDuration={(sessionIndex, durationMs) =>
        void dispatch({ type: 'SET_SESSION_DURATION', sessionIndex, durationMs })
      }
      onTestSound={handleTestSound}
      onRestartMatch={requestRestartMatch}
    />
  );

  return (
    <>
      {screen === 'loading' && (
        <LoadingScreen
          language={language}
          onReady={() => {
            savePreferences({ hasCompletedFirstLoad: true });
            setScreen('welcome');
          }}
        />
      )}

      {screen === 'welcome' && (
        <WelcomeScreen
          theme={theme}
          language={language}
          monitorDisplayMode={monitorDisplayMode}
          onToggleTheme={handleToggleTheme}
          onChangeMonitorDisplayMode={(m) => {
            setMonitorDisplayMode(m);
            savePreferences({ monitorDisplayMode: m });
          }}
          onStart={() => void handleStartFromWelcome()}
          layoutChoice={layoutChoice}
          onSelectLayout={(choice) => {
            const device =
              choice === 'mobile'
                ? 'mobile'
                : choice === 'desktop'
                ? 'computer'
                : isPhoneScreen()
                ? 'mobile'
                : detectedDevice;
            const style =
              choice === 'mobile'
                ? 'mobile'
                : choice === 'desktop'
                ? 'desktop-style'
                : isPhoneScreen()
                ? 'mobile'
                : browserProfile.recommendedLayoutStyle;
            applyLayoutViewport(choice);
            setLayoutChoice(choice);
            setDeviceCategory(device);
            setMobileLayoutStyle(style);
            savePreferences({ layoutChoice: choice, deviceCategory: device, mobileLayoutStyle: style });
          }}
        />
      )}

      {screen === 'device' && (
        <DeviceSelectionScreen
          language={language}
          theme={theme}
          detectedDevice={detectedDevice}
          selectedDevice={deviceCategory}
          onSelectDevice={(d) => {
            setDeviceCategory(d);
            savePreferences({ deviceCategory: d });
          }}
          onContinue={() => {
            setMobileSetupReturnToMatch(false);
            setScreen(deviceCategory === 'mobile' ? 'mobile-setup' : 'language');
          }}
          onBack={() => setScreen('welcome')}
        />
      )}

      {screen === 'mobile-setup' && (
        <MobileDisplaySetupScreen
          theme={theme}
          language={language}
          mobileMode={resolvedMobile.mobileMode}
          mobileOrientation={resolvedMobile.effectiveOrientation}
          mobileLayoutStyle={resolvedMobile.effectiveLayoutStyle}
          isChromeDesktopSite={browserProfile.isChromeDesktopSite}
          onToggleTheme={handleToggleTheme}
          onSelectMobileMode={handleSelectMobileMode}
          onSelectOrientation={handleSelectMobileOrientation}
          onSelectLayoutStyle={handleSelectMobileLayoutStyle}
          onContinue={() => {
            if (resolvedMobile.mobileMode === 'fullscreen') {
              void tryLockMobileOrientation(resolvedMobile.effectiveOrientation);
            }
            if (mobileSetupReturnToMatch) {
              setMobileSetupReturnToMatch(false);
              setScreen('remote');
            } else {
              setScreen('language');
            }
          }}
          onBack={() => {
            if (mobileSetupReturnToMatch) {
              setMobileSetupReturnToMatch(false);
              setScreen('remote');
            } else {
              setScreen('device');
            }
          }}
        />
      )}

      {screen === 'language' && (
        <LanguageSelectionScreen
          language={language}
          theme={theme}
          onSelectLanguage={(lang) => {
            setLanguage(lang);
            savePreferences({ language: lang });
            setMatchState((prev) => ({ ...prev, language: lang }));
          }}
          onContinue={() => setScreen('setup')}
          onBack={() => setScreen(deviceCategory === 'mobile' ? 'mobile-setup' : 'device')}
        />
      )}

      {screen === 'setup' && (
        <SetupTimerScreen
          theme={theme}
          language={language}
          config={matchState.config}
          bellConfig={matchState.bellConfig}
          voiceConfig={matchState.voiceConfig}
          remoteEnabled={remoteEnabled}
          sessionId={matchState.sessionId}
          sessionToken={matchState.sessionToken}
          remoteConnected={matchState.remoteConnectedAtMs > 0 && !matchState.revoked}
          onToggleTheme={handleToggleTheme}
          onBack={() => setScreen('language')}
          onChangeConfig={handleSetupConfigChange}
          onChangeBellConfig={(bc) =>
            setMatchState((prev) => {
              const next = { ...prev, bellConfig: bc };
              saveLocalMatchState(next);
              return next;
            })
          }
          onChangeVoiceConfig={(vc) =>
            setMatchState((prev) => {
              const next = { ...prev, voiceConfig: vc };
              saveLocalMatchState(next);
              return next;
            })
          }
          onEnableRemote={handleEnableRemote}
          onRegenerateRemote={handleRegenerateRemote}
          onLaunchMonitor={() => void handleLaunchDashboard()}
        />
      )}

      {screen === 'monitor' && (
        <>
          <MonitorDashboard
            state={matchState}
            events={events}
            nowMs={nowMs}
            theme={theme}
            deviceCategory={deviceCategory}
            isOnline={isOnline}
            isFullscreen={isFullscreen}
            audioUnlocked={audioUnlocked}
            motionChoiceDismissed={motionChoiceDismissed}
            onUnlockAudio={() => void unlockAudio()}
            onToggleTheme={handleToggleTheme}
            onToggleFullscreen={() => void toggleFullscreen()}
            onStart={() => {
              void unlockAudio();
              void dispatch({ type: 'START_TIMER' });
            }}
            onPause={() => void dispatch({ type: 'PAUSE_TIMER' })}
            onResume={() => void dispatch({ type: 'RESUME_TIMER' })}
            onReset={requestReset}
            onStartPoi={() => void dispatch({ type: 'START_POI' })}
            onAcceptPoi={() => void dispatch({ type: 'ACCEPT_POI' })}
            onRejectPoi={() => void dispatch({ type: 'REJECT_POI' })}
            onEndPoi={() => void dispatch({ type: 'END_POI' })}
            onPoiUnavailable={() => void dispatch({ type: 'POI_UNAVAILABLE' })}
            onPrevSession={requestPrevSession}
            onNextSession={requestNextSession}
            onProceedStage={requestProceedStage}
            onKeepViewingMotion={() => setMotionChoiceDismissed(true)}
            onPauseOvertime={() => void dispatch({ type: 'PAUSE_OVERTIME' })}
            onResumeOvertime={() => void dispatch({ type: 'RESUME_OVERTIME' })}
            onStopOvertime={() => void dispatch({ type: 'STOP_OVERTIME' })}
            onOpenModal={(m) => setActiveModal(m)}
          />
          {sharedModals}
        </>
      )}

      {screen === 'remote' && (
        <>
          <RemoteComponent
            state={matchState}
            nowMs={nowMs}
            theme={theme}
            mobileMode={resolvedMobile.mobileMode}
            effectiveOrientation={resolvedMobile.effectiveOrientation}
            effectiveLayoutStyle={resolvedMobile.effectiveLayoutStyle}
            isStandaloneMobile={!isPairedRemote}
            isOnline={isOnline}
            isSyncedToCloud={isSyncedToCloud}
            isFullscreen={isFullscreen}
            motionChoiceDismissed={motionChoiceDismissed}
            onToggleTheme={handleToggleTheme}
            onToggleFullscreen={() => void toggleFullscreen()}
            onOpenDisplaySetup={() => {
              setMobileSetupReturnToMatch(true);
              setScreen('mobile-setup');
            }}
            onOpenModal={(m) => setActiveModal(m)}
            onStart={() => {
              if (!isPairedRemote) void unlockAudio();
              void dispatch({ type: 'START_TIMER' });
            }}
            onPause={() => void dispatch({ type: 'PAUSE_TIMER' })}
            onResume={() => void dispatch({ type: 'RESUME_TIMER' })}
            onReset={requestReset}
            onStartPoi={() => void dispatch({ type: 'START_POI' })}
            onAcceptPoi={() => void dispatch({ type: 'ACCEPT_POI' })}
            onRejectPoi={() => void dispatch({ type: 'REJECT_POI' })}
            onEndPoi={() => void dispatch({ type: 'END_POI' })}
            onPoiUnavailable={() => void dispatch({ type: 'POI_UNAVAILABLE' })}
            onPauseOvertime={() => void dispatch({ type: 'PAUSE_OVERTIME' })}
            onResumeOvertime={() => void dispatch({ type: 'RESUME_OVERTIME' })}
            onStopOvertime={() => void dispatch({ type: 'STOP_OVERTIME' })}
            onPrevSession={requestPrevSession}
            onNextSession={requestNextSession}
            onProceedStage={requestProceedStage}
            onKeepViewingMotion={() => setMotionChoiceDismissed(true)}
            onSetMotionMode={(enabled) =>
              void dispatch({
                type: 'UPDATE_CONFIG',
                config: { ...stateRef.current.config, motionTextEnabled: enabled },
                applyToCurrentSession: false,
              })
            }
            onSendMotionText={(text) =>
              void dispatch({
                type: 'UPDATE_CONFIG',
                config: {
                  ...stateRef.current.config,
                  motionText: text,
                  motionTextEnabled: text.length > 0,
                },
                applyToCurrentSession: false,
              })
            }
          />
          {sharedModals}
        </>
      )}

      {screen === 'summary' && (
        <MatchSummaryScreen
          state={matchState}
          events={events}
          theme={theme}
          onRematch={() => void handleRematch()}
          onNewMatch={() => (isPairedRemote ? setScreen('welcome') : void startNewMatch())}
          onBackHome={() => setScreen('welcome')}
        />
      )}

      <audio ref={announceAudioRef} className="hidden" />
      {soundTestNote && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 z-[65] max-w-[92vw] rounded-2xl bg-zinc-900 text-white text-xs font-semibold px-4 py-2.5 shadow-lg"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 56px)' }}
        >
          {soundTestNote}
        </div>
      )}
      {announceBanner && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 z-[65] rounded-full bg-indigo-600 text-white text-xs font-bold px-4 py-2 shadow-lg"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
        >
          {announceBanner}
        </div>
      )}

      <CommandStatusToast records={commandLog} language={matchState.language} />

      {matchState.matchStatus === 'CANCELLED' && (screen === 'monitor' || screen === 'remote') && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-6">
          <div className="max-w-sm w-full rounded-3xl border border-white/15 bg-zinc-900 text-zinc-50 p-6 text-center space-y-3">
            <h2 className="font-display text-xl font-bold">{t.matchCancelledTitle}</h2>
            <p className="text-sm text-zinc-300">{t.matchCancelledDesc}</p>
            <button
              type="button"
              onClick={() => {
                if (isPairedRemote) {
                  setScreen('welcome');
                } else {
                  void startNewMatch();
                }
              }}
              className="min-h-[44px] px-6 rounded-xl bg-white text-zinc-950 text-sm font-bold cursor-pointer"
            >
              {t.confirm}
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmState}
        title={confirmState?.title ?? ''}
        description={confirmState?.description}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <DebateTimekeeperApp />
    </AppErrorBoundary>
  );
}
