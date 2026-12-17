import { formatSessionLabel, getTranslations } from '../i18n/translations';
import type {
  AllocationState,
  AudioCue,
  BellConfig,
  CommandSource,
  DebateLanguage,
  DebateMatchState,
  DebateSession,
  MatchConfig,
  MatchEvent,
  MatchStage,
  PoiAvailability,
  SessionCompletionStatus,
  VoiceConfig,
} from '../types/debate';

export const MOTION_PRESENTATION_MS = 45 * 1000;
export const ALLOCATION_SPIN_DURATION_MS = 7000;
export const ALLOCATION_STOP_HOLD_MS = 1400;
export const POI_AUTO_RESUME_DELAY_MS = 1000;

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  motionType: 'prepared',
  team1Name: '',
  team2Name: '',
  teamProName: '',
  teamKontraName: '',
  motionTextEnabled: false,
  motionText: '',
  caseBuildingDurationMs: 15 * 60 * 1000,
  includeTeamIntro: false,
  speaker1Ms: 7 * 60 * 1000,
  speaker2Ms: 7 * 60 * 1000,
  speaker3Ms: 7 * 60 * 1000,
  closingMs: 4 * 60 * 1000,
  poiEnabled: true,
  poiConfirmationEnabled: false,
  poiDurationMs: 15 * 1000,
  poiOpenAfterMs: 60 * 1000,
  poiCloseBeforeMs: 60 * 1000,
  poiAllowedSpeakers: [2, 3],
  poiQuota1: 0, // 0 = Bebas / Unlimited
  poiQuota2: 0,
  poiQuota3: 0,
  overtimeEnabled: true,
  overtimeDurationMs: 20 * 1000,
};

export const DEFAULT_BELL_CONFIG: BellConfig = {
  enabled: true,
  soundType: 'electronic',
  volume: 0.85,
  poiBuzzerEnabled: true,
};

export const DEFAULT_VOICE_CONFIG: VoiceConfig = {
  enabled: true,
  voiceProfile: 'formal_classic',
  volume: 0.9,
};

export interface SpeakerPoiQuotaStatus {
  enabled: boolean;
  used: number;
  limit: number | null; // null = Unlimited / Bebas
  remaining: number | null;
  isUnlimited: boolean;
  isExhausted: boolean;
}

export interface MatchConfigValidation {
  valid: boolean;
  errorType: 'prepared_pair' | 'impromptu_teams' | null;
}

export function validateMatchConfig(config: MatchConfig): MatchConfigValidation {
  if (config.motionType === 'prepared') {
    const hasPro = config.teamProName.trim().length > 0;
    const hasKontra = config.teamKontraName.trim().length > 0;
    if (hasPro !== hasKontra) {
      return { valid: false, errorType: 'prepared_pair' };
    }
    return { valid: true, errorType: null };
  }
  const has1 = config.team1Name.trim().length > 0;
  const has2 = config.team2Name.trim().length > 0;
  if (!has1 || !has2) {
    return { valid: false, errorType: 'impromptu_teams' };
  }
  return { valid: true, errorType: null };
}

function createInitialAllocationState(config: MatchConfig): AllocationState {
  return {
    status: 'IDLE',
    winnerIndex: 0,
    startedAtMs: 0,
    durationMs: ALLOCATION_SPIN_DURATION_MS,
    proTeamName: config.motionType === 'prepared' ? config.teamProName.trim() : '',
    kontraTeamName: config.motionType === 'prepared' ? config.teamKontraName.trim() : '',
  };
}

export function normalizeMatchState(raw: DebateMatchState): DebateMatchState {
  const clampNum = (val: unknown, min: number, max: number, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;
  const clampInt = (val: unknown, min: number, max: number, fallback: number): number =>
    Math.round(clampNum(val, min, max, fallback));

  const rawAllowed = Array.isArray(raw.config?.poiAllowedSpeakers)
    ? raw.config.poiAllowedSpeakers
    : DEFAULT_MATCH_CONFIG.poiAllowedSpeakers;
  const poiAllowedSpeakers = Array.from(
    new Set(rawAllowed.filter((n): n is number => n === 1 || n === 2 || n === 3))
  ).sort((a, b) => a - b);

  const cfg: MatchConfig = {
    motionType: raw.config?.motionType === 'impromptu' ? 'impromptu' : 'prepared',
    team1Name: typeof raw.config?.team1Name === 'string' ? raw.config.team1Name.slice(0, 120) : '',
    team2Name: typeof raw.config?.team2Name === 'string' ? raw.config.team2Name.slice(0, 120) : '',
    teamProName: typeof raw.config?.teamProName === 'string' ? raw.config.teamProName.slice(0, 120) : '',
    teamKontraName: typeof raw.config?.teamKontraName === 'string' ? raw.config.teamKontraName.slice(0, 120) : '',
    motionTextEnabled: Boolean(raw.config?.motionTextEnabled),
    motionText: typeof raw.config?.motionText === 'string' ? raw.config.motionText.slice(0, 2000) : '',
    caseBuildingDurationMs: clampNum(
      raw.config?.caseBuildingDurationMs,
      10_000,
      3_600_000,
      DEFAULT_MATCH_CONFIG.caseBuildingDurationMs
    ),
    includeTeamIntro: Boolean(raw.config?.includeTeamIntro),
    speaker1Ms: clampNum(raw.config?.speaker1Ms, 10_000, 3_600_000, DEFAULT_MATCH_CONFIG.speaker1Ms),
    speaker2Ms: clampNum(raw.config?.speaker2Ms, 10_000, 3_600_000, DEFAULT_MATCH_CONFIG.speaker2Ms),
    speaker3Ms: clampNum(raw.config?.speaker3Ms, 10_000, 3_600_000, DEFAULT_MATCH_CONFIG.speaker3Ms),
    closingMs: clampNum(raw.config?.closingMs, 10_000, 3_600_000, DEFAULT_MATCH_CONFIG.closingMs),
    poiEnabled: raw.config?.poiEnabled ?? DEFAULT_MATCH_CONFIG.poiEnabled,
    poiConfirmationEnabled: Boolean(raw.config?.poiConfirmationEnabled),
    poiDurationMs: clampNum(raw.config?.poiDurationMs, 5_000, 300_000, DEFAULT_MATCH_CONFIG.poiDurationMs),
    poiOpenAfterMs: clampNum(raw.config?.poiOpenAfterMs, 0, 1_800_000, DEFAULT_MATCH_CONFIG.poiOpenAfterMs),
    poiCloseBeforeMs: clampNum(raw.config?.poiCloseBeforeMs, 0, 1_800_000, DEFAULT_MATCH_CONFIG.poiCloseBeforeMs),
    poiAllowedSpeakers,
    poiQuota1: clampInt(raw.config?.poiQuota1, 0, 5, 0),
    poiQuota2: clampInt(raw.config?.poiQuota2, 0, 5, 0),
    poiQuota3: clampInt(raw.config?.poiQuota3, 0, 5, 0),
    overtimeEnabled: raw.config?.overtimeEnabled ?? DEFAULT_MATCH_CONFIG.overtimeEnabled,
    overtimeDurationMs: clampNum(
      raw.config?.overtimeDurationMs,
      5_000,
      600_000,
      DEFAULT_MATCH_CONFIG.overtimeDurationMs
    ),
  };

  const sessions =
    Array.isArray(raw.sessions) && raw.sessions.length >= 1 && raw.sessions.length <= 12
      ? raw.sessions.map((s) => ({
          ...s,
          lastPausedRemainingMs:
            typeof s.lastPausedRemainingMs === 'number' && Number.isFinite(s.lastPausedRemainingMs)
              ? s.lastPausedRemainingMs
              : null,
        }))
      : buildSessions(cfg);

  const matchStage: MatchStage =
    raw.matchStage === 'SPINNER' ||
    raw.matchStage === 'MOTION' ||
    raw.matchStage === 'CASE_BUILDING' ||
    raw.matchStage === 'DEBATE'
      ? raw.matchStage
      : 'DEBATE';

  const rawAlloc = raw.allocationState ?? createInitialAllocationState(cfg);
  const allocationState: AllocationState = {
    status:
      rawAlloc.status === 'IDLE' ||
      rawAlloc.status === 'SPINNING' ||
      rawAlloc.status === 'STOPPED' ||
      rawAlloc.status === 'REVEALED'
        ? rawAlloc.status
        : 'IDLE',
    winnerIndex: rawAlloc.winnerIndex === 1 ? 1 : 0,
    startedAtMs: clampNum(rawAlloc.startedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
    durationMs: clampNum(rawAlloc.durationMs, 1_000, 30_000, ALLOCATION_SPIN_DURATION_MS),
    proTeamName: typeof rawAlloc.proTeamName === 'string' ? rawAlloc.proTeamName.slice(0, 120) : '',
    kontraTeamName: typeof rawAlloc.kontraTeamName === 'string' ? rawAlloc.kontraTeamName.slice(0, 120) : '',
  };

  const firedAlertIds = Array.isArray(raw.firedAlertIds)
    ? raw.firedAlertIds.filter((id): id is string => typeof id === 'string').slice(0, 48)
    : [];

  const ts = raw.timerState;
  const firstSession = sessions[0];
  const timerState = {
    status:
      ts?.status === 'IDLE' || ts?.status === 'RUNNING' || ts?.status === 'PAUSED' || ts?.status === 'FINISHED'
        ? ts.status
        : ('IDLE' as const),
    phase:
      ts?.phase === 'MAIN' ||
      ts?.phase === 'OVERTIME' ||
      ts?.phase === 'INTRO' ||
      ts?.phase === 'MOTION' ||
      ts?.phase === 'CASE_BUILDING'
        ? ts.phase
        : firstSession?.role === 'INTRO'
        ? ('INTRO' as const)
        : ('MAIN' as const),
    initialDurationMs: clampNum(ts?.initialDurationMs, 0, 3_600_000, firstSession?.initialDurationMs ?? 0),
    startedAtMs: clampNum(ts?.startedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
    pausedRemainingMs: clampNum(ts?.pausedRemainingMs, 0, 3_600_000, firstSession?.initialDurationMs ?? 0),
    lastChangedAtMs: clampNum(ts?.lastChangedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
  };

  const ps = raw.poiState;
  const poiState = {
    active: Boolean(ps?.active),
    pendingRequest: Boolean(ps?.pendingRequest),
    pendingAutoResumeAtMs: clampNum(ps?.pendingAutoResumeAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
    durationMs: clampNum(ps?.durationMs, 1_000, 300_000, cfg.poiDurationMs),
    startedAtMs: clampNum(ps?.startedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
    pausedRemainingMs: clampNum(ps?.pausedRemainingMs, 0, 300_000, cfg.poiDurationMs),
    noticeActive: Boolean(ps?.noticeActive),
    noticeUntilMs: clampNum(ps?.noticeUntilMs, 0, Number.MAX_SAFE_INTEGER, 0),
    windowOpened: Boolean(ps?.windowOpened),
    windowClosed: Boolean(ps?.windowClosed),
  };

  const os = raw.overtimeState;
  const overtimeState = {
    enabled: os?.enabled ?? cfg.overtimeEnabled,
    durationMs: clampNum(os?.durationMs, 0, 600_000, cfg.overtimeDurationMs),
    startedAtMs: clampNum(os?.startedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
    pausedRemainingMs: clampNum(os?.pausedRemainingMs, 0, 600_000, cfg.overtimeDurationMs),
    active: Boolean(os?.active),
    paused: Boolean(os?.paused),
  };

  const bellConfig: BellConfig = {
    enabled: raw.bellConfig?.enabled ?? DEFAULT_BELL_CONFIG.enabled,
    soundType: raw.bellConfig?.soundType === 'gavel' ? 'gavel' : 'electronic',
    volume: clampNum(raw.bellConfig?.volume, 0, 1, DEFAULT_BELL_CONFIG.volume),
    poiBuzzerEnabled: raw.bellConfig?.poiBuzzerEnabled ?? DEFAULT_BELL_CONFIG.poiBuzzerEnabled,
  };

  const voiceConfig: VoiceConfig = {
    enabled: raw.voiceConfig?.enabled ?? DEFAULT_VOICE_CONFIG.enabled,
    voiceProfile:
      raw.voiceConfig?.voiceProfile === 'crisp_alto' ||
      raw.voiceConfig?.voiceProfile === 'deep_baritone' ||
      raw.voiceConfig?.voiceProfile === 'formal_classic'
        ? raw.voiceConfig.voiceProfile
        : DEFAULT_VOICE_CONFIG.voiceProfile,
    volume: clampNum(raw.voiceConfig?.volume, 0, 1, DEFAULT_VOICE_CONFIG.volume),
  };

  const cue = raw.pendingAudioCue;
  const pendingAudioCue: AudioCue | null =
    cue &&
    typeof cue === 'object' &&
    typeof cue.cueId === 'string' &&
    cue.cueId.length >= 1 &&
    typeof cue.kind === 'string' &&
    cue.kind.length >= 1
      ? {
          cueId: cue.cueId.slice(0, 96),
          kind: cue.kind,
          issuedAtMs: clampNum(cue.issuedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
          source: cue.source === 'MONITOR' || cue.source === 'REMOTE' || cue.source === 'SYSTEM' ? cue.source : 'SYSTEM',
        }
      : null;

  return {
    sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : generateRandomId(20),
    sessionToken: typeof raw.sessionToken === 'string' ? raw.sessionToken : generateRandomId(28),
    revoked: Boolean(raw.revoked),
    revision: clampInt(raw.revision, 1, Number.MAX_SAFE_INTEGER, 1),
    language: raw.language === 'en' ? 'en' : 'id',
    matchStatus:
      raw.matchStatus === 'IN_PROGRESS' ||
      raw.matchStatus === 'COMPLETED' ||
      raw.matchStatus === 'CANCELLED'
        ? raw.matchStatus
        : 'READY',
    matchStage,
    allocationState,
    firedAlertIds,
    currentSessionIndex: clampInt(raw.currentSessionIndex, 0, Math.max(0, sessions.length - 1), 0),
    lastCommandId:
      typeof raw.lastCommandId === 'string' && raw.lastCommandId.length >= 1
        ? raw.lastCommandId.slice(0, 96)
        : `init_${Date.now()}`,
    recentCommandIds: Array.isArray(raw.recentCommandIds)
      ? raw.recentCommandIds.filter((v): v is string => typeof v === 'string').slice(-24)
      : [],
    lastCommandSource:
      raw.lastCommandSource === 'MONITOR' || raw.lastCommandSource === 'REMOTE' || raw.lastCommandSource === 'SYSTEM'
        ? raw.lastCommandSource
        : 'SYSTEM',
    config: cfg,
    sessions,
    timerState,
    poiState,
    overtimeState,
    bellConfig,
    voiceConfig,
    pendingAudioCue,
    monitorConnectedAtMs: clampNum(raw.monitorConnectedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
    remoteConnectedAtMs: clampNum(raw.remoteConnectedAtMs, 0, Number.MAX_SAFE_INTEGER, 0),
  };
}

/** Kode pendek untuk link Remote (tanpa karakter yang mirip). */
export function generateShortCode(length = 5): string {
  const chars = '0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export function generateRandomId(length = 20): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const bytes = new Uint8Array(length);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function pickRandomBit(): 0 | 1 {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const arr = new Uint8Array(1);
    globalThis.crypto.getRandomValues(arr);
    return (arr[0] & 1) as 0 | 1;
  }
  return Math.random() < 0.5 ? 0 : 1;
}

export function buildSessions(config: MatchConfig): DebateSession[] {
  const list: Omit<DebateSession, 'index'>[] = [];
  if (config.includeTeamIntro) {
    list.push(
      {
        id: 'intro_pro',
        team: 'PRO',
        role: 'INTRO',
        speakerNumber: null,
        initialDurationMs: 0,
        actualElapsedMs: 0,
        lastPausedRemainingMs: null,
        poiCount: 0,
        overtimeUsedMs: 0,
        completed: false,
        skipped: false,
      },
      {
        id: 'intro_kontra',
        team: 'KONTRA',
        role: 'INTRO',
        speakerNumber: null,
        initialDurationMs: 0,
        actualElapsedMs: 0,
        lastPausedRemainingMs: null,
        poiCount: 0,
        overtimeUsedMs: 0,
        completed: false,
        skipped: false,
      }
    );
  }

  list.push(
    {
      id: 'pro_1',
      team: 'PRO',
      role: 'SPEAKER_1',
      speakerNumber: 1,
      initialDurationMs: config.speaker1Ms,
      actualElapsedMs: 0,
      lastPausedRemainingMs: null,
      poiCount: 0,
      overtimeUsedMs: 0,
      completed: false,
      skipped: false,
    },
    {
      id: 'kontra_1',
      team: 'KONTRA',
      role: 'SPEAKER_1',
      speakerNumber: 1,
      initialDurationMs: config.speaker1Ms,
      actualElapsedMs: 0,
      lastPausedRemainingMs: null,
      poiCount: 0,
      overtimeUsedMs: 0,
      completed: false,
      skipped: false,
    },
    {
      id: 'pro_2',
      team: 'PRO',
      role: 'SPEAKER_2',
      speakerNumber: 2,
      initialDurationMs: config.speaker2Ms,
      actualElapsedMs: 0,
      lastPausedRemainingMs: null,
      poiCount: 0,
      overtimeUsedMs: 0,
      completed: false,
      skipped: false,
    },
    {
      id: 'kontra_2',
      team: 'KONTRA',
      role: 'SPEAKER_2',
      speakerNumber: 2,
      initialDurationMs: config.speaker2Ms,
      actualElapsedMs: 0,
      lastPausedRemainingMs: null,
      poiCount: 0,
      overtimeUsedMs: 0,
      completed: false,
      skipped: false,
    },
    {
      id: 'pro_3',
      team: 'PRO',
      role: 'SPEAKER_3',
      speakerNumber: 3,
      initialDurationMs: config.speaker3Ms,
      actualElapsedMs: 0,
      lastPausedRemainingMs: null,
      poiCount: 0,
      overtimeUsedMs: 0,
      completed: false,
      skipped: false,
    },
    {
      id: 'kontra_3',
      team: 'KONTRA',
      role: 'SPEAKER_3',
      speakerNumber: 3,
      initialDurationMs: config.speaker3Ms,
      actualElapsedMs: 0,
      lastPausedRemainingMs: null,
      poiCount: 0,
      overtimeUsedMs: 0,
      completed: false,
      skipped: false,
    },
    // Closing Statement KONTRA MUST come before Closing Statement PRO
    {
      id: 'closing_kontra',
      team: 'KONTRA',
      role: 'CLOSING',
      speakerNumber: null,
      initialDurationMs: config.closingMs,
      actualElapsedMs: 0,
      lastPausedRemainingMs: null,
      poiCount: 0,
      overtimeUsedMs: 0,
      completed: false,
      skipped: false,
    },
    {
      id: 'closing_pro',
      team: 'PRO',
      role: 'CLOSING',
      speakerNumber: null,
      initialDurationMs: config.closingMs,
      actualElapsedMs: 0,
      lastPausedRemainingMs: null,
      poiCount: 0,
      overtimeUsedMs: 0,
      completed: false,
      skipped: false,
    }
  );

  return list.map((item, idx) => ({ ...item, index: idx }));
}

export function createInitialMatchState(params: {
  language: DebateLanguage;
  config?: MatchConfig;
  bellConfig?: BellConfig;
  voiceConfig?: VoiceConfig;
  sessionId?: string;
  sessionToken?: string;
  nowMs?: number;
}): DebateMatchState {
  const nowMs = params.nowMs ?? Date.now();
  const config: MatchConfig = {
    ...DEFAULT_MATCH_CONFIG,
    ...params.config,
  };
  const sessions = buildSessions(config);
  const first = sessions[0];
  const initialStage: MatchStage = config.motionType === 'impromptu' ? 'SPINNER' : 'DEBATE';

  return {
    sessionId: params.sessionId ?? generateShortCode(4),
    sessionToken: params.sessionToken ?? generateShortCode(3),
    revoked: false,
    revision: 1,
    language: params.language,
    matchStatus: 'READY',
    matchStage: initialStage,
    allocationState: createInitialAllocationState(config),
    firedAlertIds: [],
    currentSessionIndex: 0,
    lastCommandId: `init_${nowMs}`,
    recentCommandIds: [],
    lastCommandSource: 'SYSTEM',
    config,
    sessions,
    timerState: {
      status: 'IDLE',
      phase: initialStage === 'DEBATE' ? (first.role === 'INTRO' ? 'INTRO' : 'MAIN') : 'MOTION',
      initialDurationMs: initialStage === 'DEBATE' ? first.initialDurationMs : 0,
      startedAtMs: 0,
      pausedRemainingMs: initialStage === 'DEBATE' ? first.initialDurationMs : 0,
      lastChangedAtMs: nowMs,
    },
    poiState: {
      active: false,
      pendingRequest: false,
      pendingAutoResumeAtMs: 0,
      durationMs: config.poiDurationMs,
      startedAtMs: 0,
      pausedRemainingMs: config.poiDurationMs,
      noticeActive: false,
      noticeUntilMs: 0,
      windowOpened: false,
      windowClosed: false,
    },
    overtimeState: {
      enabled: config.overtimeEnabled,
      durationMs: config.overtimeDurationMs,
      startedAtMs: 0,
      pausedRemainingMs: config.overtimeDurationMs,
      active: false,
      paused: false,
    },
    bellConfig: params.bellConfig ?? { ...DEFAULT_BELL_CONFIG },
    voiceConfig: params.voiceConfig ?? { ...DEFAULT_VOICE_CONFIG },
    pendingAudioCue: null,
    monitorConnectedAtMs: nowMs,
    remoteConnectedAtMs: 0,
  };
}

export function getEffectiveTeamNames(state: DebateMatchState): { pro: string; kontra: string } {
  if (state.config.motionType === 'impromptu') {
    return {
      pro: state.allocationState.proTeamName || state.config.teamProName || '',
      kontra: state.allocationState.kontraTeamName || state.config.teamKontraName || '',
    };
  }
  return {
    pro: state.config.teamProName || '',
    kontra: state.config.teamKontraName || '',
  };
}

export function getMainRemainingMs(state: DebateMatchState, nowMs: number): number {
  const { timerState } = state;
  if (timerState.phase === 'INTRO') {
    return 0;
  }
  if (timerState.phase === 'OVERTIME' || timerState.status === 'FINISHED') {
    return 0;
  }
  if (timerState.status === 'RUNNING') {
    const elapsed = Math.max(0, nowMs - timerState.startedAtMs);
    return Math.max(0, timerState.pausedRemainingMs - elapsed);
  }
  return Math.max(0, timerState.pausedRemainingMs);
}

export function getIntroElapsedMs(state: DebateMatchState, nowMs: number): number {
  const { timerState } = state;
  if (timerState.phase !== 'INTRO') return 0;
  if (timerState.status === 'RUNNING') {
    return timerState.pausedRemainingMs + Math.max(0, nowMs - timerState.startedAtMs);
  }
  return timerState.pausedRemainingMs;
}

export function getPoiRemainingMs(state: DebateMatchState, nowMs: number): number {
  const { poiState } = state;
  if (!poiState.active) return poiState.durationMs;
  const elapsed = Math.max(0, nowMs - poiState.startedAtMs);
  return Math.max(0, poiState.pausedRemainingMs - elapsed);
}

export function getOvertimeRemainingMs(state: DebateMatchState, nowMs: number): number {
  const { overtimeState } = state;
  if (!overtimeState.active) return overtimeState.durationMs;
  if (overtimeState.paused) return Math.max(0, overtimeState.pausedRemainingMs);
  const elapsed = Math.max(0, nowMs - overtimeState.startedAtMs);
  return Math.max(0, overtimeState.pausedRemainingMs - elapsed);
}

export function isPoiWindowValid(
  speechDurationMs: number,
  openAfterMs: number,
  closeBeforeMs: number
): boolean {
  return openAfterMs + closeBeforeMs < speechDurationMs;
}

export function getSpeakerQuotaConfig(config: MatchConfig, speakerNumber: number | null): number {
  if (speakerNumber === 1) return config.poiQuota1 ?? 0;
  if (speakerNumber === 2) return config.poiQuota2 ?? 0;
  if (speakerNumber === 3) return config.poiQuota3 ?? 0;
  return 0;
}

export function getSpeakerPoiQuotaStatus(
  config: MatchConfig,
  session: DebateSession | undefined
): SpeakerPoiQuotaStatus {
  if (!session || session.role === 'INTRO' || session.role === 'CLOSING' || !config.poiEnabled) {
    return {
      enabled: false,
      used: session?.poiCount ?? 0,
      limit: 0,
      remaining: 0,
      isUnlimited: false,
      isExhausted: true,
    };
  }
  if (session.speakerNumber === null || !config.poiAllowedSpeakers.includes(session.speakerNumber)) {
    return {
      enabled: false,
      used: session.poiCount,
      limit: 0,
      remaining: 0,
      isUnlimited: false,
      isExhausted: true,
    };
  }
  const rawLimit = getSpeakerQuotaConfig(config, session.speakerNumber);
  const isUnlimited = rawLimit <= 0;
  const limit = isUnlimited ? null : rawLimit;
  const remaining = isUnlimited ? null : Math.max(0, rawLimit - session.poiCount);
  const isExhausted = !isUnlimited && (remaining ?? 0) <= 0;
  return {
    enabled: true,
    used: session.poiCount,
    limit,
    remaining,
    isUnlimited,
    isExhausted,
  };
}

function isSessionPoiSupported(config: MatchConfig, session: DebateSession | undefined): boolean {
  if (!session) return false;
  if (session.role === 'INTRO' || session.role === 'CLOSING') return false;
  if (!config.poiEnabled) return false;
  if (session.speakerNumber !== null && !config.poiAllowedSpeakers.includes(session.speakerNumber)) {
    return false;
  }
  return true;
}

export function getPoiAvailability(state: DebateMatchState, nowMs: number): PoiAvailability {
  if (state.matchStage !== 'DEBATE') return 'DISABLED';
  const session = state.sessions[state.currentSessionIndex];
  if (!isSessionPoiSupported(state.config, session)) return 'DISABLED';
  if (state.poiState.active) return 'ACTIVE';
  if (state.matchStatus === 'COMPLETED' || state.matchStatus === 'CANCELLED') return 'CLOSED';
  if (state.timerState.phase === 'OVERTIME' || state.timerState.status === 'FINISHED') return 'CLOSED';

  const totalMs = state.timerState.initialDurationMs;
  if (!isPoiWindowValid(totalMs, state.config.poiOpenAfterMs, state.config.poiCloseBeforeMs)) {
    return 'CLOSED';
  }

  const remainingMs = getMainRemainingMs(state, nowMs);
  const elapsedMs = Math.max(0, totalMs - remainingMs);

  if (state.poiState.windowClosed || remainingMs <= state.config.poiCloseBeforeMs) {
    return 'CLOSED';
  }

  if (state.timerState.status === 'IDLE' || elapsedMs < state.config.poiOpenAfterMs) {
    return 'BEFORE_OPEN';
  }

  const quota = getSpeakerPoiQuotaStatus(state.config, session);
  if (quota.isExhausted) {
    return 'QUOTA_EXHAUSTED';
  }

  if (state.poiState.pendingRequest) {
    return 'PENDING_CONFIRMATION';
  }

  return 'OPEN';
}

export function isClosingProSession(session: DebateSession): boolean {
  return session.role === 'CLOSING' && session.team === 'PRO';
}

export function formatClockMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatElapsedClockMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatPoiQuotaBadge(
  config: MatchConfig,
  session: DebateSession | undefined,
  language: DebateLanguage
): string | null {
  const quota = getSpeakerPoiQuotaStatus(config, session);
  if (!quota.enabled) return null;
  const t = getTranslations(language);
  if (quota.isUnlimited) {
    const usedText = language === 'id' ? `${quota.used} ${t.poiQuotaTimesUnit.toUpperCase()}` : `${quota.used}`;
    return `${t.poiCounterPrefix}: ${usedText} · ${t.poiLimitPrefix}: ${t.poiQuotaUnlimited.toUpperCase()}`;
  }
  const remText =
    language === 'id'
      ? `${quota.remaining ?? 0} ${t.poiQuotaTimesUnit.toUpperCase()}`
      : `${quota.remaining ?? 0}`;
  return `${t.poiCounterPrefix}: ${quota.used} / ${quota.limit} · ${t.poiRemainingPrefix}: ${remText}`;
}

export function getSessionCompletionStatus(session: DebateSession): SessionCompletionStatus {
  if (session.skipped) return 'DILEWATI';
  if (session.overtimeUsedMs > 0) return 'MENGGUNAKAN_WAKTU_TAMBAHAN';
  if (session.role === 'INTRO') return 'SELESAI_NORMAL';
  const remaining =
    session.lastPausedRemainingMs !== null
      ? session.lastPausedRemainingMs
      : Math.max(0, session.initialDurationMs - session.actualElapsedMs);
  if (remaining <= 0 || session.actualElapsedMs >= session.initialDurationMs) {
    return 'DIHABISKAN';
  }
  return 'SELESAI_NORMAL';
}

export function getSessionRemainingMsForReport(session: DebateSession): number {
  if (session.role === 'INTRO') return 0;
  if (session.overtimeUsedMs > 0) return 0;
  if (session.lastPausedRemainingMs !== null) {
    return Math.max(0, session.lastPausedRemainingMs);
  }
  return Math.max(0, session.initialDurationMs - session.actualElapsedMs);
}

export type DebateCommand =
  | { type: 'START_TIMER'; commandId: string; source: CommandSource }
  | { type: 'PAUSE_TIMER'; commandId: string; source: CommandSource }
  | { type: 'RESUME_TIMER'; commandId: string; source: CommandSource }
  | { type: 'RESET_TIMER'; commandId: string; source: CommandSource }
  | { type: 'STOP_MAIN_TIMER'; commandId: string; source: CommandSource }
  | { type: 'ADJUST_TIME'; commandId: string; source: CommandSource; deltaMs: number }
  | { type: 'SET_SESSION_DURATION'; commandId: string; source: CommandSource; sessionIndex: number; durationMs: number }
  | { type: 'SET_REMAINING_TIME'; commandId: string; source: CommandSource; remainingMs: number }
  | { type: 'RESTORE_INITIAL_DURATION'; commandId: string; source: CommandSource }
  | { type: 'START_POI'; commandId: string; source: CommandSource }
  | { type: 'ACCEPT_POI'; commandId: string; source: CommandSource }
  | { type: 'REJECT_POI'; commandId: string; source: CommandSource }
  | { type: 'END_POI'; commandId: string; source: CommandSource; automatic?: boolean }
  | { type: 'POI_UNAVAILABLE'; commandId: string; source: CommandSource }
  | { type: 'POI_UNAVAILABLE_COMPLETE'; commandId: string; source: CommandSource }
  | { type: 'PAUSE_OVERTIME'; commandId: string; source: CommandSource }
  | { type: 'RESUME_OVERTIME'; commandId: string; source: CommandSource }
  | { type: 'STOP_OVERTIME'; commandId: string; source: CommandSource }
  | { type: 'SET_OVERTIME_REMAINING'; commandId: string; source: CommandSource; remainingMs: number }
  | { type: 'NEXT_SESSION'; commandId: string; source: CommandSource }
  | { type: 'PREV_SESSION'; commandId: string; source: CommandSource }
  | { type: 'SELECT_SESSION'; commandId: string; source: CommandSource; sessionIndex: number }
  | { type: 'SKIP_SESSION'; commandId: string; source: CommandSource }
  | { type: 'REPEAT_SESSION'; commandId: string; source: CommandSource }
  | { type: 'RETURN_TO_ACTIVE_SESSION'; commandId: string; source: CommandSource }
  | {
      type: 'UPDATE_CONFIG';
      commandId: string;
      source: CommandSource;
      config: MatchConfig;
      applyToCurrentSession: boolean;
    }
  | { type: 'UPDATE_BELL_CONFIG'; commandId: string; source: CommandSource; bellConfig: BellConfig }
  | { type: 'UPDATE_VOICE_CONFIG'; commandId: string; source: CommandSource; voiceConfig: VoiceConfig }
  | { type: 'SET_LANGUAGE'; commandId: string; source: CommandSource; language: DebateLanguage }
  | { type: 'START_ALLOCATION_SPIN'; commandId: string; source: CommandSource; winnerOverride?: 0 | 1 }
  | { type: 'PROCEED_STAGE'; commandId: string; source: CommandSource }
  | { type: 'PREV_STAGE'; commandId: string; source: CommandSource }
  | { type: 'SYNC_STAGE_AND_ALERTS'; commandId: string; source: CommandSource }
  | { type: 'SYNC_POI_WINDOW'; commandId: string; source: CommandSource }
  | { type: 'TICK_EXPIRE'; commandId: string; source: CommandSource }
  | { type: 'END_MATCH'; commandId: string; source: CommandSource }
  | { type: 'CANCEL_MATCH'; commandId: string; source: CommandSource }
  | { type: 'RESTART_MATCH'; commandId: string; source: CommandSource }
  | { type: 'REMATCH'; commandId: string; source: CommandSource };

function makeEvent(
  type: string,
  source: CommandSource,
  message: string,
  sessionIndex: number,
  nowMs: number
): MatchEvent {
  return {
    eventId: `evt_${nowMs}_${generateRandomId(8)}`,
    type,
    source,
    message,
    sessionIndex,
    timestampMs: nowMs,
  };
}

function loadSessionIntoState(
  state: DebateMatchState,
  targetIndex: number,
  nowMs: number,
  markCurrentActual = true
): DebateMatchState {
  const clampedIndex = Math.max(0, Math.min(state.sessions.length - 1, targetIndex));
  const sessions = state.sessions.map((s, idx) => {
    if (!markCurrentActual || idx !== state.currentSessionIndex) return s;
    const rem = getMainRemainingMs(state, nowMs);
    const currentElapsed =
      s.role === 'INTRO'
        ? getIntroElapsedMs(state, nowMs)
        : Math.max(0, state.timerState.initialDurationMs - rem);
    return {
      ...s,
      actualElapsedMs: Math.max(s.actualElapsedMs, currentElapsed),
      lastPausedRemainingMs: s.role === 'INTRO' ? null : rem,
    };
  });

  const target = sessions[clampedIndex];
  const isIntro = target.role === 'INTRO';

  return {
    ...state,
    matchStage: 'DEBATE',
    sessions,
    currentSessionIndex: clampedIndex,
    timerState: {
      status: 'IDLE',
      phase: isIntro ? 'INTRO' : 'MAIN',
      initialDurationMs: target.initialDurationMs,
      startedAtMs: 0,
      pausedRemainingMs: isIntro ? 0 : target.initialDurationMs,
      lastChangedAtMs: nowMs,
    },
    poiState: {
      active: false,
      pendingRequest: false,
      pendingAutoResumeAtMs: 0,
      durationMs: state.config.poiDurationMs,
      startedAtMs: 0,
      pausedRemainingMs: state.config.poiDurationMs,
      noticeActive: false,
      noticeUntilMs: 0,
      windowOpened: false,
      windowClosed: false,
    },
    overtimeState: {
      enabled: state.config.overtimeEnabled,
      durationMs: state.config.overtimeDurationMs,
      startedAtMs: 0,
      pausedRemainingMs: state.config.overtimeDurationMs,
      active: false,
      paused: false,
    },
  };
}

function finalizeCurrentSessionStats(
  state: DebateMatchState,
  nowMs: number,
  markCompleted: boolean
): DebateSession[] {
  if (state.matchStage !== 'DEBATE') return state.sessions;
  return state.sessions.map((s, idx) => {
    if (idx !== state.currentSessionIndex) return s;
    let actualElapsedMs = s.actualElapsedMs;
    let lastPausedRemainingMs = s.lastPausedRemainingMs;

    if (s.role === 'INTRO') {
      actualElapsedMs = Math.max(actualElapsedMs, getIntroElapsedMs(state, nowMs));
    } else if (state.timerState.phase === 'MAIN') {
      const rem = getMainRemainingMs(state, nowMs);
      actualElapsedMs = Math.max(actualElapsedMs, state.timerState.initialDurationMs - rem);
      lastPausedRemainingMs = rem;
    } else {
      actualElapsedMs = Math.max(actualElapsedMs, state.timerState.initialDurationMs);
      lastPausedRemainingMs = 0;
    }

    const overtimeUsedMs = state.overtimeState.active
      ? Math.max(s.overtimeUsedMs, state.overtimeState.durationMs - getOvertimeRemainingMs(state, nowMs))
      : s.overtimeUsedMs;
    return {
      ...s,
      actualElapsedMs,
      lastPausedRemainingMs,
      overtimeUsedMs,
      completed: markCompleted ? true : s.completed,
    };
  });
}

function transitionMainTimeExpired(
  state: DebateMatchState,
  commandId: string,
  nowMs: number
): { nextState: DebateMatchState; events: MatchEvent[]; cue: AudioCue } {
  const t = getTranslations(state.language);
  const currentSession = state.sessions[state.currentSessionIndex];
  const events: MatchEvent[] = [];

  const clearedPoiState = {
    ...state.poiState,
    active: false,
    pendingRequest: false,
    pendingAutoResumeAtMs: 0,
    startedAtMs: 0,
    pausedRemainingMs: state.config.poiDurationMs,
    noticeActive: false,
    noticeUntilMs: 0,
    windowClosed: true,
  };

  if (state.config.overtimeEnabled && state.overtimeState.durationMs > 0) {
    const sessions = finalizeCurrentSessionStats(state, nowMs, false).map((s, idx) =>
      idx === state.currentSessionIndex ? { ...s, lastPausedRemainingMs: 0 } : s
    );
    const cue: AudioCue = {
      cueId: `cue_${commandId}`,
      kind: 'OVERTIME_STARTED',
      issuedAtMs: nowMs,
      source: 'SYSTEM',
    };
    const nextState: DebateMatchState = {
      ...state,
      sessions,
      poiState: clearedPoiState,
      timerState: {
        ...state.timerState,
        phase: 'OVERTIME',
        status: 'RUNNING',
        pausedRemainingMs: 0,
        lastChangedAtMs: nowMs,
      },
      overtimeState: {
        enabled: true,
        durationMs: state.config.overtimeDurationMs,
        startedAtMs: nowMs,
        pausedRemainingMs: state.config.overtimeDurationMs,
        active: true,
        paused: false,
      },
    };
    events.push(
      makeEvent('OVERTIME_STARTED', 'SYSTEM', t.statusOvertime, state.currentSessionIndex, nowMs)
    );
    return { nextState, events, cue };
  }

  const sessions = finalizeCurrentSessionStats(state, nowMs, true).map((s, idx) =>
    idx === state.currentSessionIndex ? { ...s, lastPausedRemainingMs: 0 } : s
  );
  const isFinalClosingPro = isClosingProSession(currentSession);
  const cue: AudioCue = {
    cueId: `cue_${commandId}`,
    kind: isFinalClosingPro ? 'FINAL_TIME_UP' : 'TIME_UP',
    issuedAtMs: nowMs,
    source: 'SYSTEM',
  };
  const nextState: DebateMatchState = {
    ...state,
    sessions,
    matchStatus: isFinalClosingPro ? 'COMPLETED' : state.matchStatus,
    poiState: clearedPoiState,
    timerState: {
      ...state.timerState,
      status: 'FINISHED',
      pausedRemainingMs: 0,
      lastChangedAtMs: nowMs,
    },
  };
  events.push(makeEvent('TIME_UP', 'SYSTEM', t.statusTimeUp, state.currentSessionIndex, nowMs));
  if (isFinalClosingPro) {
    events.push(makeEvent('MATCH_COMPLETED', 'SYSTEM', t.statusCompleted, state.currentSessionIndex, nowMs));
  }
  return { nextState, events, cue };
}

function enterMotionStage(state: DebateMatchState, nowMs: number): DebateMatchState {
  return {
    ...state,
    matchStatus: 'IN_PROGRESS',
    matchStage: 'MOTION',
    timerState: {
      status: 'RUNNING',
      phase: 'MOTION',
      initialDurationMs: MOTION_PRESENTATION_MS,
      startedAtMs: nowMs,
      pausedRemainingMs: MOTION_PRESENTATION_MS,
      lastChangedAtMs: nowMs,
    },
    poiState: {
      ...state.poiState,
      active: false,
      pendingRequest: false,
      pendingAutoResumeAtMs: 0,
    },
  };
}

function enterCaseBuildingStage(state: DebateMatchState, nowMs: number): DebateMatchState {
  const cbMs = state.config.caseBuildingDurationMs;
  return {
    ...state,
    matchStatus: 'IN_PROGRESS',
    matchStage: 'CASE_BUILDING',
    timerState: {
      status: 'IDLE',
      phase: 'CASE_BUILDING',
      initialDurationMs: cbMs,
      startedAtMs: 0,
      pausedRemainingMs: cbMs,
      lastChangedAtMs: nowMs,
    },
    poiState: {
      ...state.poiState,
      active: false,
      pendingRequest: false,
      pendingAutoResumeAtMs: 0,
    },
  };
}

function enterDebateStage(state: DebateMatchState, nowMs: number): DebateMatchState {
  return loadSessionIntoState({ ...state, matchStage: 'DEBATE' }, 0, nowMs, false);
}

export function applyCommand(
  state: DebateMatchState,
  command: DebateCommand,
  nowMs = Date.now()
): { nextState: DebateMatchState; events: MatchEvent[] } {
  if (state.revoked) {
    return { nextState: state, events: [] };
  }
  if (state.lastCommandId === command.commandId || state.recentCommandIds?.includes(command.commandId)) {
    return { nextState: state, events: [] };
  }

  if (
    state.matchStatus === 'CANCELLED' &&
    command.type !== 'REMATCH' &&
    command.type !== 'RESTART_MATCH' &&
    command.type !== 'SET_LANGUAGE'
  ) {
    return { nextState: state, events: [] };
  }

  const t = getTranslations(state.language);
  const currentSession = state.sessions[state.currentSessionIndex];
  const events: MatchEvent[] = [];
  const teamNames = getEffectiveTeamNames(state);

  const bump = (
    next: DebateMatchState,
    cue: AudioCue | null = next.pendingAudioCue
  ): DebateMatchState => ({
    ...next,
    revision: state.revision + 1,
    lastCommandId: command.commandId,
    recentCommandIds:
      command.source === 'SYSTEM'
        ? next.recentCommandIds
        : [...(next.recentCommandIds ?? []), command.commandId].slice(-24),
    lastCommandSource: command.source,
    pendingAudioCue: cue,
  });

  switch (command.type) {
    case 'START_ALLOCATION_SPIN': {
      if (state.matchStage !== 'SPINNER' || state.allocationState.status !== 'IDLE') {
        return { nextState: state, events: [] };
      }
      const winnerIdx: 0 | 1 =
        command.winnerOverride !== undefined ? command.winnerOverride : pickRandomBit();
      const t1 = state.config.team1Name.trim() || 'Tim 1';
      const t2 = state.config.team2Name.trim() || 'Tim 2';
      const proTeamName = winnerIdx === 0 ? t1 : t2;
      const kontraTeamName = winnerIdx === 0 ? t2 : t1;
      const next: DebateMatchState = {
        ...state,
        matchStatus: 'IN_PROGRESS',
        allocationState: {
          status: 'SPINNING',
          winnerIndex: winnerIdx,
          startedAtMs: nowMs,
          durationMs: ALLOCATION_SPIN_DURATION_MS,
          proTeamName,
          kontraTeamName,
        },
      };
      events.push(
        makeEvent('ALLOCATION_SPIN_STARTED', command.source, t.spinnerSpinningStatus, 0, nowMs)
      );
      return { nextState: bump(next, null), events };
    }

    case 'PROCEED_STAGE': {
      if (state.matchStage === 'SPINNER') {
        if (state.allocationState.status !== 'REVEALED') return { nextState: state, events: [] };
        const next = enterMotionStage(state, nowMs);
        events.push(makeEvent('STAGE_MOTION', command.source, t.motionStageTitle, 0, nowMs));
        return { nextState: bump(next, null), events };
      }
      if (state.matchStage === 'MOTION') {
        const next = enterCaseBuildingStage(state, nowMs);
        events.push(makeEvent('STAGE_CASE_BUILDING', command.source, t.caseBuildingTitle, 0, nowMs));
        return { nextState: bump(next, null), events };
      }
      if (state.matchStage === 'CASE_BUILDING') {
        const next = enterDebateStage(state, nowMs);
        events.push(makeEvent('STAGE_DEBATE', command.source, formatSessionLabel(next.sessions[0], state.language, getEffectiveTeamNames(next)), 0, nowMs));
        return { nextState: bump(next, null), events };
      }
      return { nextState: state, events: [] };
    }

    case 'PREV_STAGE': {
      if (state.matchStage === 'CASE_BUILDING') {
        const next = enterMotionStage(state, nowMs);
        events.push(makeEvent('STAGE_MOTION', command.source, t.motionStageTitle, 0, nowMs));
        return { nextState: bump(next, null), events };
      }
      if (state.matchStage === 'MOTION') {
        const next: DebateMatchState = {
          ...state,
          matchStage: 'SPINNER',
          timerState: {
            ...state.timerState,
            status: 'IDLE',
            startedAtMs: 0,
            pausedRemainingMs: 0,
            lastChangedAtMs: nowMs,
          },
        };
        events.push(makeEvent('STAGE_SPINNER', command.source, t.spinnerStageTitle, 0, nowMs));
        return { nextState: bump(next, null), events };
      }
      if (state.matchStage === 'DEBATE' && state.currentSessionIndex === 0 && state.config.motionType === 'impromptu') {
        const next = enterCaseBuildingStage(state, nowMs);
        events.push(makeEvent('STAGE_CASE_BUILDING', command.source, t.caseBuildingTitle, 0, nowMs));
        return { nextState: bump(next, null), events };
      }
      return { nextState: state, events: [] };
    }

    case 'SYNC_STAGE_AND_ALERTS': {
      if (state.matchStatus === 'COMPLETED') return { nextState: state, events: [] };

      // 1. Spinner 7s -> Stopped -> Revealed
      if (state.matchStage === 'SPINNER') {
        const alloc = state.allocationState;
        if (alloc.status === 'SPINNING' && nowMs >= alloc.startedAtMs + alloc.durationMs) {
          const next: DebateMatchState = {
            ...state,
            allocationState: { ...alloc, status: 'STOPPED' },
          };
          return { nextState: bump(next, null), events };
        }
        if (
          alloc.status === 'STOPPED' &&
          nowMs >= alloc.startedAtMs + alloc.durationMs + ALLOCATION_STOP_HOLD_MS
        ) {
          const next: DebateMatchState = {
            ...state,
            config: {
              ...state.config,
              teamProName: alloc.proTeamName,
              teamKontraName: alloc.kontraTeamName,
            },
            allocationState: { ...alloc, status: 'REVEALED' },
          };
          events.push(
            makeEvent(
              'ALLOCATION_REVEALED',
              'SYSTEM',
              `PRO: ${alloc.proTeamName} · KONTRA: ${alloc.kontraTeamName}`,
              0,
              nowMs
            )
          );
          return { nextState: bump(next, null), events };
        }
        return { nextState: state, events: [] };
      }

      // 2. Motion 45s silent completion
      if (state.matchStage === 'MOTION') {
        if (state.timerState.status === 'RUNNING' && getMainRemainingMs(state, nowMs) <= 0) {
          const next: DebateMatchState = {
            ...state,
            timerState: {
              ...state.timerState,
              status: 'FINISHED',
              pausedRemainingMs: 0,
              lastChangedAtMs: nowMs,
            },
          };
          return { nextState: bump(next, null), events };
        }
        return { nextState: state, events: [] };
      }

      // 3. Case Building threshold alerts & expiry
      if (state.matchStage === 'CASE_BUILDING') {
        if (state.timerState.status !== 'RUNNING') return { nextState: state, events: [] };
        const dur = state.timerState.initialDurationMs;
        const rem = getMainRemainingMs(state, nowMs);

        if (rem <= 0) {
          const cue: AudioCue = {
            cueId: `cue_${command.commandId}_cb_done`,
            kind: 'CASE_BUILDING_TIME_UP',
            issuedAtMs: nowMs,
            source: 'SYSTEM',
          };
          const next: DebateMatchState = {
            ...state,
            timerState: {
              ...state.timerState,
              status: 'FINISHED',
              pausedRemainingMs: 0,
              lastChangedAtMs: nowMs,
            },
          };
          events.push(makeEvent('CASE_BUILDING_TIME_UP', 'SYSTEM', t.statusTimeUp, 0, nowMs));
          return { nextState: bump(next, cue), events };
        }

        const fired = new Set(state.firedAlertIds);
        if (dur > 10 * 60_000) {
          if (rem <= 5 * 60_000 && !fired.has('cb_5m')) {
            fired.add('cb_10m');
            fired.add('cb_5m');
            const cue: AudioCue = {
              cueId: `cue_${command.commandId}_cb_5m`,
              kind: 'WARNING_2_BELLS',
              issuedAtMs: nowMs,
              source: 'SYSTEM',
            };
            return { nextState: bump({ ...state, firedAlertIds: [...fired] }, cue), events };
          }
          if (rem <= 10 * 60_000 && !fired.has('cb_10m')) {
            fired.add('cb_10m');
            const cue: AudioCue = {
              cueId: `cue_${command.commandId}_cb_10m`,
              kind: 'WARNING_1_BELL',
              issuedAtMs: nowMs,
              source: 'SYSTEM',
            };
            return { nextState: bump({ ...state, firedAlertIds: [...fired] }, cue), events };
          }
        } else if (dur > 5 * 60_000 && dur < 10 * 60_000) {
          if (rem <= 2 * 60_000 && !fired.has('cb_2m')) {
            fired.add('cb_5m');
            fired.add('cb_2m');
            const cue: AudioCue = {
              cueId: `cue_${command.commandId}_cb_2m`,
              kind: 'WARNING_2_BELLS',
              issuedAtMs: nowMs,
              source: 'SYSTEM',
            };
            return { nextState: bump({ ...state, firedAlertIds: [...fired] }, cue), events };
          }
          if (rem <= 5 * 60_000 && !fired.has('cb_5m')) {
            fired.add('cb_5m');
            const cue: AudioCue = {
              cueId: `cue_${command.commandId}_cb_5m`,
              kind: 'WARNING_1_BELL',
              issuedAtMs: nowMs,
              source: 'SYSTEM',
            };
            return { nextState: bump({ ...state, firedAlertIds: [...fired] }, cue), events };
          }
        }
        return { nextState: state, events: [] };
      }

      // 4. Debate Stage: Auto-resume after 1s POI completion + POI windows + Warning bells
      if (state.matchStage === 'DEBATE') {
        // Check 1-second automatic resume after POI ended at 0
        if (
          !state.poiState.active &&
          state.poiState.pendingAutoResumeAtMs > 0 &&
          nowMs >= state.poiState.pendingAutoResumeAtMs &&
          state.timerState.phase === 'MAIN' &&
          state.timerState.status === 'PAUSED'
        ) {
          const next: DebateMatchState = {
            ...state,
            poiState: {
              ...state.poiState,
              pendingAutoResumeAtMs: 0,
            },
            timerState: {
              ...state.timerState,
              status: 'RUNNING',
              startedAtMs: nowMs,
              lastChangedAtMs: nowMs,
            },
          };
          events.push(
            makeEvent('TIMER_AUTO_RESUMED_AFTER_POI', 'SYSTEM', t.resumeTimer, state.currentSessionIndex, nowMs)
          );
          return { nextState: bump(next, null), events };
        }

        if (state.timerState.phase !== 'MAIN' || state.timerState.status !== 'RUNNING' || state.poiState.active) {
          return { nextState: state, events: [] };
        }

        const totalMs = state.timerState.initialDurationMs;
        const remainingMs = getMainRemainingMs(state, nowMs);
        const elapsedMs = Math.max(0, totalMs - remainingMs);
        const fired = new Set(state.firedAlertIds);
        const poiSupported =
          isSessionPoiSupported(state.config, currentSession) &&
          isPoiWindowValid(totalMs, state.config.poiOpenAfterMs, state.config.poiCloseBeforeMs);

        // POI window close check (takes precedence over open)
        if (
          poiSupported &&
          !state.poiState.windowClosed &&
          state.config.poiCloseBeforeMs > 0 &&
          remainingMs > 0 &&
          remainingMs <= state.config.poiCloseBeforeMs
        ) {
          if (state.config.poiCloseBeforeMs === 60_000) {
            fired.add(`sp_${state.currentSessionIndex}_1m`);
          }
          const cue: AudioCue = {
            cueId: `cue_${command.commandId}_poi_close`,
            kind: 'POI_WINDOW_CLOSED',
            issuedAtMs: nowMs,
            source: 'SYSTEM',
          };
          const next: DebateMatchState = {
            ...state,
            firedAlertIds: [...fired],
            poiState: {
              ...state.poiState,
              pendingRequest: false,
              windowOpened: true,
              windowClosed: true,
            },
          };
          events.push(
            makeEvent('POI_WINDOW_CLOSED', 'SYSTEM', t.poiClosedTitle, state.currentSessionIndex, nowMs)
          );
          return { nextState: bump(next, cue), events };
        }

        // POI window open check
        if (
          poiSupported &&
          !state.poiState.windowOpened &&
          !state.poiState.windowClosed &&
          elapsedMs >= state.config.poiOpenAfterMs &&
          remainingMs > state.config.poiCloseBeforeMs
        ) {
          const cue: AudioCue = {
            cueId: `cue_${command.commandId}_poi_open`,
            kind: 'POI_WINDOW_OPENED',
            issuedAtMs: nowMs,
            source: 'SYSTEM',
          };
          const next: DebateMatchState = {
            ...state,
            poiState: {
              ...state.poiState,
              windowOpened: true,
            },
          };
          events.push(
            makeEvent('POI_WINDOW_OPENED', 'SYSTEM', t.poiOpenTitle, state.currentSessionIndex, nowMs)
          );
          return { nextState: bump(next, cue), events };
        }

        // Speaker 1/2/3 1-minute 2-bell warning (if not already covered by POI close at 1m)
        const warn1mKey = `sp_${state.currentSessionIndex}_1m`;
        if (
          currentSession &&
          (currentSession.role === 'SPEAKER_1' ||
            currentSession.role === 'SPEAKER_2' ||
            currentSession.role === 'SPEAKER_3') &&
          totalMs > 60_000 &&
          remainingMs > 0 &&
          remainingMs <= 60_000 &&
          !fired.has(warn1mKey)
        ) {
          fired.add(warn1mKey);
          const cue: AudioCue = {
            cueId: `cue_${command.commandId}_warn_1m`,
            kind: 'WARNING_2_BELLS',
            issuedAtMs: nowMs,
            source: 'SYSTEM',
          };
          return { nextState: bump({ ...state, firedAlertIds: [...fired] }, cue), events };
        }

        // Closing Statement 30-second 2-bell warning
        const warn30sKey = `sp_${state.currentSessionIndex}_30s`;
        if (
          currentSession &&
          currentSession.role === 'CLOSING' &&
          totalMs > 30_000 &&
          remainingMs > 0 &&
          remainingMs <= 30_000 &&
          !fired.has(warn30sKey)
        ) {
          fired.add(warn30sKey);
          const cue: AudioCue = {
            cueId: `cue_${command.commandId}_warn_30s`,
            kind: 'WARNING_2_BELLS',
            issuedAtMs: nowMs,
            source: 'SYSTEM',
          };
          return { nextState: bump({ ...state, firedAlertIds: [...fired] }, cue), events };
        }
      }

      return { nextState: state, events: [] };
    }

    case 'START_TIMER': {
      if (state.matchStage === 'SPINNER') {
        return applyCommand(
          state,
          { type: 'START_ALLOCATION_SPIN', commandId: command.commandId, source: command.source },
          nowMs
        );
      }
      if (state.matchStatus === 'COMPLETED') return { nextState: state, events: [] };
      if (state.poiState.active) return { nextState: state, events: [] };
      if (state.timerState.status === 'RUNNING') return { nextState: state, events: [] };

      if (state.timerState.phase === 'OVERTIME') {
        const next: DebateMatchState = {
          ...state,
          matchStatus: 'IN_PROGRESS',
          overtimeState: {
            ...state.overtimeState,
            paused: false,
            startedAtMs: nowMs,
          },
          timerState: {
            ...state.timerState,
            status: 'RUNNING',
            lastChangedAtMs: nowMs,
          },
        };
        events.push(makeEvent('OVERTIME_RESUMED', command.source, t.resumeOvertime, state.currentSessionIndex, nowMs));
        return { nextState: bump(next, null), events };
      }

      const canAutoOpenImmediately =
        state.matchStage === 'DEBATE' &&
        isSessionPoiSupported(state.config, currentSession) &&
        !state.poiState.windowOpened &&
        !state.poiState.windowClosed &&
        state.config.poiOpenAfterMs === 0 &&
        state.timerState.pausedRemainingMs > state.config.poiCloseBeforeMs &&
        isPoiWindowValid(
          state.timerState.initialDurationMs,
          state.config.poiOpenAfterMs,
          state.config.poiCloseBeforeMs
        );

      const immediateCue: AudioCue | null = canAutoOpenImmediately
        ? {
            cueId: `cue_${command.commandId}_poi_open`,
            kind: 'POI_WINDOW_OPENED',
            issuedAtMs: nowMs,
            source: 'SYSTEM',
          }
        : null;

      const next: DebateMatchState = {
        ...state,
        matchStatus: 'IN_PROGRESS',
        poiState: canAutoOpenImmediately
          ? { ...state.poiState, windowOpened: true, pendingAutoResumeAtMs: 0 }
          : { ...state.poiState, pendingAutoResumeAtMs: 0 },
        timerState: {
          ...state.timerState,
          status: 'RUNNING',
          startedAtMs: nowMs,
          pausedRemainingMs: state.timerState.pausedRemainingMs,
          lastChangedAtMs: nowMs,
        },
      };
      const label =
        state.matchStage === 'CASE_BUILDING'
          ? t.caseBuildingTitle
          : state.matchStage === 'MOTION'
          ? t.motionStageTitle
          : formatSessionLabel(currentSession, state.language, teamNames);
      events.push(makeEvent('TIMER_STARTED', command.source, `${t.startTimer} · ${label}`, state.currentSessionIndex, nowMs));
      if (canAutoOpenImmediately) {
        events.push(makeEvent('POI_WINDOW_OPENED', 'SYSTEM', t.poiOpenTitle, state.currentSessionIndex, nowMs));
      }
      return { nextState: bump(next, immediateCue), events };
    }

    case 'PAUSE_TIMER': {
      if (state.poiState.active) return { nextState: state, events: [] };
      if (state.timerState.phase === 'OVERTIME' && state.overtimeState.active && !state.overtimeState.paused) {
        const rem = getOvertimeRemainingMs(state, nowMs);
        const next: DebateMatchState = {
          ...state,
          overtimeState: {
            ...state.overtimeState,
            paused: true,
            pausedRemainingMs: rem,
          },
          timerState: {
            ...state.timerState,
            status: 'PAUSED',
            lastChangedAtMs: nowMs,
          },
        };
        events.push(makeEvent('OVERTIME_PAUSED', command.source, t.pauseOvertime, state.currentSessionIndex, nowMs));
        return { nextState: bump(next, null), events };
      }
      if (state.timerState.status !== 'RUNNING') return { nextState: state, events: [] };
      const pausedVal =
        state.timerState.phase === 'INTRO'
          ? getIntroElapsedMs(state, nowMs)
          : getMainRemainingMs(state, nowMs);

      const sessions =
        state.matchStage === 'DEBATE' && state.timerState.phase === 'MAIN'
          ? state.sessions.map((s, idx) =>
              idx === state.currentSessionIndex ? { ...s, lastPausedRemainingMs: pausedVal } : s
            )
          : state.sessions;

      const next: DebateMatchState = {
        ...state,
        sessions,
        timerState: {
          ...state.timerState,
          status: 'PAUSED',
          pausedRemainingMs: pausedVal,
          lastChangedAtMs: nowMs,
        },
      };
      events.push(makeEvent('TIMER_PAUSED', command.source, t.pauseTimer, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'RESUME_TIMER': {
      if (state.poiState.active) return { nextState: state, events: [] };
      if (state.timerState.phase === 'OVERTIME' && state.overtimeState.active && state.overtimeState.paused) {
        const next: DebateMatchState = {
          ...state,
          overtimeState: {
            ...state.overtimeState,
            paused: false,
            startedAtMs: nowMs,
          },
          timerState: {
            ...state.timerState,
            status: 'RUNNING',
            lastChangedAtMs: nowMs,
          },
        };
        events.push(makeEvent('OVERTIME_RESUMED', command.source, t.resumeOvertime, state.currentSessionIndex, nowMs));
        return { nextState: bump(next, null), events };
      }
      if (state.timerState.status !== 'PAUSED') return { nextState: state, events: [] };
      const next: DebateMatchState = {
        ...state,
        poiState: {
          ...state.poiState,
          noticeActive: false,
          noticeUntilMs: 0,
          pendingAutoResumeAtMs: 0,
        },
        timerState: {
          ...state.timerState,
          status: 'RUNNING',
          startedAtMs: nowMs,
          lastChangedAtMs: nowMs,
        },
      };
      events.push(makeEvent('TIMER_RESUMED', command.source, t.resumeTimer, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'RESET_TIMER':
    case 'RESTORE_INITIAL_DURATION': {
      if (state.matchStage === 'MOTION') {
        const next = enterMotionStage(state, nowMs);
        events.push(makeEvent('TIMER_RESET', command.source, t.resetTimer, 0, nowMs));
        return { nextState: bump(next, null), events };
      }
      if (state.matchStage === 'CASE_BUILDING') {
        const next: DebateMatchState = {
          ...enterCaseBuildingStage(state, nowMs),
          firedAlertIds: state.firedAlertIds.filter((id) => !id.startsWith('cb_')),
        };
        events.push(makeEvent('TIMER_RESET', command.source, t.resetTimer, 0, nowMs));
        return { nextState: bump(next, null), events };
      }
      if (state.matchStage === 'SPINNER') return { nextState: state, events: [] };

      const resetPrefix = `sp_${state.currentSessionIndex}_`;
      const nextBase = loadSessionIntoState(state, state.currentSessionIndex, nowMs, false);
      const next: DebateMatchState = {
        ...nextBase,
        firedAlertIds: state.firedAlertIds.filter((id) => !id.startsWith(resetPrefix)),
        sessions: nextBase.sessions.map((s, idx) =>
          idx === state.currentSessionIndex ? { ...s, lastPausedRemainingMs: null } : s
        ),
      };
      events.push(makeEvent('TIMER_RESET', command.source, t.resetTimer, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'STOP_MAIN_TIMER': {
      if (state.timerState.phase !== 'MAIN') return { nextState: state, events: [] };
      const sessions = finalizeCurrentSessionStats(state, nowMs, false);
      const next: DebateMatchState = {
        ...state,
        sessions,
        poiState: {
          ...state.poiState,
          active: false,
          pendingRequest: false,
          pendingAutoResumeAtMs: 0,
          noticeActive: false,
          windowClosed: true,
        },
        timerState: {
          ...state.timerState,
          status: 'FINISHED',
          pausedRemainingMs: 0,
          lastChangedAtMs: nowMs,
        },
      };
      events.push(makeEvent('TIMER_STOPPED', command.source, t.stopMainTimer, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'ADJUST_TIME': {
      if (state.timerState.phase === 'INTRO') return { nextState: state, events: [] };
      if (state.timerState.phase === 'OVERTIME') {
        const cur = getOvertimeRemainingMs(state, nowMs);
        const updated = Math.max(0, Math.min(600000, cur + command.deltaMs));
        const next: DebateMatchState = {
          ...state,
          overtimeState: {
            ...state.overtimeState,
            pausedRemainingMs: updated,
            startedAtMs: nowMs,
          },
          timerState: {
            ...state.timerState,
            lastChangedAtMs: nowMs,
          },
        };
        const label = command.deltaMs >= 0 ? t.addTime : t.subtractTime;
        events.push(
          makeEvent(
            command.deltaMs >= 0 ? 'TIME_ADDED' : 'TIME_SUBTRACTED',
            command.source,
            `${label} (${Math.round(command.deltaMs / 1000)}s)`,
            state.currentSessionIndex,
            nowMs
          )
        );
        return { nextState: bump(next, null), events };
      }

      const cur = getMainRemainingMs(state, nowMs);
      const updated = Math.max(0, Math.min(3600000, cur + command.deltaMs));
      if (updated <= 0) {
        if (state.matchStage === 'DEBATE') {
          const expired = transitionMainTimeExpired(state, command.commandId, nowMs);
          return { nextState: bump(expired.nextState, expired.cue), events: expired.events };
        }
        return {
          nextState: bump(
            {
              ...state,
              timerState: { ...state.timerState, status: 'FINISHED', pausedRemainingMs: 0, lastChangedAtMs: nowMs },
            },
            null
          ),
          events,
        };
      }

      const nextInitial = Math.max(state.timerState.initialDurationMs, updated);
      const elapsed = Math.max(0, nextInitial - updated);
      const windowClosed =
        updated <= state.config.poiCloseBeforeMs && state.config.poiCloseBeforeMs > 0
          ? state.poiState.windowClosed
          : false;
      const windowOpened = elapsed < state.config.poiOpenAfterMs ? false : state.poiState.windowOpened;

      const next: DebateMatchState = {
        ...state,
        poiState: {
          ...state.poiState,
          windowOpened,
          windowClosed,
        },
        timerState: {
          ...state.timerState,
          pausedRemainingMs: updated,
          startedAtMs: nowMs,
          initialDurationMs: nextInitial,
          lastChangedAtMs: nowMs,
        },
      };
      events.push(
        makeEvent(
          command.deltaMs >= 0 ? 'TIME_ADDED' : 'TIME_SUBTRACTED',
          command.source,
          `${command.deltaMs >= 0 ? t.addTime : t.subtractTime} (${Math.round(command.deltaMs / 1000)}s)`,
          state.currentSessionIndex,
          nowMs
        )
      );
      return { nextState: bump(next, null), events };
    }

    case 'SET_SESSION_DURATION': {
      const idx = Math.trunc(command.sessionIndex);
      const sess = state.sessions[idx];
      const dur = Math.round(command.durationMs);
      if (!sess || sess.completed || sess.skipped || sess.role === 'INTRO') {
        return { nextState: state, events: [] };
      }
      if (!Number.isFinite(dur) || dur < 10_000 || dur > 3_600_000 || dur === sess.initialDurationMs) {
        return { nextState: state, events: [] };
      }
      const delta = dur - sess.initialDurationMs;
      const isActiveMain =
        idx === state.currentSessionIndex &&
        state.matchStage === 'DEBATE' &&
        state.timerState.phase === 'MAIN';
      const evt = makeEvent(
        'SESSION_DURATION_CHANGED',
        command.source,
        `${t.sessionCounter} ${idx + 1}: ${formatClockMs(sess.initialDurationMs)} → ${formatClockMs(dur)}`,
        idx,
        nowMs
      );

      if (isActiveMain && state.timerState.status !== 'IDLE') {
        // Sesi berjalan/dijeda: geser sisa waktu sebesar selisih secara atomik (berbasis timestamp).
        const adjusted = applyCommand(
          state,
          { type: 'ADJUST_TIME', commandId: `${command.commandId}:adj`, source: command.source, deltaMs: delta },
          nowMs
        );
        const patched: DebateMatchState = {
          ...adjusted.nextState,
          sessions: adjusted.nextState.sessions.map((x) =>
            x.index === idx ? { ...x, initialDurationMs: dur } : x
          ),
          timerState: { ...adjusted.nextState.timerState, initialDurationMs: dur },
        };
        return { nextState: bump(patched, adjusted.nextState.pendingAudioCue), events: [evt, ...adjusted.events] };
      }

      const sessions = state.sessions.map((x) =>
        x.index === idx
          ? {
              ...x,
              initialDurationMs: dur,
              lastPausedRemainingMs:
                x.lastPausedRemainingMs === null ? null : Math.max(1000, x.lastPausedRemainingMs + delta),
            }
          : x
      );
      const timerState =
        isActiveMain && state.timerState.status === 'IDLE'
          ? { ...state.timerState, initialDurationMs: dur, pausedRemainingMs: dur, lastChangedAtMs: nowMs }
          : state.timerState;
      return { nextState: bump({ ...state, sessions, timerState }, null), events: [evt] };
    }

    case 'SET_REMAINING_TIME': {
      if (state.timerState.phase === 'INTRO') return { nextState: state, events: [] };
      const clamped = Math.max(0, Math.min(3600000, command.remainingMs));
      if (clamped <= 0) {
        if (state.matchStage === 'DEBATE') {
          const expired = transitionMainTimeExpired(state, command.commandId, nowMs);
          return { nextState: bump(expired.nextState, expired.cue), events: expired.events };
        }
        return {
          nextState: bump(
            {
              ...state,
              timerState: { ...state.timerState, status: 'FINISHED', pausedRemainingMs: 0, lastChangedAtMs: nowMs },
            },
            null
          ),
          events,
        };
      }

      const nextInitial = Math.max(state.timerState.initialDurationMs, clamped);
      const elapsed = Math.max(0, nextInitial - clamped);
      const windowClosed =
        state.config.poiCloseBeforeMs > 0 && clamped <= state.config.poiCloseBeforeMs;
      const windowOpened = elapsed >= state.config.poiOpenAfterMs;

      const next: DebateMatchState = {
        ...state,
        overtimeState: {
          ...state.overtimeState,
          active: false,
          paused: false,
        },
        poiState: {
          ...state.poiState,
          windowOpened,
          windowClosed,
        },
        timerState: {
          ...state.timerState,
          phase: state.matchStage === 'DEBATE' ? 'MAIN' : state.timerState.phase,
          status: state.timerState.status === 'FINISHED' ? 'PAUSED' : state.timerState.status,
          pausedRemainingMs: clamped,
          startedAtMs: nowMs,
          initialDurationMs: nextInitial,
          lastChangedAtMs: nowMs,
        },
      };
      events.push(
        makeEvent(
          'TIME_SET',
          command.source,
          `${t.setRemainingTime}: ${formatClockMs(clamped)}`,
          state.currentSessionIndex,
          nowMs
        )
      );
      return { nextState: bump(next, null), events };
    }

    case 'SYNC_POI_WINDOW': {
      return applyCommand(
        state,
        { type: 'SYNC_STAGE_AND_ALERTS', commandId: command.commandId, source: command.source },
        nowMs
      );
    }

    case 'START_POI': {
      const avail = getPoiAvailability(state, nowMs);
      if (avail !== 'OPEN') return { nextState: state, events: [] };

      // Two-step confirmation mode when KONFIRMASI INTERUPSI is ON
      if (state.config.poiConfirmationEnabled) {
        const next: DebateMatchState = {
          ...state,
          poiState: {
            ...state.poiState,
            pendingRequest: true,
          },
        };
        events.push(makeEvent('POI_REQUESTED', command.source, t.poiPendingTitle, state.currentSessionIndex, nowMs));
        return { nextState: bump(next, null), events };
      }

      // Immediate accept when KONFIRMASI INTERUPSI is OFF: pause main timer, start POI timer, consume quota, silent accept
      const mainRem = getMainRemainingMs(state, nowMs);
      const sessions = state.sessions.map((s, idx) =>
        idx === state.currentSessionIndex
          ? { ...s, poiCount: s.poiCount + 1, lastPausedRemainingMs: mainRem }
          : s
      );
      const next: DebateMatchState = {
        ...state,
        sessions,
        timerState: {
          ...state.timerState,
          status: 'PAUSED',
          pausedRemainingMs: mainRem,
          lastChangedAtMs: nowMs,
        },
        poiState: {
          ...state.poiState,
          active: true,
          pendingRequest: false,
          pendingAutoResumeAtMs: 0,
          durationMs: state.config.poiDurationMs,
          startedAtMs: nowMs,
          pausedRemainingMs: state.config.poiDurationMs,
          noticeActive: false,
          noticeUntilMs: 0,
          windowOpened: true,
        },
      };
      events.push(makeEvent('POI_STARTED', command.source, t.startPoi, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'ACCEPT_POI': {
      if (!state.poiState.pendingRequest) return { nextState: state, events: [] };
      const avail = getPoiAvailability(state, nowMs);
      if (avail !== 'PENDING_CONFIRMATION') return { nextState: state, events: [] };

      const mainRem = getMainRemainingMs(state, nowMs);
      const sessions = state.sessions.map((s, idx) =>
        idx === state.currentSessionIndex
          ? { ...s, poiCount: s.poiCount + 1, lastPausedRemainingMs: mainRem }
          : s
      );
      const next: DebateMatchState = {
        ...state,
        sessions,
        timerState: {
          ...state.timerState,
          status: 'PAUSED',
          pausedRemainingMs: mainRem,
          lastChangedAtMs: nowMs,
        },
        poiState: {
          ...state.poiState,
          active: true,
          pendingRequest: false,
          pendingAutoResumeAtMs: 0,
          durationMs: state.config.poiDurationMs,
          startedAtMs: nowMs,
          pausedRemainingMs: state.config.poiDurationMs,
          noticeActive: false,
          noticeUntilMs: 0,
          windowOpened: true,
        },
      };
      events.push(makeEvent('POI_ACCEPTED', command.source, t.acceptPoi, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'REJECT_POI': {
      if (!state.poiState.pendingRequest) return { nextState: state, events: [] };
      const next: DebateMatchState = {
        ...state,
        poiState: {
          ...state.poiState,
          pendingRequest: false,
        },
      };
      events.push(makeEvent('POI_REJECTED', command.source, t.declinePoi, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'END_POI': {
      if (!state.poiState.active) return { nextState: state, events: [] };

      if (state.timerState.phase === 'MAIN' && getMainRemainingMs(state, nowMs) <= 0) {
        const expired = transitionMainTimeExpired(state, command.commandId, nowMs);
        return { nextState: bump(expired.nextState, expired.cue), events: expired.events };
      }

      const mainRem = getMainRemainingMs(state, nowMs);
      const enteredCloseZone =
        state.config.poiCloseBeforeMs > 0 && mainRem <= state.config.poiCloseBeforeMs;

      if (command.automatic) {
        // Automatic POI completion at 0: special bell + "Habis.", and exact 1-second delayed auto-resume
        const cue: AudioCue = {
          cueId: `cue_${command.commandId}`,
          kind: 'POI_ENDED_AUTO',
          issuedAtMs: nowMs,
          source: 'SYSTEM',
        };
        const next: DebateMatchState = {
          ...state,
          poiState: {
            ...state.poiState,
            active: false,
            pendingRequest: false,
            pendingAutoResumeAtMs: nowMs + POI_AUTO_RESUME_DELAY_MS,
            startedAtMs: 0,
            pausedRemainingMs: state.config.poiDurationMs,
            windowClosed: state.poiState.windowClosed || enteredCloseZone,
          },
          timerState: {
            ...state.timerState,
            status: 'PAUSED',
            lastChangedAtMs: nowMs,
          },
        };
        events.push(makeEvent('POI_AUTO_ENDED', 'SYSTEM', t.endPoi, state.currentSessionIndex, nowMs));
        return { nextState: bump(next, cue), events };
      }

      // Manual AKHIRI INTERUPSI: immediate silent resume, NO bell, NO knock, NO voice
      const next: DebateMatchState = {
        ...state,
        poiState: {
          ...state.poiState,
          active: false,
          pendingRequest: false,
          pendingAutoResumeAtMs: 0,
          startedAtMs: 0,
          pausedRemainingMs: state.config.poiDurationMs,
          windowClosed: state.poiState.windowClosed || enteredCloseZone,
        },
        timerState: {
          ...state.timerState,
          status: 'RUNNING',
          startedAtMs: nowMs,
          lastChangedAtMs: nowMs,
        },
      };
      events.push(makeEvent('POI_ENDED', command.source, t.endPoi, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'POI_UNAVAILABLE': {
      const avail = getPoiAvailability(state, nowMs);
      if (avail !== 'BEFORE_OPEN') return { nextState: state, events: [] };

      const wasRunning = state.timerState.status === 'RUNNING';
      const mainRem = getMainRemainingMs(state, nowMs);
      const cue: AudioCue = {
        cueId: `cue_${command.commandId}`,
        kind: 'POI_UNAVAILABLE',
        issuedAtMs: nowMs,
        source: command.source,
      };
      const next: DebateMatchState = {
        ...state,
        timerState: {
          ...state.timerState,
          status: wasRunning ? 'PAUSED' : state.timerState.status,
          pausedRemainingMs: mainRem,
          lastChangedAtMs: nowMs,
        },
        poiState: {
          ...state.poiState,
          noticeActive: wasRunning,
          noticeUntilMs: wasRunning ? nowMs + 4500 : 0,
        },
      };
      events.push(
        makeEvent('POI_UNAVAILABLE', command.source, t.poiUnavailableNotice, state.currentSessionIndex, nowMs)
      );
      return { nextState: bump(next, cue), events };
    }

    case 'POI_UNAVAILABLE_COMPLETE': {
      if (!state.poiState.noticeActive) return { nextState: state, events: [] };
      const next: DebateMatchState = {
        ...state,
        poiState: {
          ...state.poiState,
          noticeActive: false,
          noticeUntilMs: 0,
        },
        timerState: {
          ...state.timerState,
          status: state.timerState.status === 'PAUSED' ? 'RUNNING' : state.timerState.status,
          startedAtMs: nowMs,
          lastChangedAtMs: nowMs,
        },
      };
      return { nextState: bump(next, null), events };
    }

    case 'PAUSE_OVERTIME': {
      if (!state.overtimeState.active || state.overtimeState.paused) return { nextState: state, events: [] };
      const rem = getOvertimeRemainingMs(state, nowMs);
      const next: DebateMatchState = {
        ...state,
        overtimeState: {
          ...state.overtimeState,
          paused: true,
          pausedRemainingMs: rem,
        },
        timerState: {
          ...state.timerState,
          status: 'PAUSED',
          lastChangedAtMs: nowMs,
        },
      };
      events.push(makeEvent('OVERTIME_PAUSED', command.source, t.pauseOvertime, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'RESUME_OVERTIME': {
      if (!state.overtimeState.active || !state.overtimeState.paused) return { nextState: state, events: [] };
      const next: DebateMatchState = {
        ...state,
        overtimeState: {
          ...state.overtimeState,
          paused: false,
          startedAtMs: nowMs,
        },
        timerState: {
          ...state.timerState,
          status: 'RUNNING',
          lastChangedAtMs: nowMs,
        },
      };
      events.push(makeEvent('OVERTIME_RESUMED', command.source, t.resumeOvertime, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'STOP_OVERTIME': {
      if (!state.overtimeState.active) return { nextState: state, events: [] };
      const sessions = finalizeCurrentSessionStats(state, nowMs, true);
      const isFinalClosingPro = isClosingProSession(currentSession);
      const cue: AudioCue = {
        cueId: `cue_${command.commandId}`,
        kind: isFinalClosingPro ? 'FINAL_TIME_UP' : 'OVERTIME_ENDED',
        issuedAtMs: nowMs,
        source: command.source,
      };
      const next: DebateMatchState = {
        ...state,
        sessions,
        matchStatus: isFinalClosingPro ? 'COMPLETED' : state.matchStatus,
        overtimeState: {
          ...state.overtimeState,
          active: false,
          paused: false,
          pausedRemainingMs: 0,
        },
        timerState: {
          ...state.timerState,
          status: 'FINISHED',
          lastChangedAtMs: nowMs,
        },
      };
      events.push(makeEvent('OVERTIME_STOPPED', command.source, t.stopOvertime, state.currentSessionIndex, nowMs));
      if (isFinalClosingPro) {
        events.push(makeEvent('MATCH_COMPLETED', 'SYSTEM', t.statusCompleted, state.currentSessionIndex, nowMs));
      }
      return { nextState: bump(next, cue), events };
    }

    case 'SET_OVERTIME_REMAINING': {
      const clamped = Math.max(0, Math.min(600000, command.remainingMs));
      const next: DebateMatchState = {
        ...state,
        overtimeState: {
          ...state.overtimeState,
          active: true,
          durationMs: Math.max(state.overtimeState.durationMs, clamped),
          pausedRemainingMs: clamped,
          startedAtMs: nowMs,
        },
        timerState: {
          ...state.timerState,
          phase: 'OVERTIME',
          status: state.overtimeState.paused ? 'PAUSED' : 'RUNNING',
          lastChangedAtMs: nowMs,
        },
      };
      events.push(
        makeEvent(
          'OVERTIME_SET',
          command.source,
          `${t.setOvertimeRemaining}: ${formatClockMs(clamped)}`,
          state.currentSessionIndex,
          nowMs
        )
      );
      return { nextState: bump(next, null), events };
    }

    case 'TICK_EXPIRE': {
      if (state.matchStage !== 'DEBATE') {
        return applyCommand(
          state,
          { type: 'SYNC_STAGE_AND_ALERTS', commandId: command.commandId, source: command.source },
          nowMs
        );
      }

      if (
        state.timerState.phase === 'MAIN' &&
        state.timerState.status !== 'FINISHED' &&
        (state.timerState.status === 'RUNNING' || state.poiState.active) &&
        getMainRemainingMs(state, nowMs) <= 0
      ) {
        const expired = transitionMainTimeExpired(state, command.commandId, nowMs);
        return { nextState: bump(expired.nextState, expired.cue), events: expired.events };
      }

      if (state.poiState.active && getPoiRemainingMs(state, nowMs) <= 0) {
        return applyCommand(
          state,
          { type: 'END_POI', commandId: command.commandId, source: 'SYSTEM', automatic: true },
          nowMs
        );
      }

      if (
        state.timerState.phase === 'OVERTIME' &&
        state.overtimeState.active &&
        !state.overtimeState.paused &&
        getOvertimeRemainingMs(state, nowMs) <= 0
      ) {
        const sessions = finalizeCurrentSessionStats(state, nowMs, true);
        const isFinalClosingPro = isClosingProSession(currentSession);
        const cue: AudioCue = {
          cueId: `cue_${command.commandId}`,
          kind: isFinalClosingPro ? 'FINAL_TIME_UP' : 'OVERTIME_ENDED',
          issuedAtMs: nowMs,
          source: 'SYSTEM',
        };
        const next: DebateMatchState = {
          ...state,
          sessions,
          matchStatus: isFinalClosingPro ? 'COMPLETED' : state.matchStatus,
          overtimeState: {
            ...state.overtimeState,
            active: false,
            paused: false,
            pausedRemainingMs: 0,
          },
          timerState: {
            ...state.timerState,
            status: 'FINISHED',
            pausedRemainingMs: 0,
            lastChangedAtMs: nowMs,
          },
        };
        events.push(makeEvent('OVERTIME_ENDED', 'SYSTEM', t.statusTimeUp, state.currentSessionIndex, nowMs));
        if (isFinalClosingPro) {
          events.push(makeEvent('MATCH_COMPLETED', 'SYSTEM', t.statusCompleted, state.currentSessionIndex, nowMs));
        }
        return { nextState: bump(next, cue), events };
      }

      return { nextState: state, events: [] };
    }

    case 'NEXT_SESSION': {
      if (state.matchStage !== 'DEBATE') {
        return applyCommand(
          state,
          { type: 'PROCEED_STAGE', commandId: command.commandId, source: command.source },
          nowMs
        );
      }

      const sessions = finalizeCurrentSessionStats(state, nowMs, true);
      if (state.currentSessionIndex >= state.sessions.length - 1) {
        const cue: AudioCue = {
          cueId: `cue_${command.commandId}`,
          kind: 'DEBATE_CONCLUDED',
          issuedAtMs: nowMs,
          source: command.source,
        };
        const next: DebateMatchState = {
          ...state,
          sessions,
          matchStatus: 'COMPLETED',
          poiState: {
            ...state.poiState,
            active: false,
            pendingRequest: false,
            pendingAutoResumeAtMs: 0,
            noticeActive: false,
          },
          overtimeState: { ...state.overtimeState, active: false, paused: false },
          timerState: { ...state.timerState, status: 'FINISHED', lastChangedAtMs: nowMs },
        };
        events.push(makeEvent('MATCH_COMPLETED', command.source, t.statusCompleted, state.currentSessionIndex, nowMs));
        return { nextState: bump(next, cue), events };
      }
      const next = loadSessionIntoState({ ...state, sessions }, state.currentSessionIndex + 1, nowMs, false);
      const nextSession = next.sessions[next.currentSessionIndex];
      events.push(
        makeEvent(
          'SESSION_CHANGED',
          command.source,
          formatSessionLabel(nextSession, state.language, teamNames),
          next.currentSessionIndex,
          nowMs
        )
      );
      return { nextState: bump(next, null), events };
    }

    case 'PREV_SESSION': {
      if (state.matchStage !== 'DEBATE') {
        return applyCommand(
          state,
          { type: 'PREV_STAGE', commandId: command.commandId, source: command.source },
          nowMs
        );
      }
      if (state.currentSessionIndex <= 0) {
        if (state.config.motionType === 'impromptu') {
          return applyCommand(
            state,
            { type: 'PREV_STAGE', commandId: command.commandId, source: command.source },
            nowMs
          );
        }
        return { nextState: state, events: [] };
      }
      const next = loadSessionIntoState(state, state.currentSessionIndex - 1, nowMs, true);
      const prevSession = next.sessions[next.currentSessionIndex];
      events.push(
        makeEvent(
          'SESSION_CHANGED',
          command.source,
          formatSessionLabel(prevSession, state.language, teamNames),
          next.currentSessionIndex,
          nowMs
        )
      );
      return { nextState: bump(next, null), events };
    }

    case 'SELECT_SESSION': {
      const next = loadSessionIntoState(state, command.sessionIndex, nowMs, true);
      const target = next.sessions[next.currentSessionIndex];
      events.push(
        makeEvent(
          'SESSION_SELECTED',
          command.source,
          formatSessionLabel(target, state.language, teamNames),
          next.currentSessionIndex,
          nowMs
        )
      );
      return { nextState: bump(next, null), events };
    }

    case 'SKIP_SESSION': {
      const sessions = state.sessions.map((s, idx) =>
        idx === state.currentSessionIndex ? { ...s, skipped: true } : s
      );
      if (state.currentSessionIndex >= state.sessions.length - 1) {
        const cue: AudioCue = {
          cueId: `cue_${command.commandId}`,
          kind: 'DEBATE_CONCLUDED',
          issuedAtMs: nowMs,
          source: command.source,
        };
        const next: DebateMatchState = {
          ...state,
          sessions,
          matchStatus: 'COMPLETED',
          timerState: { ...state.timerState, status: 'FINISHED', lastChangedAtMs: nowMs },
        };
        events.push(makeEvent('SESSION_SKIPPED', command.source, t.skipSession, state.currentSessionIndex, nowMs));
        events.push(makeEvent('MATCH_COMPLETED', command.source, t.statusCompleted, state.currentSessionIndex, nowMs));
        return { nextState: bump(next, cue), events };
      }
      const next = loadSessionIntoState({ ...state, sessions }, state.currentSessionIndex + 1, nowMs, false);
      events.push(makeEvent('SESSION_SKIPPED', command.source, t.skipSession, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'REPEAT_SESSION': {
      const resetPrefix = `sp_${state.currentSessionIndex}_`;
      const sessions = state.sessions.map((s, idx) =>
        idx === state.currentSessionIndex
          ? {
              ...s,
              actualElapsedMs: 0,
              lastPausedRemainingMs: null,
              poiCount: 0,
              overtimeUsedMs: 0,
              completed: false,
              skipped: false,
            }
          : s
      );
      const nextBase = loadSessionIntoState({ ...state, sessions }, state.currentSessionIndex, nowMs, false);
      const next: DebateMatchState = {
        ...nextBase,
        firedAlertIds: state.firedAlertIds.filter((id) => !id.startsWith(resetPrefix)),
      };
      events.push(makeEvent('SESSION_REPEATED', command.source, t.repeatSession, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'RETURN_TO_ACTIVE_SESSION': {
      const firstIncomplete = state.sessions.findIndex((s) => !s.completed && !s.skipped);
      const targetIdx = firstIncomplete >= 0 ? firstIncomplete : state.currentSessionIndex;
      const next = loadSessionIntoState(state, targetIdx, nowMs, true);
      events.push(
        makeEvent('RETURN_ACTIVE_SESSION', command.source, t.returnToActiveSession, targetIdx, nowMs)
      );
      return { nextState: bump(next, null), events };
    }

    case 'UPDATE_CONFIG': {
      const newCfg = command.config;
      const getDurationForRole = (role: DebateSession['role']): number => {
        switch (role) {
          case 'INTRO':
            return 0;
          case 'SPEAKER_1':
            return newCfg.speaker1Ms;
          case 'SPEAKER_2':
            return newCfg.speaker2Ms;
          case 'SPEAKER_3':
            return newCfg.speaker3Ms;
          case 'CLOSING':
            return newCfg.closingMs;
        }
      };

      const sessions = state.sessions.map((s, idx) => {
        if (idx < state.currentSessionIndex) return s;
        if (idx === state.currentSessionIndex && !command.applyToCurrentSession) return s;
        return { ...s, initialDurationMs: getDurationForRole(s.role) };
      });

      let timerState = state.timerState;
      if (state.matchStage === 'DEBATE' && command.applyToCurrentSession && currentSession.role !== 'INTRO') {
        const newDur = getDurationForRole(currentSession.role);
        const curRem = getMainRemainingMs(state, nowMs);
        const alreadyElapsed = Math.max(0, state.timerState.initialDurationMs - curRem);
        const nextRem = Math.max(0, newDur - alreadyElapsed);
        timerState = {
          ...state.timerState,
          initialDurationMs: newDur,
          pausedRemainingMs: state.timerState.status === 'IDLE' ? newDur : nextRem,
          startedAtMs: nowMs,
          lastChangedAtMs: nowMs,
        };
      }

      const next: DebateMatchState = {
        ...state,
        config: newCfg,
        sessions,
        timerState,
        poiState: {
          ...state.poiState,
          durationMs: newCfg.poiDurationMs,
        },
        overtimeState: {
          ...state.overtimeState,
          enabled: newCfg.overtimeEnabled,
          durationMs: newCfg.overtimeDurationMs,
        },
      };
      events.push(makeEvent('CONFIG_UPDATED', command.source, t.menuSettings, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'UPDATE_BELL_CONFIG': {
      const next: DebateMatchState = {
        ...state,
        bellConfig: {
          ...command.bellConfig,
          poiBuzzerEnabled: command.bellConfig.poiBuzzerEnabled ?? state.bellConfig.poiBuzzerEnabled,
        },
      };
      events.push(makeEvent('BELL_UPDATED', command.source, t.sectionBell, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'UPDATE_VOICE_CONFIG': {
      const next: DebateMatchState = { ...state, voiceConfig: command.voiceConfig };
      events.push(makeEvent('VOICE_UPDATED', command.source, t.sectionVoice, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'SET_LANGUAGE': {
      const next: DebateMatchState = { ...state, language: command.language };
      events.push(makeEvent('LANGUAGE_UPDATED', command.source, command.language.toUpperCase(), state.currentSessionIndex, nowMs));
      return { nextState: bump(next, null), events };
    }

    case 'END_MATCH': {
      const sessions = finalizeCurrentSessionStats(state, nowMs, true);
      const cue: AudioCue = {
        cueId: `cue_${command.commandId}`,
        kind: 'DEBATE_CONCLUDED',
        issuedAtMs: nowMs,
        source: command.source,
      };
      const next: DebateMatchState = {
        ...state,
        sessions,
        matchStatus: 'COMPLETED',
        poiState: {
          ...state.poiState,
          active: false,
          pendingRequest: false,
          pendingAutoResumeAtMs: 0,
          noticeActive: false,
        },
        overtimeState: { ...state.overtimeState, active: false, paused: false },
        timerState: { ...state.timerState, status: 'FINISHED', lastChangedAtMs: nowMs },
      };
      events.push(makeEvent('MATCH_ENDED_MANUALLY', command.source, t.endMatchManual, state.currentSessionIndex, nowMs));
      return { nextState: bump(next, cue), events };
    }

    case 'CANCEL_MATCH': {
      if (state.matchStatus === 'COMPLETED') return { nextState: state, events: [] };
      const next: DebateMatchState = {
        ...state,
        matchStatus: 'CANCELLED',
        poiState: {
          ...state.poiState,
          active: false,
          pendingRequest: false,
          pendingAutoResumeAtMs: 0,
          noticeActive: false,
        },
        overtimeState: { ...state.overtimeState, active: false, paused: false },
        timerState: {
          ...state.timerState,
          status: 'IDLE',
          pausedRemainingMs: getMainRemainingMs(state, nowMs),
          lastChangedAtMs: nowMs,
        },
      };
      events.push(
        makeEvent('MATCH_CANCELLED', command.source, t.cancelMatchAction, state.currentSessionIndex, nowMs)
      );
      return { nextState: bump(next, null), events };
    }

    case 'REMATCH':
    case 'RESTART_MATCH': {
      const preservedConfig: MatchConfig =
        state.config.motionType === 'impromptu'
          ? { ...state.config, teamProName: '', teamKontraName: '' }
          : state.config;
      const fresh = createInitialMatchState({
        language: state.language,
        config: preservedConfig,
        bellConfig: state.bellConfig,
        voiceConfig: state.voiceConfig,
        sessionId: state.sessionId,
        sessionToken: state.sessionToken,
        nowMs,
      });
      const next: DebateMatchState = {
        ...fresh,
        monitorConnectedAtMs: state.monitorConnectedAtMs,
        remoteConnectedAtMs: state.remoteConnectedAtMs,
      };
      events.push(
        makeEvent(
          command.type === 'REMATCH' ? 'MATCH_REMATCH' : 'MATCH_RESTARTED',
          command.source,
          command.type === 'REMATCH' ? t.summaryRematch : t.restartMatch,
          0,
          nowMs
        )
      );
      return { nextState: bump(next, null), events };
    }
  }
}


// ---------------------------------------------------------------------------
// Statistik langsung — diturunkan dari data sesi nyata, tidak disimpan terpisah.
// ---------------------------------------------------------------------------
export interface LiveMatchStats {
  totalSessions: number;
  completedSessions: number;
  skippedSessions: number;
  remainingSessions: number;
  poiReceivedPro: number;
  poiReceivedKontra: number;
}

export function getLiveStats(state: DebateMatchState): LiveMatchStats {
  const total = state.sessions.length;
  const done = state.sessions.filter((s) => s.completed && !s.skipped).length;
  const skipped = state.sessions.filter((s) => s.skipped).length;
  // Sisa = sesi yang belum selesai dan tidak dilewati (termasuk sesi yang sedang aktif).
  const remaining = state.sessions.filter((s) => !s.completed && !s.skipped).length;
  // Interupsi diterima oleh tim yang SEDANG berbicara pada sesi tersebut.
  let proPoi = 0;
  let kontraPoi = 0;
  for (const s of state.sessions) {
    if (s.team === 'PRO') proPoi += s.poiCount;
    else kontraPoi += s.poiCount;
  }
  return {
    totalSessions: total,
    completedSessions: done,
    skippedSessions: skipped,
    remainingSessions: remaining,
    poiReceivedPro: proPoi,
    poiReceivedKontra: kontraPoi,
  };
}

// ---------------------------------------------------------------------------
// Validasi durasi & interupsi untuk menu Atur Waktu / Pengaturan.
// ---------------------------------------------------------------------------
export type ConfigTimingError =
  | 'SPEAKER_DURATION_RANGE'
  | 'CLOSING_DURATION_RANGE'
  | 'CASE_BUILDING_RANGE'
  | 'POI_DURATION_RANGE'
  | 'POI_WINDOW_INVALID'
  | 'POI_NO_SPEAKER'
  | 'OVERTIME_RANGE';

export function validateConfigTiming(config: MatchConfig): ConfigTimingError[] {
  const errors: ConfigTimingError[] = [];
  const inRange = (v: number, min: number, max: number) =>
    Number.isFinite(v) && v >= min && v <= max;
  if (
    ![config.speaker1Ms, config.speaker2Ms, config.speaker3Ms].every((v) =>
      inRange(v, 10_000, 3_600_000)
    )
  ) {
    errors.push('SPEAKER_DURATION_RANGE');
  }
  if (!inRange(config.closingMs, 10_000, 3_600_000)) errors.push('CLOSING_DURATION_RANGE');
  if (!inRange(config.caseBuildingDurationMs, 10_000, 3_600_000)) errors.push('CASE_BUILDING_RANGE');
  if (config.poiEnabled) {
    if (!inRange(config.poiDurationMs, 5_000, 300_000)) errors.push('POI_DURATION_RANGE');
    if (config.poiAllowedSpeakers.length === 0) errors.push('POI_NO_SPEAKER');
    const speakers = [
      [1, config.speaker1Ms],
      [2, config.speaker2Ms],
      [3, config.speaker3Ms],
    ] as const;
    const bad = speakers.some(
      ([n, ms]) =>
        config.poiAllowedSpeakers.includes(n) &&
        !isPoiWindowValid(ms, config.poiOpenAfterMs, config.poiCloseBeforeMs)
    );
    if (bad) errors.push('POI_WINDOW_INVALID');
  }
  if (config.overtimeEnabled && !inRange(config.overtimeDurationMs, 5_000, 600_000)) {
    errors.push('OVERTIME_RANGE');
  }
  return errors;
}
