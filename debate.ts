export type DebateLanguage = 'id' | 'en';
export type ThemeMode = 'dark' | 'light';
export type DeviceCategory = 'mobile' | 'tablet' | 'computer';
export type MobileLayoutMode = 'fullscreen' | 'split';
export type MobileOrientation = 'portrait' | 'landscape';
export type MobileLayoutStyle = 'mobile' | 'desktop-style';
export type MonitorDisplayMode = 'normal' | 'fullscreen';
export type CommandSource = 'MONITOR' | 'REMOTE' | 'SYSTEM';

export type AppScreen =
  | 'loading'
  | 'welcome'
  | 'device'
  | 'mobile-setup'
  | 'language'
  | 'setup'
  | 'monitor'
  | 'remote'
  | 'summary';

export type MotionType = 'prepared' | 'impromptu';
export type MatchStage = 'SPINNER' | 'MOTION' | 'CASE_BUILDING' | 'DEBATE';
export type AllocationStatus = 'IDLE' | 'SPINNING' | 'STOPPED' | 'REVEALED';

export type TeamSide = 'PRO' | 'KONTRA';
export type SpeakerRole = 'INTRO' | 'SPEAKER_1' | 'SPEAKER_2' | 'SPEAKER_3' | 'CLOSING';

export type TimerStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'FINISHED';
export type TimerPhase = 'INTRO' | 'MAIN' | 'OVERTIME' | 'MOTION' | 'CASE_BUILDING';
export type MatchStatus = 'READY' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type CommandDeliveryStatus = 'TERKIRIM' | 'DITERIMA' | 'BERHASIL' | 'GAGAL';

export interface CommandRecord {
  commandId: string;
  type: string;
  source: CommandSource;
  status: CommandDeliveryStatus;
  createdAtMs: number;
  updatedAtMs: number;
  /** Revisi state otoritatif setelah perintah diterapkan di server (diketahui saat DITERIMA). */
  resultRevision?: number;
  reason?: string;
}

export interface DeviceAck {
  revision: number;
  atMs: number;
  /** Salinan recentCommandIds dari state yang SUDAH diterapkan perangkat ini. */
  recent?: string[];
}
export type PoiAvailability =
  | 'DISABLED'
  | 'BEFORE_OPEN'
  | 'OPEN'
  | 'PENDING_CONFIRMATION'
  | 'ACTIVE'
  | 'QUOTA_EXHAUSTED'
  | 'CLOSED';

export type SessionCompletionStatus =
  | 'SELESAI_NORMAL'
  | 'DIHABISKAN'
  | 'MENGGUNAKAN_WAKTU_TAMBAHAN'
  | 'DILEWATI';

export type BellSoundType = 'electronic' | 'gavel';
export type VoiceProfileId = 'formal_classic' | 'crisp_alto' | 'deep_baritone';

export type AudioCueKind =
  | 'POI_WINDOW_OPENED'
  | 'POI_STARTED'
  | 'POI_WINDOW_CLOSED'
  | 'POI_ENDED'
  | 'POI_ENDED_AUTO'
  | 'POI_UNAVAILABLE'
  | 'OVERTIME_STARTED'
  | 'WARNING_1_BELL'
  | 'WARNING_2_BELLS'
  | 'CASE_BUILDING_TIME_UP'
  | 'TIME_UP'
  | 'OVERTIME_ENDED'
  | 'FINAL_TIME_UP'
  | 'DEBATE_CONCLUDED';

export interface MatchConfig {
  motionType: MotionType;
  team1Name: string;
  team2Name: string;
  teamProName: string;
  teamKontraName: string;
  motionTextEnabled: boolean;
  motionText: string;
  caseBuildingDurationMs: number;
  includeTeamIntro: boolean;
  speaker1Ms: number;
  speaker2Ms: number;
  speaker3Ms: number;
  closingMs: number;
  poiEnabled: boolean;
  poiConfirmationEnabled: boolean;
  poiDurationMs: number;
  poiOpenAfterMs: number;
  poiCloseBeforeMs: number;
  poiAllowedSpeakers: number[]; // e.g., [2, 3] or [1, 2, 3]
  poiQuota1: number; // 0 = Bebas/Unlimited, 1..5 = Max limit
  poiQuota2: number;
  poiQuota3: number;
  overtimeEnabled: boolean;
  overtimeDurationMs: number;
}

export interface AllocationState {
  status: AllocationStatus;
  winnerIndex: 0 | 1;
  startedAtMs: number;
  durationMs: number;
  proTeamName: string;
  kontraTeamName: string;
}

export interface DebateSession {
  index: number;
  id: string;
  team: TeamSide;
  role: SpeakerRole;
  speakerNumber: number | null; // 1, 2, 3, or null for INTRO / CLOSING
  initialDurationMs: number;
  actualElapsedMs: number;
  lastPausedRemainingMs: number | null;
  poiCount: number;
  overtimeUsedMs: number;
  completed: boolean;
  skipped: boolean;
}

export interface TimerState {
  status: TimerStatus;
  phase: TimerPhase;
  initialDurationMs: number;
  startedAtMs: number;
  pausedRemainingMs: number;
  lastChangedAtMs: number;
}

export interface PoiState {
  active: boolean;
  pendingRequest: boolean;
  pendingAutoResumeAtMs: number;
  durationMs: number;
  startedAtMs: number;
  pausedRemainingMs: number;
  noticeActive: boolean;
  noticeUntilMs: number;
  windowOpened: boolean;
  windowClosed: boolean;
}

export interface OvertimeState {
  enabled: boolean;
  durationMs: number;
  startedAtMs: number;
  pausedRemainingMs: number;
  active: boolean;
  paused: boolean;
}

export interface BellConfig {
  enabled: boolean;
  soundType: BellSoundType;
  volume: number; // 0..1
  /** Plays the dedicated times-up buzzer MP3 when a POI timer ends automatically. Independent of `enabled` and of voice. */
  poiBuzzerEnabled: boolean;
}

export interface VoiceConfig {
  enabled: boolean;
  voiceProfile: VoiceProfileId;
  volume: number; // 0..1
}

export interface AudioCue {
  cueId: string;
  kind: AudioCueKind;
  issuedAtMs: number;
  source: CommandSource;
}

export interface MatchEvent {
  eventId: string;
  type: string;
  source: CommandSource;
  message: string;
  sessionIndex: number;
  timestampMs: number;
}

export interface DebateMatchState {
  sessionId: string;
  sessionToken: string;
  revoked: boolean;
  revision: number;
  language: DebateLanguage;
  matchStatus: MatchStatus;
  matchStage: MatchStage;
  allocationState: AllocationState;
  firedAlertIds: string[];
  currentSessionIndex: number;
  lastCommandId: string;
  /** ID perintah non-sistem terakhir yang diterapkan (maks. 24); dasar konfirmasi BERHASIL yang anti-cabang. */
  recentCommandIds: string[];
  lastCommandSource: CommandSource;
  config: MatchConfig;
  sessions: DebateSession[];
  timerState: TimerState;
  poiState: PoiState;
  overtimeState: OvertimeState;
  bellConfig: BellConfig;
  voiceConfig: VoiceConfig;
  pendingAudioCue: AudioCue | null;
  monitorConnectedAtMs: number;
  remoteConnectedAtMs: number;
}
