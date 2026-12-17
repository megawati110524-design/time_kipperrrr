import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOCATION_SPIN_DURATION_MS,
  ALLOCATION_STOP_HOLD_MS,
  applyCommand,
  buildSessions,
  createInitialMatchState,
  DEFAULT_MATCH_CONFIG,
  formatPoiQuotaBadge,
  getEffectiveTeamNames,
  getLiveStats,
  getMainRemainingMs,
  normalizeMatchState,
  getOvertimeRemainingMs,
  getPoiAvailability,
  getPoiRemainingMs,
  getSessionCompletionStatus,
  getSessionRemainingMsForReport,
  getSpeakerPoiQuotaStatus,
  MOTION_PRESENTATION_MS,
  POI_AUTO_RESUME_DELAY_MS,
  validateConfigTiming,
  validateMatchConfig,
} from './matchEngine';
import { getContinuousTimerColor } from './timerColor';
import {
  AUDIO_ASSET_REGISTRY,
  AUDIO_CUE_BELL_COUNT_MAP,
  MANDATORY_VOICE_CUES,
} from '../audio/soundEngine';
import { getTranslations } from '../i18n/translations';

test('standard speaker sequence places Closing Speech KONTRA before Closing Speech PRO', () => {
  const sessions = buildSessions(DEFAULT_MATCH_CONFIG);
  assert.equal(sessions.length, 8);
  assert.equal(sessions[0].id, 'pro_1');
  assert.equal(sessions[5].id, 'kontra_3');
  assert.equal(sessions[6].id, 'closing_kontra');
  assert.equal(sessions[7].id, 'closing_pro');
});

test('optional team introduction adds 2 untimed intro sessions before Speaker 1 PRO', () => {
  const sessions = buildSessions({ ...DEFAULT_MATCH_CONFIG, includeTeamIntro: true });
  assert.equal(sessions.length, 10);
  assert.equal(sessions[0].role, 'INTRO');
  assert.equal(sessions[0].team, 'PRO');
  assert.equal(sessions[0].initialDurationMs, 0);
  assert.equal(sessions[1].role, 'INTRO');
  assert.equal(sessions[1].team, 'KONTRA');
  assert.equal(sessions[2].id, 'pro_1');
});

test('timestamp-based countdown remains accurate across background pause/tab switch and tracks latest pause', () => {
  const t0 = 1_000_000;
  const s0 = createInitialMatchState({ language: 'id', nowMs: t0 });
  const { nextState: s1 } = applyCommand(s0, { type: 'START_TIMER', commandId: 'c1', source: 'MONITOR' }, t0);

  // Simulate tab moving to background for 95 seconds
  const remAfter95s = getMainRemainingMs(s1, t0 + 95_000);
  assert.equal(remAfter95s, 7 * 60 * 1000 - 95_000);

  // First pause at +95s
  const { nextState: s2 } = applyCommand(s1, { type: 'PAUSE_TIMER', commandId: 'c2', source: 'REMOTE' }, t0 + 95_000);
  assert.equal(getMainRemainingMs(s2, t0 + 200_000), 7 * 60 * 1000 - 95_000);
  assert.equal(s2.sessions[0].lastPausedRemainingMs, 7 * 60 * 1000 - 95_000);

  // Resume at +200s, pause again 15s later -> lastPausedRemainingMs updates to latest pause!
  const { nextState: s3 } = applyCommand(s2, { type: 'RESUME_TIMER', commandId: 'c3', source: 'MONITOR' }, t0 + 200_000);
  const { nextState: s4 } = applyCommand(s3, { type: 'PAUSE_TIMER', commandId: 'c4', source: 'MONITOR' }, t0 + 215_000);
  assert.equal(s4.sessions[0].lastPausedRemainingMs, 7 * 60 * 1000 - 110_000);
  assert.equal(getSessionRemainingMsForReport(s4.sessions[0]), 7 * 60 * 1000 - 110_000);
  assert.equal(getSessionCompletionStatus(s4.sessions[0]), 'SELESAI_NORMAL');
});

test('POI window rules, silent start/manual end, and auto-00:00 "Habis." + 1s delayed auto-resume', () => {
  const t0 = 2_000_000;
  const s0 = createInitialMatchState({
    language: 'en',
    nowMs: t0,
    config: { ...DEFAULT_MATCH_CONFIG, poiAllowedSpeakers: [1, 2, 3] },
  });
  const { nextState: running } = applyCommand(s0, { type: 'START_TIMER', commandId: 'c1', source: 'MONITOR' }, t0);

  // At t0 + 30s (within first minute): POI BEFORE_OPEN
  assert.equal(getPoiAvailability(running, t0 + 30_000), 'BEFORE_OPEN');

  // Cannot start POI when BEFORE_OPEN
  const { nextState: blocked } = applyCommand(running, { type: 'START_POI', commandId: 'c2', source: 'REMOTE' }, t0 + 30_000);
  assert.equal(blocked.poiState.active, false);

  // At t0 + 70s (between 1:00 and 6:00): POI OPEN
  assert.equal(getPoiAvailability(running, t0 + 70_000), 'OPEN');

  // Start POI at t0 + 70s -> main timer pauses, POI timer runs silently (no bell, no voice)
  const { nextState: poiActive } = applyCommand(running, { type: 'START_POI', commandId: 'c3', source: 'REMOTE' }, t0 + 70_000);
  assert.equal(poiActive.poiState.active, true);
  assert.equal(poiActive.timerState.status, 'PAUSED');
  assert.equal(poiActive.pendingAudioCue, null);
  assert.equal(getPoiAvailability(poiActive, t0 + 75_000), 'ACTIVE');

  // Main timer stays frozen while POI runs for 10s
  const frozenMain = getMainRemainingMs(poiActive, t0 + 80_000);
  assert.equal(frozenMain, 7 * 60 * 1000 - 70_000);
  assert.equal(getPoiRemainingMs(poiActive, t0 + 80_000), 5_000);

  // At +85s POI reaches 0 -> TICK_EXPIRE emits POI_ENDED_AUTO ("Habis." + special bell) and sets 1s auto-resume
  const { nextState: waitingResume } = applyCommand(poiActive, { type: 'TICK_EXPIRE', commandId: 'c4', source: 'SYSTEM' }, t0 + 85_000);
  assert.equal(waitingResume.poiState.active, false);
  assert.equal(waitingResume.timerState.status, 'PAUSED');
  assert.equal(waitingResume.poiState.pendingAutoResumeAtMs, t0 + 85_000 + POI_AUTO_RESUME_DELAY_MS);
  assert.equal(waitingResume.pendingAudioCue?.kind, 'POI_ENDED_AUTO');
  assert.equal(getTranslations('id').announcements.POI_ENDED_AUTO, 'Habis.');

  // Before 1 second elapses, SYNC_STAGE_AND_ALERTS keeps main paused
  const { nextState: stillPaused } = applyCommand(waitingResume, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'c4b', source: 'SYSTEM' }, t0 + 85_500);
  assert.equal(stillPaused.timerState.status, 'PAUSED');

  // At +1s exact delay, main timer automatically resumes silently
  const { nextState: afterPoi } = applyCommand(stillPaused, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'c4c', source: 'SYSTEM' }, t0 + 86_000);
  assert.equal(afterPoi.timerState.status, 'RUNNING');
  assert.equal(afterPoi.poiState.pendingAutoResumeAtMs, 0);
  assert.equal(afterPoi.pendingAudioCue, null);

  // At +6:10 elapsed of main speech time (300s after resume), POI CLOSED again
  assert.equal(getPoiAvailability(afterPoi, t0 + 86_000 + 300_000), 'CLOSED');
});

test('KONFIRMASI INTERUPSI toggle enables TERIMA/TOLAK 2-step confirmation without interrupting active speech on request or reject', () => {
  const t0 = 2_500_000;
  const s0 = createInitialMatchState({
    language: 'id',
    nowMs: t0,
    config: {
      ...DEFAULT_MATCH_CONFIG,
      poiAllowedSpeakers: [1, 2, 3],
      poiConfirmationEnabled: true,
      poiOpenAfterMs: 0,
    },
  });
  const { nextState: running } = applyCommand(s0, { type: 'START_TIMER', commandId: 's1', source: 'MONITOR' }, t0);

  // Request POI -> PENDING_CONFIRMATION, main speech STILL running, quota NOT consumed
  const { nextState: pending } = applyCommand(running, { type: 'START_POI', commandId: 'req1', source: 'MONITOR' }, t0 + 5_000);
  assert.equal(pending.poiState.pendingRequest, true);
  assert.equal(pending.poiState.active, false);
  assert.equal(pending.timerState.status, 'RUNNING');
  assert.equal(pending.sessions[0].poiCount, 0);
  assert.equal(getPoiAvailability(pending, t0 + 5_000), 'PENDING_CONFIRMATION');

  // Reject POI -> main timer never paused, quota remains 0
  const { nextState: rejected } = applyCommand(pending, { type: 'REJECT_POI', commandId: 'rej1', source: 'REMOTE' }, t0 + 6_000);
  assert.equal(rejected.poiState.pendingRequest, false);
  assert.equal(rejected.poiState.active, false);
  assert.equal(rejected.timerState.status, 'RUNNING');
  assert.equal(rejected.sessions[0].poiCount, 0);

  // Request again and Accept -> main pauses, quota becomes 1, POI active silently
  const { nextState: pending2 } = applyCommand(rejected, { type: 'START_POI', commandId: 'req2', source: 'MONITOR' }, t0 + 10_000);
  const { nextState: accepted } = applyCommand(pending2, { type: 'ACCEPT_POI', commandId: 'acc1', source: 'REMOTE' }, t0 + 11_000);
  assert.equal(accepted.poiState.pendingRequest, false);
  assert.equal(accepted.poiState.active, true);
  assert.equal(accepted.timerState.status, 'PAUSED');
  assert.equal(accepted.sessions[0].poiCount, 1);
  assert.equal(accepted.pendingAudioCue, null);
});

test('POI unavailable pauses main timer temporarily without losing speech time and resumes cleanly', () => {
  const t0 = 3_000_000;
  const s0 = createInitialMatchState({
    language: 'id',
    nowMs: t0,
    config: { ...DEFAULT_MATCH_CONFIG, poiAllowedSpeakers: [1, 2, 3] },
  });
  const { nextState: s1 } = applyCommand(s0, { type: 'START_TIMER', commandId: 'c1', source: 'MONITOR' }, t0);
  const { nextState: s2 } = applyCommand(s1, { type: 'POI_UNAVAILABLE', commandId: 'c2', source: 'MONITOR' }, t0 + 20_000);
  assert.equal(s2.timerState.status, 'PAUSED');
  assert.equal(s2.poiState.noticeActive, true);
  assert.equal(s2.pendingAudioCue?.kind, 'POI_UNAVAILABLE');
  const { nextState: s3 } = applyCommand(s2, { type: 'POI_UNAVAILABLE_COMPLETE', commandId: 'c3', source: 'SYSTEM' }, t0 + 22_000);
  assert.equal(s3.timerState.status, 'RUNNING');
  assert.equal(getMainRemainingMs(s3, t0 + 22_000), 7 * 60 * 1000 - 20_000);
});

test('Overtime transitions automatically when ON and match only concludes after Closing Speech PRO', () => {
  const t0 = 4_000_000;
  const s0 = createInitialMatchState({ language: 'en', nowMs: t0 });
  const { nextState: s1 } = applyCommand(s0, { type: 'START_TIMER', commandId: 'c1', source: 'MONITOR' }, t0);

  // Main speech expires at +7:00
  const { nextState: ot } = applyCommand(s1, { type: 'TICK_EXPIRE', commandId: 'c2', source: 'SYSTEM' }, t0 + 7 * 60 * 1000);
  assert.equal(ot.timerState.phase, 'OVERTIME');
  assert.equal(ot.overtimeState.active, true);
  assert.equal(ot.pendingAudioCue?.kind, 'OVERTIME_STARTED');
  assert.equal(getOvertimeRemainingMs(ot, t0 + 7 * 60 * 1000 + 5_000), 15_000);

  // Overtime expires at +20s
  const { nextState: done1 } = applyCommand(ot, { type: 'TICK_EXPIRE', commandId: 'c3', source: 'SYSTEM' }, t0 + 7 * 60 * 1000 + 20_000);
  assert.equal(done1.timerState.status, 'FINISHED');
  assert.equal(done1.pendingAudioCue?.kind, 'OVERTIME_ENDED');
  assert.equal(done1.matchStatus, 'IN_PROGRESS');

  // Closing KONTRA (index 6) finishing must NOT complete match
  const { nextState: closingKontra } = applyCommand(done1, { type: 'SELECT_SESSION', commandId: 'c4', source: 'MONITOR', sessionIndex: 6 }, t0 + 500_000);
  const { nextState: closingKontraEnd } = applyCommand(closingKontra, { type: 'NEXT_SESSION', commandId: 'c5', source: 'MONITOR' }, t0 + 501_000);
  assert.equal(closingKontraEnd.currentSessionIndex, 7);
  assert.equal(closingKontraEnd.matchStatus, 'IN_PROGRESS');

  // Closing PRO (index 7) finishing DOES complete match
  const { nextState: completed } = applyCommand(closingKontraEnd, { type: 'NEXT_SESSION', commandId: 'c6', source: 'MONITOR' }, t0 + 502_000);
  assert.equal(completed.matchStatus, 'COMPLETED');
  assert.equal(completed.pendingAudioCue?.kind, 'DEBATE_CONCLUDED');
});

test('idempotency prevents duplicate command execution', () => {
  const t0 = 5_000_000;
  const s0 = createInitialMatchState({ language: 'id', nowMs: t0 });
  const { nextState: s1 } = applyCommand(s0, { type: 'START_TIMER', commandId: 'same_id', source: 'REMOTE' }, t0);
  const { nextState: s2, events } = applyCommand(s1, { type: 'START_TIMER', commandId: 'same_id', source: 'REMOTE' }, t0 + 1000);
  assert.equal(s2.revision, s1.revision);
  assert.equal(events.length, 0);
});

test('custom remaining time set while IDLE is preserved when starting the timer', () => {
  const t0 = 6_000_000;
  const s0 = createInitialMatchState({ language: 'id', nowMs: t0 });
  const { nextState: s1 } = applyCommand(
    s0,
    { type: 'SET_REMAINING_TIME', commandId: 'set1', source: 'MONITOR', remainingMs: 2_000 },
    t0
  );
  const { nextState: s2 } = applyCommand(s1, { type: 'START_TIMER', commandId: 'start1', source: 'MONITOR' }, t0 + 100);
  assert.equal(getMainRemainingMs(s2, t0 + 100), 2_000);
  assert.equal(getMainRemainingMs(s2, t0 + 1_100), 1_000);
});

test('auto-opening and auto-closing POI window emits 1 bell on open, 2 bells on close, never duplicates Closing 1m bell', () => {
  const t0 = 7_000_000;
  const s0 = createInitialMatchState({
    language: 'id',
    nowMs: t0,
    config: { ...DEFAULT_MATCH_CONFIG, poiAllowedSpeakers: [1, 2, 3] },
  });
  const { nextState: s1 } = applyCommand(s0, { type: 'START_TIMER', commandId: 'start', source: 'MONITOR' }, t0);

  // Before 01:00 -> SYNC_STAGE_AND_ALERTS does nothing
  const { nextState: beforeOpen, events: eBefore } = applyCommand(
    s1,
    { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'sync0', source: 'SYSTEM' },
    t0 + 45_000
  );
  assert.equal(eBefore.length, 0);
  assert.equal(beforeOpen.poiState.windowOpened, false);

  // At 01:00 -> auto-opens with POI_WINDOW_OPENED (1 bell)
  const { nextState: opened, events: eOpen } = applyCommand(
    beforeOpen,
    { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'sync1', source: 'SYSTEM' },
    t0 + 60_000
  );
  assert.equal(opened.poiState.windowOpened, true);
  assert.equal(opened.pendingAudioCue?.kind, 'POI_WINDOW_OPENED');
  assert.equal(AUDIO_CUE_BELL_COUNT_MAP.POI_WINDOW_OPENED, 1);
  assert.equal(eOpen.length, 1);

  // Subsequent SYNC while still open must NOT re-emit
  const { events: eNoDup } = applyCommand(
    opened,
    { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'sync2', source: 'SYSTEM' },
    t0 + 90_000
  );
  assert.equal(eNoDup.length, 0);

  // At 06:00 (1:00 remaining) -> auto-closes with POI_WINDOW_CLOSED (2 bells) & marks 1m warning fired so no duplicate bell!
  const { nextState: closed } = applyCommand(
    opened,
    { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'sync3', source: 'SYSTEM' },
    t0 + 6 * 60 * 1000
  );
  assert.equal(closed.poiState.windowClosed, true);
  assert.equal(closed.pendingAudioCue?.kind, 'POI_WINDOW_CLOSED');
  assert.equal(AUDIO_CUE_BELL_COUNT_MAP.POI_WINDOW_CLOSED, 2);
  assert.equal(closed.firedAlertIds.includes('sp_0_1m'), true);
  assert.equal(getPoiAvailability(closed, t0 + 6 * 60 * 1000 + 100), 'CLOSED');

  // Calling SYNC right after 6:00 must NOT emit an extra WARNING_2_BELLS
  const { nextState: noDupWarn } = applyCommand(
    closed,
    { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'sync4', source: 'SYSTEM' },
    t0 + 6 * 60 * 1000 + 2_000
  );
  assert.equal(noDupWarn.revision, closed.revision);
});

test('ADA INTERUPSI and manual AKHIRI INTERUPSI are completely silent (0 bells, 0 knocks, 0 voices)', () => {
  const t0 = 8_000_000;
  const s0 = createInitialMatchState({
    language: 'id',
    nowMs: t0,
    config: { ...DEFAULT_MATCH_CONFIG, poiAllowedSpeakers: [1, 2, 3] },
  });
  const { nextState: s1 } = applyCommand(s0, { type: 'START_TIMER', commandId: 's1', source: 'MONITOR' }, t0);
  const { nextState: s2 } = applyCommand(s1, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'sync', source: 'SYSTEM' }, t0 + 65_000);
  const { nextState: poi } = applyCommand(s2, { type: 'START_POI', commandId: 'poi1', source: 'REMOTE' }, t0 + 70_000);

  assert.equal(poi.pendingAudioCue, null);
  assert.equal(AUDIO_CUE_BELL_COUNT_MAP.POI_STARTED, undefined);
  assert.equal(AUDIO_CUE_BELL_COUNT_MAP.POI_ENDED, undefined);
  assert.equal(poi.sessions[0].poiCount, 1);
  assert.equal(poi.timerState.status, 'PAUSED');
  assert.equal(poi.poiState.active, true);

  // Manual AKHIRI INTERUPSI resumes main timer immediately & silently
  const { nextState: endedManual } = applyCommand(poi, { type: 'END_POI', commandId: 'end1', source: 'MONITOR' }, t0 + 78_000);
  assert.equal(endedManual.pendingAudioCue, null);
  assert.equal(endedManual.poiState.active, false);
  assert.equal(endedManual.timerState.status, 'RUNNING');
});

test('per-speaker POI quota limits 1..5, unlimited (0), session isolation, and Closing Speech OFF', () => {
  const t0 = 9_000_000;
  const s0 = createInitialMatchState({
    language: 'id',
    nowMs: t0,
    config: {
      ...DEFAULT_MATCH_CONFIG,
      poiOpenAfterMs: 0,
      poiAllowedSpeakers: [1, 2, 3],
      poiQuota1: 2,
      poiQuota2: 0,
      poiQuota3: 1,
      overtimeEnabled: false,
    },
  });

  // Check poiOpenAfterMs === 0 auto-opens immediately on START_TIMER
  const { nextState: s1 } = applyCommand(s0, { type: 'START_TIMER', commandId: 'start', source: 'MONITOR' }, t0);
  assert.equal(s1.pendingAudioCue?.kind, 'POI_WINDOW_OPENED');
  assert.equal(getPoiAvailability(s1, t0 + 1_000), 'OPEN');
  assert.equal(formatPoiQuotaBadge(s1.config, s1.sessions[0], 'id'), 'INTERUPSI: 0 / 2 · TERSISA: 2 KALI');

  // Use 1st POI
  const { nextState: p1 } = applyCommand(s1, { type: 'START_POI', commandId: 'p1', source: 'MONITOR' }, t0 + 5_000);
  const { nextState: p1End } = applyCommand(p1, { type: 'END_POI', commandId: 'p1e', source: 'MONITOR' }, t0 + 12_000);
  assert.equal(p1End.sessions[0].poiCount, 1);
  assert.equal(getPoiAvailability(p1End, t0 + 13_000), 'OPEN');

  // Use 2nd POI -> quota exhausted after ending
  const { nextState: p2 } = applyCommand(p1End, { type: 'START_POI', commandId: 'p2', source: 'MONITOR' }, t0 + 20_000);
  const { nextState: p2End } = applyCommand(p2, { type: 'END_POI', commandId: 'p2e', source: 'MONITOR' }, t0 + 28_000);
  assert.equal(p2End.sessions[0].poiCount, 2);
  assert.equal(getPoiAvailability(p2End, t0 + 29_000), 'QUOTA_EXHAUSTED');
  assert.equal(formatPoiQuotaBadge(p2End.config, p2End.sessions[0], 'id'), 'INTERUPSI: 2 / 2 · TERSISA: 0 KALI');

  // Attempting 3rd POI is blocked
  const { nextState: blocked } = applyCommand(p2End, { type: 'START_POI', commandId: 'p3', source: 'REMOTE' }, t0 + 30_000);
  assert.equal(blocked.poiState.active, false);
  assert.equal(blocked.sessions[0].poiCount, 2);

  // Switch to KONTRA 1 (session index 1) -> fresh 0/2 quota!
  const { nextState: kontra1 } = applyCommand(p2End, { type: 'NEXT_SESSION', commandId: 'next', source: 'MONITOR' }, t0 + 35_000);
  assert.equal(kontra1.sessions[1].id, 'kontra_1');
  assert.equal(kontra1.sessions[1].poiCount, 0);

  // Switch to PRO 2 (unlimited quota = 0)
  const { nextState: pro2 } = applyCommand(kontra1, { type: 'SELECT_SESSION', commandId: 'sel2', source: 'MONITOR', sessionIndex: 2 }, t0 + 40_000);
  assert.equal(getSpeakerPoiQuotaStatus(pro2.config, pro2.sessions[2]).isUnlimited, true);
  assert.equal(formatPoiQuotaBadge(pro2.config, pro2.sessions[2], 'id'), 'INTERUPSI: 0 KALI · BATAS: BEBAS');

  // Closing Speech is strictly DISABLED
  const { nextState: closing } = applyCommand(pro2, { type: 'SELECT_SESSION', commandId: 'sel6', source: 'MONITOR', sessionIndex: 6 }, t0 + 45_000);
  assert.equal(getPoiAvailability(closing, t0 + 46_000), 'DISABLED');
});

test('Prepared vs Impromptu validation rules enforce pairing and required team names', () => {
  // Prepared: both blank = valid, both filled = valid, only one filled = invalid
  assert.equal(validateMatchConfig({ ...DEFAULT_MATCH_CONFIG, motionType: 'prepared', teamProName: '', teamKontraName: '' }).valid, true);
  assert.equal(validateMatchConfig({ ...DEFAULT_MATCH_CONFIG, motionType: 'prepared', teamProName: 'Tim A', teamKontraName: 'Tim B' }).valid, true);
  assert.equal(validateMatchConfig({ ...DEFAULT_MATCH_CONFIG, motionType: 'prepared', teamProName: 'Tim A', teamKontraName: '' }).errorType, 'prepared_pair');
  assert.equal(validateMatchConfig({ ...DEFAULT_MATCH_CONFIG, motionType: 'prepared', teamProName: '', teamKontraName: 'Tim B' }).errorType, 'prepared_pair');

  // Impromptu: both Team 1 and Team 2 mandatory
  assert.equal(validateMatchConfig({ ...DEFAULT_MATCH_CONFIG, motionType: 'impromptu', team1Name: '', team2Name: '' }).errorType, 'impromptu_teams');
  assert.equal(validateMatchConfig({ ...DEFAULT_MATCH_CONFIG, motionType: 'impromptu', team1Name: 'Alpha', team2Name: '' }).errorType, 'impromptu_teams');
  assert.equal(validateMatchConfig({ ...DEFAULT_MATCH_CONFIG, motionType: 'impromptu', team1Name: 'Alpha', team2Name: 'Beta' }).valid, true);
});

test('Impromptu Spinner 7s -> Motion 45s silent -> Case Building thresholds -> Debate -> Rematch', () => {
  const t0 = 12_000_000;
  const s0 = createInitialMatchState({
    language: 'id',
    nowMs: t0,
    config: {
      ...DEFAULT_MATCH_CONFIG,
      motionType: 'impromptu',
      team1Name: 'Garuda',
      team2Name: 'Nusantara',
      motionTextEnabled: true,
      motionText: 'Dewan ini akan mewajibkan energi terbarukan.',
      caseBuildingDurationMs: 15 * 60 * 1000,
    },
  });

  assert.equal(s0.matchStage, 'SPINNER');
  assert.equal(s0.allocationState.status, 'IDLE');

  // Cannot proceed before reveal
  const { nextState: blockedProceed } = applyCommand(s0, { type: 'PROCEED_STAGE', commandId: 'p0', source: 'MONITOR' }, t0);
  assert.equal(blockedProceed.matchStage, 'SPINNER');

  // Start deterministic 7s spin with winnerOverride: 1 (Tim 2 becomes PRO)
  const { nextState: spinning } = applyCommand(s0, { type: 'START_ALLOCATION_SPIN', commandId: 'sp1', source: 'MONITOR', winnerOverride: 1 }, t0);
  assert.equal(spinning.allocationState.status, 'SPINNING');
  assert.equal(spinning.allocationState.proTeamName, 'Nusantara');
  assert.equal(spinning.allocationState.kontraTeamName, 'Garuda');

  // At +7s -> STOPPED hold
  const { nextState: stopped } = applyCommand(spinning, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'sp2', source: 'SYSTEM' }, t0 + ALLOCATION_SPIN_DURATION_MS);
  assert.equal(stopped.allocationState.status, 'STOPPED');

  // At +7s + 1.4s -> REVEALED & teams committed
  const { nextState: revealed } = applyCommand(stopped, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'sp3', source: 'SYSTEM' }, t0 + ALLOCATION_SPIN_DURATION_MS + ALLOCATION_STOP_HOLD_MS);
  assert.equal(revealed.allocationState.status, 'REVEALED');
  assert.deepEqual(getEffectiveTeamNames(revealed), { pro: 'Nusantara', kontra: 'Garuda' });

  // Proceed to MOTION stage (auto-starts 45s silent timer)
  const tMotion = t0 + 10_000;
  const { nextState: motion } = applyCommand(revealed, { type: 'PROCEED_STAGE', commandId: 'm1', source: 'MONITOR' }, tMotion);
  assert.equal(motion.matchStage, 'MOTION');
  assert.equal(motion.timerState.status, 'RUNNING');
  assert.equal(getMainRemainingMs(motion, tMotion), MOTION_PRESENTATION_MS);

  // Motion expires silently at +45s
  const { nextState: motionDone } = applyCommand(motion, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'm2', source: 'SYSTEM' }, tMotion + MOTION_PRESENTATION_MS);
  assert.equal(motionDone.timerState.status, 'FINISHED');
  assert.equal(motionDone.pendingAudioCue, null);

  // Proceed to CASE_BUILDING (15:00)
  const tCb = tMotion + 50_000;
  const { nextState: cbIdle } = applyCommand(motionDone, { type: 'PROCEED_STAGE', commandId: 'cb0', source: 'MONITOR' }, tCb);
  assert.equal(cbIdle.matchStage, 'CASE_BUILDING');
  assert.equal(cbIdle.timerState.status, 'IDLE');
  const { nextState: cbRun } = applyCommand(cbIdle, { type: 'START_TIMER', commandId: 'cbStart', source: 'MONITOR' }, tCb);

  // 15:00 (>10m): 10m remaining -> 1 bell; 5m remaining -> 2 bells; 0 -> CASE_BUILDING_TIME_UP
  const { nextState: cb10 } = applyCommand(cbRun, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'cb10', source: 'SYSTEM' }, tCb + 5 * 60_000);
  assert.equal(cb10.pendingAudioCue?.kind, 'WARNING_1_BELL');

  const { nextState: cb5 } = applyCommand(cb10, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'cb5', source: 'SYSTEM' }, tCb + 10 * 60_000);
  assert.equal(cb5.pendingAudioCue?.kind, 'WARNING_2_BELLS');

  const { nextState: cbEnd } = applyCommand(cb5, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'cbEnd', source: 'SYSTEM' }, tCb + 15 * 60_000);
  assert.equal(cbEnd.timerState.status, 'FINISHED');
  assert.equal(cbEnd.pendingAudioCue?.kind, 'CASE_BUILDING_TIME_UP');

  // Proceed to DEBATE and test REMATCH resets back to SPINNER while preserving teams
  const { nextState: debate } = applyCommand(cbEnd, { type: 'PROCEED_STAGE', commandId: 'd1', source: 'MONITOR' }, tCb + 15 * 60_000 + 1_000);
  assert.equal(debate.matchStage, 'DEBATE');

  const { nextState: rematched } = applyCommand(debate, { type: 'REMATCH', commandId: 'rem1', source: 'MONITOR' }, tCb + 16 * 60_000);
  assert.equal(rematched.matchStage, 'SPINNER');
  assert.equal(rematched.config.team1Name, 'Garuda');
  assert.equal(rematched.config.team2Name, 'Nusantara');
  assert.equal(rematched.allocationState.status, 'IDLE');
});

test('Case Building 5m < dur < 10m fires 5m/2m alerts while <=5m and ===10m fire zero intermediate alerts', () => {
  const t0 = 15_000_000;
  // Case 1: 8 minutes -> 5m (1 bell), 2m (2 bells)
  const s8 = createInitialMatchState({
    language: 'id',
    nowMs: t0,
    config: { ...DEFAULT_MATCH_CONFIG, motionType: 'impromptu', team1Name: 'A', team2Name: 'B', caseBuildingDurationMs: 8 * 60_000 },
  });
  const s8Cb = applyCommand(
    { ...s8, matchStage: 'CASE_BUILDING', timerState: { status: 'IDLE', phase: 'CASE_BUILDING', initialDurationMs: 8 * 60_000, startedAtMs: 0, pausedRemainingMs: 8 * 60_000, lastChangedAtMs: t0 } },
    { type: 'START_TIMER', commandId: 's8_go', source: 'MONITOR' },
    t0
  ).nextState;
  const s8_5m = applyCommand(s8Cb, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 's8_1', source: 'SYSTEM' }, t0 + 3 * 60_000).nextState;
  assert.equal(s8_5m.pendingAudioCue?.kind, 'WARNING_1_BELL');
  const s8_2m = applyCommand(s8_5m, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 's8_2', source: 'SYSTEM' }, t0 + 6 * 60_000).nextState;
  assert.equal(s8_2m.pendingAudioCue?.kind, 'WARNING_2_BELLS');

  // Case 2: exact 10 minutes or exact 5 minutes -> zero invented intermediate alerts
  for (const mins of [10, 5, 4]) {
    const base = createInitialMatchState({
      language: 'id',
      nowMs: t0,
      config: { ...DEFAULT_MATCH_CONFIG, motionType: 'impromptu', team1Name: 'A', team2Name: 'B', caseBuildingDurationMs: mins * 60_000 },
    });
    const running = applyCommand(
      { ...base, matchStage: 'CASE_BUILDING', timerState: { status: 'IDLE', phase: 'CASE_BUILDING', initialDurationMs: mins * 60_000, startedAtMs: 0, pausedRemainingMs: mins * 60_000, lastChangedAtMs: t0 } },
      { type: 'START_TIMER', commandId: `s${mins}_go`, source: 'MONITOR' },
      t0
    ).nextState;
    const midCheck = applyCommand(running, { type: 'SYNC_STAGE_AND_ALERTS', commandId: `s${mins}_mid`, source: 'SYSTEM' }, t0 + Math.floor((mins * 60_000) / 2)).nextState;
    assert.equal(midCheck.pendingAudioCue, null);
  }
});

test('continuous timer color interpolates smoothly through Light stops without sudden jumps and mandatory voice cues exist', () => {
  const startLight = getContinuousTimerColor({ remainingMs: 420_000, totalMs: 420_000, theme: 'light' });
  const earlyMidLight = getContinuousTimerColor({ remainingMs: 328_000, totalMs: 420_000, theme: 'light' });
  const lateLight = getContinuousTimerColor({ remainingMs: 10_000, totalMs: 420_000, theme: 'light' });
  const zeroLight = getContinuousTimerColor({ remainingMs: 0, totalMs: 420_000, theme: 'light', isFinished: true });

  assert.equal(startLight.color, 'rgb(9, 9, 11)'); // BLACK start in Light theme
  assert.ok(earlyMidLight.textShadow); // Preserves contrast shadow during white/yellow transition
  assert.equal(lateLight.isUrgentRed, true);
  assert.equal(zeroLight.shouldBlinkZero, true);

  assert.equal(MANDATORY_VOICE_CUES.has('TIME_UP'), true);
  assert.equal(MANDATORY_VOICE_CUES.has('OVERTIME_ENDED'), true);
  assert.equal(MANDATORY_VOICE_CUES.has('FINAL_TIME_UP'), true);
  assert.ok('TIMER_ALERTS' in AUDIO_ASSET_REGISTRY);
  assert.ok('VOICE_ANNOUNCEMENTS' in AUDIO_ASSET_REGISTRY);
  assert.ok('INTERACTION_SFX' in AUDIO_ASSET_REGISTRY);
  assert.equal(getTranslations('id').announcements.TIME_UP, 'Waktu habis. Waktu habis.');
});

test('Closing Statement fires 2 bells at 30 seconds remaining when duration > 30s', () => {
  const t0 = 18_000_000;
  const s0 = createInitialMatchState({ language: 'id', nowMs: t0 });
  const closingSel = applyCommand(s0, { type: 'SELECT_SESSION', commandId: 'sel6', source: 'MONITOR', sessionIndex: 6 }, t0).nextState;
  const closingRun = applyCommand(closingSel, { type: 'START_TIMER', commandId: 'run6', source: 'MONITOR' }, t0).nextState;
  const at30s = applyCommand(closingRun, { type: 'SYNC_STAGE_AND_ALERTS', commandId: 'w30', source: 'SYSTEM' }, t0 + 3 * 60_000 + 30_000).nextState;
  assert.equal(at30s.pendingAudioCue?.kind, 'WARNING_2_BELLS');
  assert.equal(at30s.firedAlertIds.includes('sp_6_30s'), true);
});

test('poiBuzzerEnabled: defaults on, survives normalization, UPDATE_BELL_CONFIG toggles it without touching bell/voice', () => {
  const base = createInitialMatchState({ nowMs: 1_000 });
  assert.equal(base.bellConfig.poiBuzzerEnabled, true);

  const off = applyCommand(
    base,
    {
      type: 'UPDATE_BELL_CONFIG',
      commandId: 'cmd_buzzer_off',
      source: 'MONITOR',
      bellConfig: { ...base.bellConfig, poiBuzzerEnabled: false },
    },
    2_000
  ).nextState;
  assert.equal(off.bellConfig.poiBuzzerEnabled, false);
  assert.equal(off.bellConfig.enabled, base.bellConfig.enabled);
  assert.equal(off.voiceConfig.enabled, base.voiceConfig.enabled);

  // Older saved states without the field fall back to the default instead of breaking.
  const legacy = JSON.parse(JSON.stringify(base));
  delete legacy.bellConfig.poiBuzzerEnabled;
  assert.equal(normalizeMatchState(legacy).bellConfig.poiBuzzerEnabled, true);
});


test('CANCEL_MATCH stops timer & POI without result, survives normalization, and blocks further commands', () => {
  const t0 = 9_000_000;
  const s0 = createInitialMatchState({
    language: 'id',
    nowMs: t0,
    config: { ...DEFAULT_MATCH_CONFIG, poiAllowedSpeakers: [1, 2, 3] },
  });
  const { nextState: running } = applyCommand(s0, { type: 'START_TIMER', commandId: 'k1', source: 'REMOTE' }, t0);
  const { nextState: cancelled, events } = applyCommand(
    running,
    { type: 'CANCEL_MATCH', commandId: 'k2', source: 'REMOTE' },
    t0 + 20_000
  );
  assert.equal(cancelled.matchStatus, 'CANCELLED');
  assert.equal(cancelled.timerState.status, 'IDLE');
  assert.equal(cancelled.poiState.active, false);
  assert.equal(cancelled.revision, running.revision + 1);
  assert.equal(events[0].type, 'MATCH_CANCELLED');
  assert.equal(events[0].source, 'REMOTE');
  assert.equal(normalizeMatchState(JSON.parse(JSON.stringify(cancelled))).matchStatus, 'CANCELLED');

  const { nextState: after } = applyCommand(
    cancelled,
    { type: 'START_TIMER', commandId: 'k3', source: 'MONITOR' },
    t0 + 30_000
  );
  assert.equal(after.revision, cancelled.revision, 'commands are ignored after cancellation');
  assert.equal(after.matchStatus, 'CANCELLED');

  // Pertandingan yang sudah selesai tidak dapat dibatalkan.
  const { nextState: ended } = applyCommand(running, { type: 'END_MATCH', commandId: 'k4', source: 'MONITOR' }, t0 + 5_000);
  const { nextState: stillEnded } = applyCommand(ended, { type: 'CANCEL_MATCH', commandId: 'k5', source: 'MONITOR' }, t0 + 6_000);
  assert.equal(stillEnded.matchStatus, 'COMPLETED');

  // Rematch dari pertandingan yang dibatalkan tetap diizinkan.
  const { nextState: again } = applyCommand(cancelled, { type: 'REMATCH', commandId: 'k6', source: 'MONITOR' }, t0 + 40_000);
  assert.equal(again.matchStatus, 'READY');
});

test('getLiveStats is derived from real session data: done/remaining/skipped and POI per team', () => {
  const t0 = 11_000_000;
  const s0 = createInitialMatchState({
    language: 'en',
    nowMs: t0,
    config: { ...DEFAULT_MATCH_CONFIG, poiAllowedSpeakers: [1, 2, 3] },
  });
  const initial = getLiveStats(s0);
  assert.equal(initial.totalSessions, s0.sessions.length);
  assert.equal(initial.completedSessions, 0);
  assert.equal(initial.remainingSessions, s0.sessions.length);
  assert.equal(initial.poiReceivedPro + initial.poiReceivedKontra, 0);

  // Satu interupsi diterima pembicara pada sesi pertama.
  const { nextState: running } = applyCommand(s0, { type: 'START_TIMER', commandId: 'l1', source: 'MONITOR' }, t0);
  const { nextState: poi } = applyCommand(running, { type: 'START_POI', commandId: 'l2', source: 'REMOTE' }, t0 + 70_000);
  const { nextState: poiEnded } = applyCommand(poi, { type: 'END_POI', commandId: 'l3', source: 'REMOTE' }, t0 + 75_000);
  const firstTeam = poiEnded.sessions[poiEnded.currentSessionIndex].team;
  const afterPoi = getLiveStats(poiEnded);
  assert.equal(firstTeam === 'PRO' ? afterPoi.poiReceivedPro : afterPoi.poiReceivedKontra, 1);
  assert.equal(firstTeam === 'PRO' ? afterPoi.poiReceivedKontra : afterPoi.poiReceivedPro, 0);

  // Pindah sesi: sesi pertama selesai, satu sesi dilewati.
  const { nextState: next } = applyCommand(poiEnded, { type: 'NEXT_SESSION', commandId: 'l4', source: 'REMOTE' }, t0 + 80_000);
  const { nextState: skipped } = applyCommand(next, { type: 'SKIP_SESSION', commandId: 'l5', source: 'REMOTE' }, t0 + 81_000);
  const st = getLiveStats(skipped);
  assert.equal(st.skippedSessions, 1);
  assert.equal(st.completedSessions + st.skippedSessions + st.remainingSessions, st.totalSessions);
  assert.ok(st.completedSessions >= 1);
});

test('validateConfigTiming rejects out-of-range durations and impossible POI windows', () => {
  assert.deepEqual(validateConfigTiming(DEFAULT_MATCH_CONFIG), []);
  assert.ok(validateConfigTiming({ ...DEFAULT_MATCH_CONFIG, speaker1Ms: 5_000 }).includes('SPEAKER_DURATION_RANGE'));
  assert.ok(validateConfigTiming({ ...DEFAULT_MATCH_CONFIG, closingMs: 4_000_000 }).includes('CLOSING_DURATION_RANGE'));
  assert.ok(
    validateConfigTiming({
      ...DEFAULT_MATCH_CONFIG,
      poiEnabled: true,
      poiAllowedSpeakers: [1],
      speaker1Ms: 60_000,
      poiOpenAfterMs: 40_000,
      poiCloseBeforeMs: 30_000,
    }).includes('POI_WINDOW_INVALID')
  );
  assert.ok(
    validateConfigTiming({ ...DEFAULT_MATCH_CONFIG, poiEnabled: true, poiAllowedSpeakers: [] }).includes('POI_NO_SPEAKER')
  );
  assert.ok(
    validateConfigTiming({ ...DEFAULT_MATCH_CONFIG, poiEnabled: true, poiDurationMs: 1_000, poiAllowedSpeakers: [1] }).includes('POI_DURATION_RANGE')
  );
});

test('recentCommandIds records non-SYSTEM commands, survives normalization, and deduplicates replays', () => {
  const t0 = 13_000_000;
  const s0 = createInitialMatchState({ language: 'id', nowMs: t0, config: { ...DEFAULT_MATCH_CONFIG } });
  const { nextState: a } = applyCommand(s0, { type: 'START_TIMER', commandId: 'r1', source: 'REMOTE' }, t0);
  assert.deepEqual(a.recentCommandIds, ['r1']);
  const { nextState: b } = applyCommand(a, { type: 'PAUSE_TIMER', commandId: 'r2', source: 'MONITOR' }, t0 + 5_000);
  assert.deepEqual(b.recentCommandIds, ['r1', 'r2']);
  assert.deepEqual(normalizeMatchState(JSON.parse(JSON.stringify(b))).recentCommandIds, ['r1', 'r2']);

  // Pengulangan perintah lama (mis. retry setelah reconnect) tidak diterapkan dua kali.
  const { nextState: replay } = applyCommand(b, { type: 'START_TIMER', commandId: 'r1', source: 'REMOTE' }, t0 + 6_000);
  assert.equal(replay.revision, b.revision);

  // Perintah SYSTEM tidak mendorong perintah pengguna keluar dari daftar.
  const { nextState: sys } = applyCommand(b, { type: 'ADJUST_TIME', commandId: 's1', source: 'SYSTEM', deltaMs: 0 } as never, t0 + 7_000);
  assert.ok(!sys.recentCommandIds.includes('s1'));

  // Dibatasi 24 entri.
  let st = b;
  for (let i = 0; i < 40; i += 1) {
    st = applyCommand(st, { type: 'ADJUST_TIME', commandId: `m${i}`, source: 'REMOTE', deltaMs: 1000 } as never, t0 + 10_000 + i).nextState;
  }
  assert.ok(st.recentCommandIds.length <= 24);
});

test('SET_SESSION_DURATION changes only the chosen session and shifts a running timer atomically', () => {
  const t0 = 15_000_000;
  const s0 = createInitialMatchState({ language: 'id', nowMs: t0, config: { ...DEFAULT_MATCH_CONFIG } });
  const target = s0.sessions[3]; // sesi mendatang
  const { nextState: up } = applyCommand(
    s0,
    { type: 'SET_SESSION_DURATION', commandId: 'd1', source: 'REMOTE', sessionIndex: 3, durationMs: 200_000 },
    t0
  );
  assert.equal(up.sessions[3].initialDurationMs, 200_000);
  assert.equal(up.sessions[2].initialDurationMs, s0.sessions[2].initialDurationMs, 'other sessions untouched');
  assert.notEqual(target.initialDurationMs, 200_000);

  // Di luar rentang & sesi selesai ditolak.
  const bad = applyCommand(up, { type: 'SET_SESSION_DURATION', commandId: 'd2', source: 'REMOTE', sessionIndex: 3, durationMs: 1_000 }, t0);
  assert.equal(bad.nextState.revision, up.revision);

  // Sesi aktif berjalan: sisa waktu bergeser sebesar selisih.
  const { nextState: run } = applyCommand(s0, { type: 'START_TIMER', commandId: 'd3', source: 'MONITOR' }, t0);
  const before = getMainRemainingMs(run, t0 + 10_000);
  const cur = run.sessions[run.currentSessionIndex];
  const { nextState: longer } = applyCommand(
    run,
    { type: 'SET_SESSION_DURATION', commandId: 'd4', source: 'REMOTE', sessionIndex: run.currentSessionIndex, durationMs: cur.initialDurationMs + 30_000 },
    t0 + 10_000
  );
  assert.equal(getMainRemainingMs(longer, t0 + 10_000), before + 30_000);
  assert.equal(longer.sessions[run.currentSessionIndex].initialDurationMs, cur.initialDurationMs + 30_000);
  assert.equal(longer.timerState.initialDurationMs, cur.initialDurationMs + 30_000);

  // Sesi berikutnya memakai durasi baru saat dipilih.
  const { nextState: sel } = applyCommand(up, { type: 'SELECT_SESSION', commandId: 'd5', source: 'REMOTE', sessionIndex: 3 } as never, t0 + 1_000);
  assert.equal(sel.timerState.initialDurationMs, 200_000);
});

test('Case Building timer: idle until Start, then Pause/Resume/Reset work from Remote', () => {
  const t0 = 17_000_000;
  const base = createInitialMatchState({ language: 'id', nowMs: t0, config: { ...DEFAULT_MATCH_CONFIG, motionType: 'impromptu', caseBuildingDurationMs: 600_000 } });
  const cb: typeof base = {
    ...base,
    matchStage: 'CASE_BUILDING',
    matchStatus: 'IN_PROGRESS',
    timerState: { status: 'IDLE', phase: 'CASE_BUILDING', initialDurationMs: 600_000, startedAtMs: 0, pausedRemainingMs: 600_000, lastChangedAtMs: t0 },
  };
  assert.equal(getMainRemainingMs(cb, t0 + 30_000), 600_000, 'does not run before Start');
  const { nextState: run } = applyCommand(cb, { type: 'START_TIMER', commandId: 'c1', source: 'REMOTE' }, t0 + 30_000);
  assert.equal(run.timerState.status, 'RUNNING');
  const { nextState: paused } = applyCommand(run, { type: 'PAUSE_TIMER', commandId: 'c2', source: 'REMOTE' }, t0 + 90_000);
  assert.equal(paused.timerState.status, 'PAUSED');
  assert.equal(getMainRemainingMs(paused, t0 + 200_000), 540_000, 'paused time stays frozen');
  const { nextState: resumed } = applyCommand(paused, { type: 'RESUME_TIMER', commandId: 'c3', source: 'REMOTE' }, t0 + 200_000);
  assert.equal(getMainRemainingMs(resumed, t0 + 230_000), 510_000);
  const { nextState: reset } = applyCommand(resumed, { type: 'RESET_TIMER', commandId: 'c4', source: 'REMOTE' }, t0 + 230_000);
  assert.equal(getMainRemainingMs(reset, t0 + 240_000), 600_000);
  assert.notEqual(reset.timerState.status, 'RUNNING');
});
