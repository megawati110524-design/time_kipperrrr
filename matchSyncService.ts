import {
  get,
  limitToLast,
  onValue,
  orderByChild,
  query,
  ref,
  runTransaction,
  set,
  type Unsubscribe,
} from 'firebase/database';
import { applyCommand, normalizeMatchState, type DebateCommand } from '../engine/matchEngine';
import type {
  DebateMatchState,
  DeviceAck,
  MatchEvent,
  MobileLayoutMode,
  MobileLayoutStyle,
  MobileOrientation,
} from '../types/debate';
import { normalizeMobileMode } from '../engine/displaySystem';
import { isRtdbConnected, rtdb } from './firebaseClient';

const LOCAL_STATE_KEY = 'debate_timekeeper_local_state_v1';
const LOCAL_EVENTS_KEY = 'debate_timekeeper_local_events_v1';
const LOCAL_PREFS_KEY = 'debate_timekeeper_prefs_v1';

export interface AppPreferences {
  theme: 'dark' | 'light';
  language: 'id' | 'en';
  deviceCategory?: 'mobile' | 'tablet' | 'computer';
  mobileMode?: MobileLayoutMode;
  mobileOrientation?: MobileOrientation;
  mobileLayoutStyle?: MobileLayoutStyle;
  layoutChoice?: 'auto' | 'mobile' | 'desktop';
  monitorDisplayMode?: 'normal' | 'fullscreen';
  hasCompletedFirstLoad?: boolean;
}

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Omit<AppPreferences, 'mobileMode'> & {
        mobileMode?: string;
      };
      return {
        ...parsed,
        mobileMode: parsed.mobileMode ? normalizeMobileMode(parsed.mobileMode) : undefined,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { theme: 'dark', language: 'id' };
}

export function savePreferences(prefs: Partial<AppPreferences>): void {
  try {
    const current = loadPreferences();
    localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify({ ...current, ...prefs }));
  } catch {
    // ignore storage errors
  }
}

export function saveLocalMatchState(state: DebateMatchState): void {
  try {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function loadLocalMatchState(): DebateMatchState | null {
  try {
    const raw = localStorage.getItem(LOCAL_STATE_KEY);
    if (!raw) return null;
    return normalizeMatchState(JSON.parse(raw) as DebateMatchState);
  } catch {
    return null;
  }
}

export function saveLocalEvents(events: MatchEvent[]): void {
  try {
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(events.slice(0, 200)));
  } catch {
    // ignore
  }
}

export function loadLocalEvents(): MatchEvent[] {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as MatchEvent[];
  } catch {
    return [];
  }
}

export function getMatchKey(sessionId: string, sessionToken: string): string {
  return `${sessionId}_${sessionToken}`;
}

// State disimpan sebagai string JSON: RTDB membuang null dan array kosong.
type Node = { data: string };
const matchRef = (key: string) => ref(rtdb, `matches/${key}`);
const encode = (s: DebateMatchState): Node => ({ data: JSON.stringify(s) });
const decode = (n: Node) => normalizeMatchState(JSON.parse(n.data) as DebateMatchState);

async function mutate(
  key: string,
  change: (current: DebateMatchState) => DebateMatchState | null
): Promise<DebateMatchState | null> {
  let result: DebateMatchState | null = null;
  await runTransaction(
    matchRef(key),
    (node: Node | null) => {
      result = null;
      // Cache lokal masih kosong: kembalikan null agar server mengirim data asli.
      if (!node) return node;
      const current = decode(node);
      if (current.revoked) return;
      const next = change(current);
      result = next ?? current;
      return next ? encode(next) : node;
    },
    { applyLocally: false }
  );
  return result;
}

export async function publishInitialMatchSession(state: DebateMatchState): Promise<boolean> {
  const clean = normalizeMatchState(state);
  const key = getMatchKey(clean.sessionId, clean.sessionToken);
  try {
    const snap = await get(matchRef(key));
    if (!snap.exists()) {
      await set(matchRef(key), encode(clean));
      return true;
    }
    const existing = decode(snap.val() as Node);
    if (existing.revoked) return false;
    const same = (['config', 'bellConfig', 'voiceConfig'] as const).every(
      (k) => JSON.stringify(existing[k]) === JSON.stringify(clean[k])
    );
    if (same && existing.language === clean.language && existing.revision >= clean.revision) {
      return true;
    }
    await mutate(key, (cur) => ({
      ...clean,
      revision: Math.max(cur.revision + 1, clean.revision),
      remoteConnectedAtMs: Math.max(cur.remoteConnectedAtMs, clean.remoteConnectedAtMs),
    }));
    return true;
  } catch (error) {
    console.error('RTDB publish:', error);
    return false;
  }
}

export async function fetchMatchSession(
  sessionId: string,
  sessionToken: string
): Promise<DebateMatchState | null> {
  try {
    const snap = await get(matchRef(getMatchKey(sessionId, sessionToken)));
    return snap.exists() ? decode(snap.val() as Node) : null;
  } catch (error) {
    console.error('RTDB fetch:', error);
    return null;
  }
}

export async function markRemoteConnected(sessionId: string, sessionToken: string): Promise<void> {
  await mutate(getMatchKey(sessionId, sessionToken), (c) => ({
    ...c,
    revision: c.revision + 1,
    remoteConnectedAtMs: Date.now(),
  })).catch(() => null);
}

export async function revokeRemoteSession(sessionId: string, sessionToken: string): Promise<void> {
  await mutate(getMatchKey(sessionId, sessionToken), (c) => ({
    ...c,
    revoked: true,
    revision: c.revision + 1,
  })).catch(() => null);
}

export type SyncedDispatchResult =
  | { kind: 'applied'; nextState: DebateMatchState; events: MatchEvent[] }
  | { kind: 'noop'; nextState: DebateMatchState | null }
  | { kind: 'error'; reason: 'OFFLINE' | 'TIMEOUT' | 'FAILED' };

const COMMIT_TIMEOUT_MS = 10_000;

/**
 * Menerapkan perintah pada state otoritatif di RTDB lewat transaksi.
 * 'applied' = server sudah menerima dan menerapkan perintah (DITERIMA).
 * 'noop'    = perintah tidak mengubah state (mis. sudah diterapkan / tidak valid pada status saat ini).
 */
export async function dispatchSyncedCommand(
  matchKey: string,
  command: DebateCommand,
  nowMs: number
): Promise<SyncedDispatchResult> {
  if (!isRtdbConnected) return { kind: 'error', reason: 'OFFLINE' };
  try {
    let events: MatchEvent[] = [];
    let timedOut = false;
    const work = mutate(matchKey, (current) => {
      events = [];
      if (current.lastCommandId === command.commandId) return null;
      const applied = applyCommand(current, command, nowMs);
      if (applied.nextState.revision === current.revision) return null;
      events = applied.events;
      return normalizeMatchState(applied.nextState);
    });
    const timeout = new Promise<'TIMEOUT'>((resolve) =>
      window.setTimeout(() => {
        timedOut = true;
        resolve('TIMEOUT');
      }, COMMIT_TIMEOUT_MS)
    );
    const winner = await Promise.race([work, timeout]);
    if (winner === 'TIMEOUT' || timedOut) return { kind: 'error', reason: 'TIMEOUT' };
    const nextState = winner as DebateMatchState | null;
    if (!nextState) return { kind: 'noop', nextState: null };
    if (nextState.lastCommandId !== command.commandId) {
      // Transaksi selesai tetapi state akhir bukan hasil perintah ini (perintah lain menang / ditolak).
      return { kind: 'noop', nextState };
    }
    for (const evt of events) {
      void set(
        ref(rtdb, `events/${matchKey}/${evt.eventId.replace(/[.#$\[\]\/]/g, '_')}`),
        JSON.parse(JSON.stringify(evt))
      ).catch(() => undefined);
    }
    return { kind: 'applied', nextState, events };
  } catch (error) {
    console.error('RTDB command:', error);
    return { kind: 'error', reason: 'FAILED' };
  }
}

// ---------------------------------------------------------------------------
// Konfirmasi penerapan dari perangkat tujuan (ACK).
// Setiap perangkat menulis revisi state terakhir yang SUDAH diterapkan & dirender.
// Perangkat pengirim menganggap perintah BERHASIL hanya setelah ACK lawan >= revisi hasil.
// ---------------------------------------------------------------------------
export type AckRole = 'MONITOR' | 'REMOTE';

export async function writeDeviceAck(
  matchKey: string,
  role: AckRole,
  revision: number,
  recent: string[] = []
): Promise<void> {
  if (!isRtdbConnected) return;
  const payload: DeviceAck = { revision, atMs: Date.now(), recent: recent.slice(-24) };
  await set(ref(rtdb, `acks/${matchKey}/${role}`), payload).catch(() => undefined);
}

export function subscribeToDeviceAcks(
  matchKey: string,
  onAcks: (acks: Partial<Record<AckRole, DeviceAck>>) => void
): Unsubscribe {
  return onValue(
    ref(rtdb, `acks/${matchKey}`),
    (snap) => {
      const v = (snap.val() ?? {}) as Partial<Record<AckRole, DeviceAck>>;
      onAcks({ MONITOR: v.MONITOR, REMOTE: v.REMOTE });
    },
    () => undefined
  );
}

/**
 * Pemulihan setelah offline: Monitor mendorong state lokalnya hanya jika revisinya
 * lebih baru daripada state di server (tidak pernah menimpa state yang lebih baru).
 */
export async function pushStateIfNewer(state: DebateMatchState): Promise<boolean> {
  if (!isRtdbConnected) return false;
  const clean = normalizeMatchState(state);
  const key = getMatchKey(clean.sessionId, clean.sessionToken);
  try {
    let pushed = false;
    await runTransaction(
      matchRef(key),
      (node: Node | null) => {
        pushed = false;
        if (!node) return node;
        const current = decode(node);
        if (current.revoked) return;
        if (clean.revision <= current.revision) return;
        pushed = true;
        return encode({
          ...clean,
          remoteConnectedAtMs: Math.max(current.remoteConnectedAtMs, clean.remoteConnectedAtMs),
        });
      },
      { applyLocally: false }
    );
    return pushed;
  } catch (error) {
    console.error('RTDB resync:', error);
    return false;
  }
}

export interface ReconcileResult {
  action: 'pushed' | 'adopted' | 'none';
  state?: DebateMatchState;
  /** Perintah lokal (offline) yang TIDAK ada di server dan hilang karena konflik. */
  droppedCommandIds: string[];
}

/**
 * Rekonsiliasi setelah offline.
 * - Server memuat perintah yang belum dimiliki Monitor (mis. dari Remote) -> state server menang,
 *   sehingga perintah Remote tidak pernah tertimpa; perintah lokal yang kalah dilaporkan.
 * - Tidak ada perintah terlewat dan state lokal lebih baru -> state lokal didorong ke server.
 */
export async function reconcileAfterReconnect(local: DebateMatchState): Promise<ReconcileResult> {
  const none: ReconcileResult = { action: 'none', droppedCommandIds: [] };
  if (!isRtdbConnected) return none;
  const server = await fetchMatchSession(local.sessionId, local.sessionToken);
  if (!server || server.revoked) return none;
  const localIds = new Set(local.recentCommandIds ?? []);
  const serverIds = new Set(server.recentCommandIds ?? []);
  const missed = [...serverIds].filter((id) => !localIds.has(id));
  if (missed.length > 0) {
    const dropped = [...localIds].filter((id) => !serverIds.has(id));
    return { action: 'adopted', state: server, droppedCommandIds: dropped };
  }
  if (local.revision > server.revision) {
    const pushed = await pushStateIfNewer(local);
    return { action: pushed ? 'pushed' : 'none', droppedCommandIds: [] };
  }
  if (server.revision > local.revision) {
    return { action: 'adopted', state: server, droppedCommandIds: [] };
  }
  return none;
}

export function subscribeToMatch(
  sessionId: string,
  sessionToken: string,
  onState: (state: DebateMatchState) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onValue(
    matchRef(getMatchKey(sessionId, sessionToken)),
    (snap) => {
      if (snap.exists()) onState(decode(snap.val() as Node));
    },
    (error) => onError?.(error)
  );
}

export function subscribeToMatchEvents(
  sessionId: string,
  sessionToken: string,
  onEvents: (events: MatchEvent[]) => void
): Unsubscribe {
  const q = query(
    ref(rtdb, `events/${getMatchKey(sessionId, sessionToken)}`),
    orderByChild('timestampMs'),
    limitToLast(80)
  );
  return onValue(
    q,
    (snap) => {
      const items: MatchEvent[] = [];
      snap.forEach((c) => {
        items.push(c.val() as MatchEvent);
      });
      onEvents(items.reverse());
    },
    () => undefined
  );
}


// ---------------------------------------------------------------------------
// Uji Suara dari Remote: Remote hanya mengirim permintaan; MONITOR yang memutar suara.
// ---------------------------------------------------------------------------
export type SoundTestKind = 'bell' | 'buzzer' | 'voice';
export type SoundTestResult = 'PLAYED' | 'NO_MONITOR' | 'OFFLINE';

interface SoundTestRequest {
  kind: SoundTestKind;
  nonce: string;
  atMs: number;
}

export async function requestSoundTest(
  matchKey: string,
  kind: SoundTestKind
): Promise<SoundTestResult> {
  if (!isRtdbConnected) return 'OFFLINE';
  const nonce = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const base = `soundtest/${matchKey}`;
  try {
    await set(ref(rtdb, `${base}/req`), { kind, nonce, atMs: Date.now() } satisfies SoundTestRequest);
  } catch {
    return 'OFFLINE';
  }
  return new Promise<SoundTestResult>((resolve) => {
    let done = false;
    const finish = (r: SoundTestResult) => {
      if (done) return;
      done = true;
      stop();
      window.clearTimeout(timer);
      resolve(r);
    };
    const stop = onValue(ref(rtdb, `${base}/ack`), (snap) => {
      if (snap.val() === nonce) finish('PLAYED');
    });
    const timer = window.setTimeout(() => finish('NO_MONITOR'), 3000);
  });
}

/** Dipasang di Monitor. Memanggil `play` untuk setiap permintaan baru lalu menulis ACK. */
export function subscribeSoundTests(
  matchKey: string,
  play: (kind: SoundTestKind) => void
): Unsubscribe {
  const base = `soundtest/${matchKey}`;
  let lastNonce = '';
  return onValue(ref(rtdb, `${base}/req`), (snap) => {
    const req = snap.val() as SoundTestRequest | null;
    if (!req || req.nonce === lastNonce) return;
    lastNonce = req.nonce;
    if (Date.now() - req.atMs > 10_000) return; // permintaan basi
    play(req.kind);
    void set(ref(rtdb, `${base}/ack`), req.nonce).catch(() => undefined);
  });
}
