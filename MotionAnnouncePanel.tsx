import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnnouncementSender,
  setAnnounceStatus,
  type LinkState,
} from '../sync/announceAudio';
import type { DebateLanguage } from '../types/debate';

interface Props {
  language: DebateLanguage;
  matchKey: string;
  currentMotionText: string;
  motionTextEnabled: boolean;
  onSendMotionText: (text: string) => void;
  onSetMotionMode: (textEnabled: boolean) => void;
}

interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const MAX_LIVE_MS = 60_000;
const MAX_RECORD_MS = 60_000;
const COUNTDOWN_S = 3;

const TXT = {
  id: {
    title: 'Mosi & Pengumuman',
    editing: 'Juri sedang mengedit mosi (belum tampil di Monitor)',
    placeholder: 'Ketik atau dikte mosi di sini…',
    dictate: 'Dikte',
    dictating: 'Berhenti dikte',
    noStt: 'Dikte tidak didukung perangkat/browser ini.',
    sendMotion: 'Kirim Mosi ke Monitor',
    unsent: 'Perubahan belum dikirim',
    sent: 'Mosi sama dengan yang tampil di Monitor',
    announce: 'Pengumuman audio ke Monitor',
    record: 'Rekam',
    stopRecord: 'Berhenti merekam',
    preview: 'Pratinjau di Remote sebelum dikirim',
    sendRecording: 'Kirim & putar di Monitor',
    rerecord: 'Rekam ulang',
    live: 'Siaran langsung',
    endLive: 'Akhiri siaran',
    prepare: 'Mikrofon aktif dalam',
    liveOn: 'Mikrofon aktif — Monitor memutar suara Anda',
    connecting: 'Menghubungkan ke Monitor…',
    connected: 'Terhubung ke Monitor',
    failed: 'Gagal terhubung ke Monitor (jaringan mungkin memblokir koneksi langsung).',
    micDenied: 'Izin mikrofon ditolak. Izinkan mikrofon pada pengaturan browser.',
    micMissing: 'Mikrofon tidak ditemukan atau tidak didukung.',
    played: 'Monitor sudah selesai memutar rekaman.',
    sending: 'Mengirim rekaman ke Monitor…',
    max: 'Maksimal 60 detik.',
    modeText: 'Tampilkan teks mosi',
    modeRead: 'Dibacakan juri (tanpa teks)',
    clearMotion: 'Hapus mosi',
    readHint: 'Mode dibacakan: Monitor tidak menampilkan teks mosi. Gunakan rekaman atau siaran langsung di bawah.',
    recReady: 'Rekaman siap di Monitor',
    playOnMonitor: 'Putar di Monitor',
    discard: 'Batalkan',
    micOnBtn: 'Nyalakan mikrofon',
    micOffBtn: 'Matikan mikrofon',
    micMuted: 'Mikrofon dimatikan (Monitor hening)',
  },
  en: {
    title: 'Motion & Announcement',
    editing: 'Judge is editing the motion (not yet shown on Monitor)',
    placeholder: 'Type or dictate the motion here…',
    dictate: 'Dictate',
    dictating: 'Stop dictation',
    noStt: 'Dictation is not supported on this device/browser.',
    sendMotion: 'Send Motion to Monitor',
    unsent: 'Changes not sent yet',
    sent: 'Same as the motion shown on Monitor',
    announce: 'Audio announcement to Monitor',
    record: 'Record',
    stopRecord: 'Stop recording',
    preview: 'Preview on Remote before sending',
    sendRecording: 'Send & play on Monitor',
    rerecord: 'Record again',
    live: 'Live broadcast',
    endLive: 'End broadcast',
    prepare: 'Microphone live in',
    liveOn: 'Microphone live — Monitor is playing your voice',
    connecting: 'Connecting to Monitor…',
    connected: 'Connected to Monitor',
    failed: 'Could not connect to Monitor (the network may block direct connections).',
    micDenied: 'Microphone permission denied. Allow the microphone in browser settings.',
    micMissing: 'Microphone not found or not supported.',
    played: 'Monitor finished playing the recording.',
    sending: 'Sending recording to Monitor…',
    max: 'Maximum 60 seconds.',
    modeText: 'Show motion text',
    modeRead: 'Read aloud by judge (no text)',
    clearMotion: 'Clear motion',
    readHint: 'Read-aloud mode: Monitor shows no motion text. Use the recording or live broadcast below.',
    recReady: 'Recording ready on Monitor',
    playOnMonitor: 'Play on Monitor',
    discard: 'Discard',
    micOnBtn: 'Turn microphone on',
    micOffBtn: 'Turn microphone off',
    micMuted: 'Microphone muted (Monitor silent)',
  },
} as const;

export const MotionAnnouncePanel: React.FC<Props> = ({
  language,
  matchKey,
  currentMotionText,
  motionTextEnabled,
  onSendMotionText,
  onSetMotionMode,
}) => {
  const x = TXT[language === 'en' ? 'en' : 'id'];
  const [draft, setDraft] = useState(currentMotionText);
  const [listening, setListening] = useState(false);
  const [link, setLink] = useState<LinkState>('idle');
  const [busy, setBusy] = useState<'idle' | 'recording' | 'countdown' | 'live' | 'sending'>('idle');
  const [count, setCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [recUrl, setRecUrl] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [recReady, setRecReady] = useState(false);
  const [micOn, setMicOn] = useState(true);

  const recBlobRef = useRef<Blob | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const senderRef = useRef<AnnouncementSender | null>(null);
  const recognitionRef = useRef<RecognitionLike | null>(null);
  const timersRef = useRef<number[]>([]);
  const dirtyRef = useRef(false);

  const sttCtor = useMemo(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => RecognitionLike;
      webkitSpeechRecognition?: new () => RecognitionLike;
    };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
  }, []);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearInterval(id));
    timersRef.current = [];
  };

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  };

  const cleanupAll = useCallback(() => {
    clearTimers();
    recognitionRef.current?.stop();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
    stopStream();
    senderRef.current?.close();
    senderRef.current = null;
  }, []);

  useEffect(
    () => () => {
      cleanupAll();
      void setAnnounceStatus(matchKey, 'IDLE');
    },
    [cleanupAll, matchKey]
  );

  useEffect(() => {
    if (recUrl) return () => URL.revokeObjectURL(recUrl);
  }, [recUrl]);

  // Sinkronkan draf bila mosi di server berubah dari perangkat lain dan draf belum diubah di sini.
  useEffect(() => {
    if (!dirtyRef.current) setDraft(currentMotionText);
  }, [currentMotionText]);

  const onEdit = (value: string) => {
    setDraft(value);
    if (!dirtyRef.current) {
      dirtyRef.current = true;
      void setAnnounceStatus(matchKey, 'EDITING');
    }
  };

  const toggleDictation = () => {
    if (!sttCtor) return;
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const rec = new sttCtor();
    rec.lang = language === 'en' ? 'en-US' : 'id-ID';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev) => {
      let added = '';
      for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
        if (ev.results[i].isFinal) added += ev.results[i][0].transcript;
      }
      if (added.trim()) onEdit(`${draftRef.current.trimEnd()} ${added.trim()}`.trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const sendMotion = () => {
    onSendMotionText(draft.trim());
    dirtyRef.current = false;
    void setAnnounceStatus(matchKey, 'IDLE');
  };

  const micError = (e: unknown) =>
    (e as { name?: string })?.name === 'NotAllowedError' ? x.micDenied : x.micMissing;

  // ---------------- Rekaman ----------------
  const startRecording = async () => {
    setNote('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(
        (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
      );
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const parts: Blob[] = [];
      rec.ondataavailable = (ev) => ev.data.size > 0 && parts.push(ev.data);
      rec.onstop = () => {
        stopStream();
        clearTimers();
        const blob = new Blob(parts, { type: rec.mimeType || mime || 'audio/webm' });
        recBlobRef.current = blob;
        setRecUrl(URL.createObjectURL(blob));
        setBusy('idle');
      };
      recorderRef.current = rec;
      rec.start();
      setBusy('recording');
      setElapsed(0);
      const t0 = Date.now();
      timersRef.current.push(
        window.setInterval(() => {
          const ms = Date.now() - t0;
          setElapsed(ms);
          if (ms >= MAX_RECORD_MS && rec.state !== 'inactive') rec.stop();
        }, 200)
      );
    } catch (e) {
      setNote(micError(e));
      setBusy('idle');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
  };

  const discardSent = useCallback(async () => {
    senderRef.current?.close();
    senderRef.current = null;
    setRecReady(false);
    setBusy('idle');
    await setAnnounceStatus(matchKey, 'IDLE');
  }, [matchKey]);

  // Kirim rekaman ke Monitor. Monitor hanya MENYIAPKAN; pemutaran dimulai saat Remote menekan Play.
  const sendRecording = async () => {
    const blob = recBlobRef.current;
    if (!blob) return;
    setNote('');
    setRecReady(false);
    setBusy('sending');
    senderRef.current?.close();
    await setAnnounceStatus(matchKey, 'SENDING', 'recorded');
    const sender = new AnnouncementSender(matchKey, setLink);
    senderRef.current = sender;
    let readyTimer = 0;
    const fail = async (message: string) => {
      window.clearTimeout(readyTimer);
      sender.close();
      senderRef.current = null;
      setRecReady(false);
      setBusy('idle');
      setNote(message);
      await setAnnounceStatus(matchKey, 'ERROR');
    };
    sender.onReady(() => {
      window.clearTimeout(readyTimer);
      setRecReady(true);
      setBusy('idle');
      void setAnnounceStatus(matchKey, 'READY', 'recorded');
    });
    sender.onPlayed(() => {
      setRecReady(false);
      setNote(x.played);
      sender.close();
      senderRef.current = null;
      void setAnnounceStatus(matchKey, 'ENDED');
    });
    try {
      await sender.connect();
      readyTimer = window.setTimeout(() => void fail(x.failed), 30_000);
      await sender.sendRecording(blob);
    } catch {
      await fail(x.failed);
    }
  };

  const playOnMonitor = async () => {
    setNote('');
    if (senderRef.current?.requestPlay()) {
      await setAnnounceStatus(matchKey, 'PLAYING', 'recorded');
    } else {
      setRecReady(false);
      setNote(x.failed);
      await setAnnounceStatus(matchKey, 'ERROR');
    }
  };

  // ---------------- Siaran langsung ----------------
  const stopLive = useCallback(async () => {
    clearTimers();
    stopStream();
    senderRef.current?.close();
    senderRef.current = null;
    setBusy('idle');
    await setAnnounceStatus(matchKey, 'ENDED');
  }, [matchKey]);

  const startLive = async () => {
    setNote('');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch (e) {
      setNote(micError(e));
      return;
    }
    streamRef.current = stream;
    stream.getAudioTracks().forEach((tr) => (tr.enabled = false)); // mikrofon belum aktif
    setBusy('countdown');
    setCount(COUNTDOWN_S);
    await setAnnounceStatus(matchKey, 'PREPARING', 'live');

    const sender = new AnnouncementSender(matchKey, setLink);
    senderRef.current = sender;
    const connecting = sender.connect(stream);
    connecting.catch(() => undefined);

    // Hitung mundur 3 detik; mikrofon baru aktif setelah selesai DAN koneksi siap.
    await new Promise<void>((resolve) => {
      let c = COUNTDOWN_S;
      const id = window.setInterval(() => {
        c -= 1;
        setCount(c);
        if (c <= 0) {
          window.clearInterval(id);
          resolve();
        }
      }, 1000);
      timersRef.current.push(id);
    });
    try {
      await connecting;
    } catch {
      stopStream();
      sender.close();
      senderRef.current = null;
      setBusy('idle');
      setNote(x.failed);
      await setAnnounceStatus(matchKey, 'ERROR');
      return;
    }
    stream.getAudioTracks().forEach((tr) => (tr.enabled = true));
    setMicOn(true);
    setBusy('live');
    setElapsed(0);
    await setAnnounceStatus(matchKey, 'LIVE', 'live');
    const t0 = Date.now();
    timersRef.current.push(
      window.setInterval(() => {
        const ms = Date.now() - t0;
        setElapsed(ms);
        if (ms >= MAX_LIVE_MS) void stopLive();
      }, 250)
    );
  };

  const toggleMic = () => {
    const next = !micOn;
    streamRef.current?.getAudioTracks().forEach((tr) => (tr.enabled = next));
    setMicOn(next);
  };

  const fmt = (ms: number) => `${Math.floor(ms / 1000)}s`;
  const unsent = draft.trim() !== currentMotionText.trim();
  const btn =
    'min-h-[48px] rounded-2xl px-3 text-sm font-bold active:scale-95 transition disabled:opacity-30';
  const solid = `${btn} bg-zinc-950 text-white dark:bg-white dark:text-zinc-950`;
  const outline = `${btn} border border-zinc-300 dark:border-white/15`;
  const danger = `${btn} bg-red-600 text-white`;

  return (
    <section className="md:col-span-2 rounded-2xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-zinc-900 p-3 space-y-3">
      <p className="text-xs font-bold">{x.title}</p>

      <div className="grid grid-cols-2 gap-2" role="group">
        <button
          type="button"
          className={motionTextEnabled ? solid : outline}
          onClick={() => onSetMotionMode(true)}
          aria-pressed={motionTextEnabled}
        >
          {x.modeText}
        </button>
        <button
          type="button"
          className={!motionTextEnabled ? solid : outline}
          onClick={() => onSetMotionMode(false)}
          aria-pressed={!motionTextEnabled}
        >
          {x.modeRead}
        </button>
      </div>

      {!motionTextEnabled && <p className="text-[11px] opacity-70">{x.readHint}</p>}

      {motionTextEnabled && (
      <div className="space-y-2">
        <textarea
          value={draft}
          onChange={(e) => onEdit(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder={x.placeholder}
          className="w-full rounded-xl border border-zinc-300 dark:border-white/15 bg-transparent p-2.5 text-sm"
        />
        <p className="text-[11px] opacity-70">{unsent ? x.unsent : x.sent}</p>
        {dirtyRef.current && <p className="text-[11px] text-amber-600 dark:text-amber-400">{x.editing}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={outline}
            onClick={toggleDictation}
            disabled={!sttCtor}
          >
            {listening ? x.dictating : x.dictate}
          </button>
          <button type="button" className={solid} onClick={sendMotion} disabled={!unsent}>
            {x.sendMotion}
          </button>
        </div>
        {!sttCtor && <p className="text-[11px] opacity-70">{x.noStt}</p>}
        <button
          type="button"
          className={outline + ' w-full'}
          onClick={() => {
            onEdit('');
            setDraft('');
          }}
          disabled={draft.length === 0}
        >
          {x.clearMotion}
        </button>
      </div>
      )}

      <div className="space-y-2 pt-2 border-t border-zinc-200 dark:border-white/10">
        <p className="text-xs font-bold">{x.announce}</p>
        <p className="text-[11px] opacity-70">{x.max}</p>

        {busy === 'countdown' && (
          <p className="text-sm font-bold text-center" role="status">
            {x.prepare} {Math.max(count, 0)}…
          </p>
        )}
        {busy === 'live' && (
          <>
            <p
              className={`text-sm font-bold text-center ${micOn ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}
              role="status"
            >
              {micOn ? x.liveOn : x.micMuted} · {fmt(elapsed)}
            </p>
            <button type="button" className={outline + ' w-full'} onClick={toggleMic}>
              {micOn ? x.micOffBtn : x.micOnBtn}
            </button>
          </>
        )}
        {busy === 'recording' && (
          <p className="text-sm font-bold text-center text-red-600" role="status">
            ● {fmt(elapsed)}
          </p>
        )}
        {busy === 'sending' && <p className="text-sm text-center" role="status">{x.sending}</p>}
        {link === 'connecting' && busy !== 'countdown' && (
          <p className="text-[11px] text-center opacity-70">{x.connecting}</p>
        )}
        {link === 'connected' && <p className="text-[11px] text-center opacity-70">{x.connected}</p>}

        <div className="grid grid-cols-2 gap-2">
          {busy === 'recording' ? (
            <button type="button" className={danger} onClick={stopRecording}>
              {x.stopRecord}
            </button>
          ) : (
            <button type="button" className={outline} onClick={() => void startRecording()} disabled={busy !== 'idle'}>
              {recUrl ? x.rerecord : x.record}
            </button>
          )}
          {busy === 'live' ? (
            <button type="button" className={danger} onClick={() => void stopLive()}>
              {x.endLive}
            </button>
          ) : (
            <button type="button" className={solid} onClick={() => void startLive()} disabled={busy !== 'idle'}>
              {x.live}
            </button>
          )}
        </div>

        {recUrl && busy !== 'recording' && (
          <div className="space-y-2">
            <p className="text-[11px] opacity-70">{x.preview}</p>
            <audio controls src={recUrl} className="w-full" />
            {recReady ? (
              <div className="space-y-2">
                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 text-center" role="status">
                  {x.recReady}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className={outline} onClick={() => void discardSent()}>
                    {x.discard}
                  </button>
                  <button type="button" className={solid} onClick={() => void playOnMonitor()}>
                    {x.playOnMonitor}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className={solid + ' w-full'} onClick={() => void sendRecording()} disabled={busy !== 'idle'}>
                {x.sendRecording}
              </button>
            )}
          </div>
        )}
        {note && (
          <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
            {note}
          </p>
        )}
      </div>
    </section>
  );
};
