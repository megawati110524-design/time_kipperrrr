import { getTranslations } from '../i18n/translations';
import type {
  AudioCueKind,
  BellConfig,
  BellSoundType,
  DebateLanguage,
  VoiceConfig,
  VoiceProfileId,
} from '../types/debate';

type AudioTask = {
  id: string;
  run: () => Promise<void>;
  onComplete?: () => void;
};

/**
 * Organized 3-Category Audio Asset Registry
 * Replaceable asset URL slots allow dropping custom WAV/MP3 files cleanly;
 * when a slot URL is null, the offline Web Audio / SpeechSynthesis engine renders it deterministically.
 */
export const AUDIO_ASSET_REGISTRY = {
  TIMER_ALERTS: {
    bell1: null as string | null,
    bell2: null as string | null,
    bell3: null as string | null,
    // Ketukan (palu): satu berkas sumber dipotong menjadi 1x, 2x, dan 3x ketukan.
    knock1: '/audio/gavel-1.mp3' as string | null,
    knock2: '/audio/gavel-2.mp3' as string | null,
    knock3: '/audio/gavel-3.mp3' as string | null,
  },
  VOICE_ANNOUNCEMENTS: {
    poiOpened: null as string | null,
    poiClosed: null as string | null,
    poiEndedHabis: null as string | null,
    poiUnavailable: null as string | null,
    overtimeStarted: null as string | null,
    mandatoryTimeUp: null as string | null,
    caseBuildingTimeUp: null as string | null,
    debateConcluded: null as string | null,
  },
  INTERACTION_SFX: {
    spinnerTick: null as string | null,
    spinnerLand: null as string | null,
    uiConfirm: null as string | null,
  },
};

/** User-supplied buzzer; used ONLY when a POI timer expires on its own. */
export const POI_BUZZER_URL = '/audio/02-sb-times-up-buzzer.mp3';
const POI_BUZZER_VOLUME = 0.85;
const POI_BUZZER_MAX_WAIT_MS = 1500;

export const AUDIO_CUE_BELL_COUNT_MAP: Partial<Record<AudioCueKind, 1 | 2 | 3>> = {
  POI_WINDOW_OPENED: 1,
  POI_WINDOW_CLOSED: 2,
  // POI_ENDED_AUTO: dedicated buzzer MP3 (poiBuzzerEnabled) + "Habis." (voice setting); no bell pattern
  WARNING_1_BELL: 1,
  WARNING_2_BELLS: 2,
  CASE_BUILDING_TIME_UP: 3,
  TIME_UP: 3,
  OVERTIME_ENDED: 3,
  FINAL_TIME_UP: 3,
  // POI_STARTED: silent (NO bell, NO voice on accept)
  // POI_ENDED (manual AKHIRI INTERUPSI): silent (NO bell, NO knock, NO voice)
  // POI_UNAVAILABLE: NO bell ("Waktu interupsi belum tersedia.")
  // OVERTIME_STARTED: NO bell ("Waktu tambahan dimulai.")
  // DEBATE_CONCLUDED: NO bell
};

/**
 * Jenis bunyi untuk sebuah cue. Selalu mengikuti pilihan pengguna (bel / ketukan) untuk semua cue
 * berbunyi bel; buzzer interupsi habis berdiri sendiri dan tidak melewati fungsi ini.
 */
export function resolveBellSound(_kind: AudioCueKind, bellConfig: BellConfig): BellSoundType {
  return bellConfig.soundType;
}

export const MANDATORY_VOICE_CUES: ReadonlySet<AudioCueKind> = new Set([
  'TIME_UP',
  'OVERTIME_ENDED',
  'FINAL_TIME_UP',
]);

class DebateSoundEngine {
  private ctx: AudioContext | null = null;
  private queue: AudioTask[] = [];
  private isProcessing = false;
  private processedCueIds = new Set<string>();
  private unlocked = false;
  private buzzerEl: HTMLAudioElement | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    return this.ctx;
  }

  public async unlock(): Promise<boolean> {
    this.preloadPoiBuzzer();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // ignore speech pre-warm error
      }
    }
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      this.unlocked = ctx.state === 'running';
      return this.unlocked;
    } catch {
      return false;
    }
  }

  public isAudioUnlocked(): boolean {
    if (!this.ctx) return false;
    return this.ctx.state === 'running' || this.unlocked;
  }

  public hasProcessedCue(cueId: string): boolean {
    return this.processedCueIds.has(cueId);
  }

  public markCueProcessed(cueId: string): void {
    if (this.processedCueIds.size > 400) {
      const first = this.processedCueIds.values().next().value;
      if (first) this.processedCueIds.delete(first);
    }
    this.processedCueIds.add(cueId);
  }

  private enqueue(task: AudioTask): void {
    this.queue.push(task);
    void this.drainQueue();
  }

  private async drainQueue(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;
    while (this.queue.length > 0) {
      const next = this.queue.shift();
      if (!next) continue;
      try {
        await next.run();
      } catch {
        // Continue queue even if one cue fails
      } finally {
        if (next.onComplete) {
          try {
            next.onComplete();
          } catch {
            // ignore callback errors
          }
        }
      }
    }
    this.isProcessing = false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /** Warm the buzzer file so it is cached/decoded before it is needed. Safe to call repeatedly. */
  public preloadPoiBuzzer(): void {
    if (typeof Audio === 'undefined') return;
    try {
      if (!this.buzzerEl) {
        const el = new Audio(POI_BUZZER_URL);
        el.preload = 'auto';
        el.volume = POI_BUZZER_VOLUME;
        this.buzzerEl = el;
        el.load();
      }
    } catch {
      this.buzzerEl = null;
    }
  }

  /** Plays the buzzer exactly once. Never throws and never waits longer than POI_BUZZER_MAX_WAIT_MS. */
  private async playPoiBuzzer(): Promise<void> {
    if (typeof Audio === 'undefined') return;
    try {
      this.preloadPoiBuzzer();
      const el = this.buzzerEl;
      if (!el) return;
      el.pause();
      el.currentTime = 0;
      el.volume = POI_BUZZER_VOLUME;
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          el.removeEventListener('ended', finish);
          el.removeEventListener('error', finish);
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(finish, POI_BUZZER_MAX_WAIT_MS);
        el.addEventListener('ended', finish);
        el.addEventListener('error', finish);
        el.play().catch(finish);
      });
    } catch {
      // Audio failure must never block the match.
    }
  }

  private async playCustomAssetIfBound(assetUrl: string | null, volume: number): Promise<boolean> {
    if (!assetUrl || typeof Audio === 'undefined') return false;
    try {
      await new Promise<void>((resolve, reject) => {
        const audio = new Audio(assetUrl);
        audio.volume = Math.max(0, Math.min(1, volume));
        const cleanup = () => {
          audio.onended = null;
          audio.onerror = null;
        };
        audio.onended = () => {
          cleanup();
          resolve();
        };
        audio.onerror = () => {
          cleanup();
          reject(new Error('Audio asset failed'));
        };
        void audio.play().catch(reject);
      });
      return true;
    } catch {
      return false;
    }
  }

  private playElectronicStrike(volume: number, durationSec = 0.65): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(Math.max(0.01, volume * 0.65), now + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    master.connect(ctx.destination);

    const partials = [
      { freq: 880, gain: 0.7 },
      { freq: 1320, gain: 0.4 },
      { freq: 1760, gain: 0.25 },
      { freq: 2637, gain: 0.15 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      g.gain.setValueAtTime(p.gain, now);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
    }
  }

  private playGavelKnock(volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;

    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(210, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(88, now + 0.09);
    bodyGain.gain.setValueAtTime(Math.max(0.01, volume * 0.9), now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.2);

    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(1150, now);
    clickOsc.frequency.exponentialRampToValueAtTime(320, now + 0.025);
    clickGain.gain.setValueAtTime(Math.max(0.005, volume * 0.35), now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.04);
  }

  public playSpinnerTick(volume = 0.25): void {
    if (AUDIO_ASSET_REGISTRY.INTERACTION_SFX.spinnerTick) {
      void this.playCustomAssetIfBound(AUDIO_ASSET_REGISTRY.INTERACTION_SFX.spinnerTick, volume);
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
    g.gain.setValueAtTime(Math.max(0.001, volume * 0.18), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playSpinnerLand(volume = 0.45): void {
    if (AUDIO_ASSET_REGISTRY.INTERACTION_SFX.spinnerLand) {
      void this.playCustomAssetIfBound(AUDIO_ASSET_REGISTRY.INTERACTION_SFX.spinnerLand, volume);
      return;
    }
    this.playElectronicStrike(volume * 0.55, 0.45);
  }

  public async playBellPattern(
    soundType: BellSoundType,
    count: 1 | 2 | 3,
    volume: number
  ): Promise<void> {
    if (volume <= 0) return;

    const customUrl =
      soundType === 'gavel'
        ? count === 1
          ? AUDIO_ASSET_REGISTRY.TIMER_ALERTS.knock1
          : count === 2
          ? AUDIO_ASSET_REGISTRY.TIMER_ALERTS.knock2
          : AUDIO_ASSET_REGISTRY.TIMER_ALERTS.knock3
        : count === 1
        ? AUDIO_ASSET_REGISTRY.TIMER_ALERTS.bell1
        : count === 2
        ? AUDIO_ASSET_REGISTRY.TIMER_ALERTS.bell2
        : AUDIO_ASSET_REGISTRY.TIMER_ALERTS.bell3;

    if (customUrl && (await this.playCustomAssetIfBound(customUrl, volume))) {
      return;
    }

    const spacingMs = soundType === 'gavel' ? 240 : 320;
    for (let i = 0; i < count; i++) {
      if (soundType === 'gavel') {
        this.playGavelKnock(volume);
      } else {
        this.playElectronicStrike(volume, i === count - 1 ? 0.85 : 0.45);
      }
      if (i < count - 1) {
        await this.sleep(spacingMs);
      }
    }
    await this.sleep(180);
  }

  private getProfileTuning(profile: VoiceProfileId): { pitch: number; rate: number } {
    switch (profile) {
      case 'crisp_alto':
        return { pitch: 1.15, rate: 1.02 };
      case 'deep_baritone':
        return { pitch: 0.84, rate: 0.95 };
      case 'formal_classic':
      default:
        return { pitch: 1.0, rate: 0.98 };
    }
  }

  public speakText(
    text: string,
    language: DebateLanguage,
    voiceConfig: VoiceConfig,
    forcePlay = false
  ): Promise<void> {
    return new Promise((resolve) => {
      if (!text.trim()) {
        resolve();
        return;
      }
      if (!forcePlay && (!voiceConfig.enabled || voiceConfig.volume <= 0)) {
        resolve();
        return;
      }

      const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
        setTimeout(resolve, 650);
        return;
      }

      const voices = synth.getVoices();
      const targetLangPrefix = language === 'en' ? 'en' : 'id';
      const matchingVoices = voices.filter((v) =>
        v.lang.toLowerCase().startsWith(targetLangPrefix)
      );

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === 'en' ? 'en-US' : 'id-ID';
      utterance.volume = forcePlay
        ? Math.max(0.55, Math.min(1, voiceConfig.volume || 0.9))
        : Math.max(0, Math.min(1, voiceConfig.volume));
      const tuning = this.getProfileTuning(voiceConfig.voiceProfile);
      utterance.pitch = tuning.pitch;
      utterance.rate = tuning.rate;

      if (matchingVoices.length > 0) {
        const indexMap: Record<VoiceProfileId, number> = {
          formal_classic: 0,
          crisp_alto: Math.min(1, matchingVoices.length - 1),
          deep_baritone: Math.min(2, matchingVoices.length - 1),
        };
        utterance.voice = matchingVoices[indexMap[voiceConfig.voiceProfile]] ?? matchingVoices[0];
      }

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        resolve();
      };

      const fallbackTimer = setTimeout(done, Math.max(1200, text.length * 95));
      utterance.onend = () => {
        clearTimeout(fallbackTimer);
        done();
      };
      utterance.onerror = () => {
        clearTimeout(fallbackTimer);
        done();
      };

      try {
        synth.speak(utterance);
      } catch {
        clearTimeout(fallbackTimer);
        done();
      }
    });
  }

  public enqueueCue(params: {
    cueId: string;
    kind: AudioCueKind;
    language: DebateLanguage;
    bellConfig: BellConfig;
    voiceConfig: VoiceConfig;
    onComplete?: () => void;
  }): void {
    const { cueId, kind, language, bellConfig, voiceConfig, onComplete } = params;
    if (this.hasProcessedCue(cueId)) return;
    this.markCueProcessed(cueId);

    // Manual END_POI & POI_STARTED are strictly silent per specification
    if (kind === 'POI_STARTED' || kind === 'POI_ENDED') {
      onComplete?.();
      return;
    }

    const t = getTranslations(language);
    const announcementText = t.announcements[kind];
    const bellCount = AUDIO_CUE_BELL_COUNT_MAP[kind];
    const isMandatoryVoice = MANDATORY_VOICE_CUES.has(kind);

    this.enqueue({
      id: cueId,
      onComplete,
      run: async () => {
        if (kind === 'POI_ENDED_AUTO') {
          if (bellConfig.poiBuzzerEnabled) {
            await this.playPoiBuzzer();
          }
          if (voiceConfig.enabled && announcementText) {
            const playedVoiceCustom = await this.playCustomAssetIfBound(
              AUDIO_ASSET_REGISTRY.VOICE_ANNOUNCEMENTS.poiEndedHabis,
              voiceConfig.volume
            );
            if (!playedVoiceCustom) {
              await this.speakText(announcementText, language, voiceConfig, false);
            }
          }
          return;
        }

        if (bellCount && bellConfig.enabled) {
          // Satu jenis bunyi (bel ATAU ketukan) berlaku untuk SELURUH pertandingan:
          // jendela interupsi dibuka/ditutup, peringatan sisa waktu, dan waktu habis.
          // Satu-satunya pengecualian adalah buzzer interupsi habis (POI_ENDED_AUTO) di atas.
          const soundChoice = resolveBellSound(kind, bellConfig);
          await this.playBellPattern(soundChoice, bellCount, bellConfig.volume);
        }

        if (announcementText && (isMandatoryVoice || voiceConfig.enabled)) {
          await this.speakText(announcementText, language, voiceConfig, isMandatoryVoice);
        }
      },
    });
  }

  public previewPoiBuzzer(): void {
    this.enqueue({
      id: `preview_buzzer_${Date.now()}`,
      run: () => this.playPoiBuzzer(),
    });
  }

  public previewBell(bellConfig: BellConfig): void {
    this.enqueue({
      id: `preview_bell_${Date.now()}`,
      run: async () => {
        await this.playBellPattern(bellConfig.soundType, 1, Math.max(0.2, bellConfig.volume));
      },
    });
  }

  public previewVoiceSample(language: DebateLanguage, voiceConfig: VoiceConfig): void {
    const t = getTranslations(language);
    this.enqueue({
      id: `preview_voice_${Date.now()}`,
      run: async () => {
        await this.speakText(
          t.announcements.POI_WINDOW_OPENED,
          language,
          {
            ...voiceConfig,
            enabled: true,
            volume: Math.max(0.25, voiceConfig.volume),
          },
          true
        );
      },
    });
  }

  public previewAllAnnouncements(language: DebateLanguage, voiceConfig: VoiceConfig): void {
    const t = getTranslations(language);
    const order: AudioCueKind[] = [
      'POI_WINDOW_OPENED',
      'POI_ENDED_AUTO',
      'POI_WINDOW_CLOSED',
      'POI_UNAVAILABLE',
      'OVERTIME_STARTED',
      'TIME_UP',
      'OVERTIME_ENDED',
      'DEBATE_CONCLUDED',
    ];
    for (const kind of order) {
      this.enqueue({
        id: `preview_all_${kind}_${Date.now()}_${Math.random()}`,
        run: async () => {
          await this.speakText(
            t.announcements[kind],
            language,
            {
              ...voiceConfig,
              enabled: true,
              volume: Math.max(0.25, voiceConfig.volume),
            },
            true
          );
          await this.sleep(220);
        },
      });
    }
  }
}

export const soundEngine = new DebateSoundEngine();
