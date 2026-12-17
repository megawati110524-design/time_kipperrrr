import { useEffect, useState } from 'react';
import { onChildAdded, onDisconnect, onValue, push, ref, remove, set } from 'firebase/database';
import { rtdb } from './firebaseClient';

/**
 * Pengumuman mosi satu arah: Remote -> Monitor.
 * - Audio TIDAK dikirim lewat Realtime Database. RTDB hanya dipakai untuk status kecil dan
 *   signaling WebRTC (offer/answer/ICE). Suara mengalir langsung antarperangkat (peer-to-peer).
 * - Mode langsung : track mikrofon dikirim lewat WebRTC (seperti telepon, satu arah).
 * - Mode rekaman  : berkas rekaman dikirim lewat RTCDataChannel (chunk), lalu diputar Monitor.
 * Hanya STUN publik yang dikonfigurasi; jaringan dengan NAT ketat membutuhkan server TURN sendiri.
 */

export type AnnouncePhase =
  | 'IDLE'
  | 'EDITING'
  | 'PREPARING'
  | 'LIVE'
  | 'SENDING'
  | 'READY'
  | 'PLAYING'
  | 'ENDED'
  | 'ERROR';

export interface AnnounceStatus {
  phase: AnnouncePhase;
  mode: 'live' | 'recorded' | null;
  atMs: number;
}

export type LinkState = 'idle' | 'connecting' | 'connected' | 'failed';

const RTC_CONFIG: RTCConfiguration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const CONNECT_TIMEOUT_MS = 15_000;
const CHUNK_BYTES = 16 * 1024;

const base = (key: string) => `announce/${key}`;

export function setAnnounceStatus(
  key: string,
  phase: AnnouncePhase,
  mode: 'live' | 'recorded' | null = null
): Promise<void> {
  const statusRef = ref(rtdb, `${base(key)}/status`);
  if (phase !== 'IDLE') {
    // Bila Remote terputus di tengah pengumuman, status dibersihkan server.
    void onDisconnect(statusRef)
      .set({ phase: 'IDLE', mode: null, atMs: Date.now() })
      .catch(() => undefined);
  }
  return set(statusRef, { phase, mode, atMs: Date.now() } satisfies AnnounceStatus).catch(() => undefined);
}

interface SignalDesc {
  sid: string;
  type: RTCSdpType;
  sdp: string;
}
interface SignalIce {
  sid: string;
  candidate: RTCIceCandidateInit;
}

function newSid(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// ---------------------------------------------------------------------------
// Pengirim (Remote)
// ---------------------------------------------------------------------------
export class AnnouncementSender {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private unsubs: Array<() => void> = [];
  private sid = '';
  private onPlayedCb: (() => void) | null = null;
  private onReadyCb: (() => void) | null = null;

  constructor(
    private readonly key: string,
    private readonly onLink: (s: LinkState) => void
  ) {}

  onPlayed(cb: () => void) {
    this.onPlayedCb = cb;
  }

  /** Dipanggil saat Monitor sudah menerima seluruh rekaman dan siap memutarnya. */
  onReady(cb: () => void) {
    this.onReadyCb = cb;
  }

  /** Perintah putar dari Remote; Monitor memutar rekaman yang sudah diterima (kecepatan normal). */
  requestPlay(): boolean {
    if (!this.dc || this.dc.readyState !== 'open') return false;
    this.dc.send(JSON.stringify({ t: 'play' }));
    return true;
  }

  /** Membuka koneksi ke Monitor. `stream` diisi untuk siaran langsung. Resolve saat data channel terbuka. */
  async connect(stream?: MediaStream): Promise<void> {
    this.close();
    this.sid = newSid();
    this.onLink('connecting');
    await remove(ref(rtdb, `${base(this.key)}/sig`)).catch(() => undefined);

    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;
    const dc = pc.createDataChannel('announce', { ordered: true });
    dc.binaryType = 'arraybuffer';
    this.dc = dc;
    dc.onmessage = (ev) => {
      if (typeof ev.data === 'string') {
        try {
          const t = (JSON.parse(ev.data) as { t?: string }).t;
          if (t === 'played') this.onPlayedCb?.();
          if (t === 'ready') this.onReadyCb?.();
        } catch {
          // abaikan pesan tak dikenal
        }
      }
    };
    stream?.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      void push(ref(rtdb, `${base(this.key)}/sig/iceCaller`), {
        sid: this.sid,
        candidate: ev.candidate.toJSON(),
      } satisfies SignalIce).catch(() => undefined);
    };

    const opened = new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.onLink('failed');
        reject(new Error('CONNECT_TIMEOUT'));
      }, CONNECT_TIMEOUT_MS);
      dc.onopen = () => {
        window.clearTimeout(timer);
        this.onLink('connected');
        resolve();
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          window.clearTimeout(timer);
          this.onLink('failed');
          reject(new Error('CONNECTION_FAILED'));
        }
      };
    });
    // Hindari "unhandled rejection" bila pemanggil sudah berhenti menunggu.
    opened.catch(() => undefined);

    // Jawaban + ICE dari Monitor.
    this.unsubs.push(
      onValue(ref(rtdb, `${base(this.key)}/sig/answer`), (snap) => {
        const ans = snap.val() as SignalDesc | null;
        if (!ans || ans.sid !== this.sid || pc.currentRemoteDescription) return;
        void pc.setRemoteDescription({ type: ans.type, sdp: ans.sdp }).catch(() => undefined);
      })
    );
    this.unsubs.push(
      onChildAdded(ref(rtdb, `${base(this.key)}/sig/iceCallee`), (snap) => {
        const v = snap.val() as SignalIce | null;
        if (!v || v.sid !== this.sid) return;
        void pc.addIceCandidate(v.candidate).catch(() => undefined);
      })
    );

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await set(ref(rtdb, `${base(this.key)}/sig/offer`), {
      sid: this.sid,
      type: offer.type,
      sdp: offer.sdp ?? '',
    } satisfies SignalDesc);

    await opened;
  }

  /** Mengirim berkas rekaman lewat data channel (tidak melewati RTDB). */
  async sendRecording(blob: Blob): Promise<void> {
    const dc = this.dc;
    if (!dc || dc.readyState !== 'open') throw new Error('CHANNEL_CLOSED');
    dc.send(JSON.stringify({ t: 'meta', mime: blob.type || 'audio/webm', size: blob.size }));
    const buf = await blob.arrayBuffer();
    dc.bufferedAmountLowThreshold = CHUNK_BYTES * 4;
    for (let offset = 0; offset < buf.byteLength; offset += CHUNK_BYTES) {
      if (dc.readyState !== 'open') throw new Error('CHANNEL_CLOSED');
      if (dc.bufferedAmount > CHUNK_BYTES * 8) {
        await new Promise<void>((resolve) => {
          dc.onbufferedamountlow = () => {
            dc.onbufferedamountlow = null;
            resolve();
          };
        });
      }
      dc.send(buf.slice(offset, offset + CHUNK_BYTES));
    }
    dc.send(JSON.stringify({ t: 'end' }));
  }

  close() {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    try {
      this.dc?.close();
      this.pc?.getSenders().forEach((s) => s.track?.stop());
      this.pc?.close();
    } catch {
      // sudah tertutup
    }
    this.dc = null;
    this.pc = null;
    this.onLink('idle');
  }
}

// ---------------------------------------------------------------------------
// Penerima (Monitor)
// ---------------------------------------------------------------------------
export function startAnnouncementReceiver(
  key: string,
  audioEl: HTMLAudioElement,
  onPlaying: (playing: boolean) => void
): () => void {
  let pc: RTCPeerConnection | null = null;
  let currentSid = '';
  const unsubs: Array<() => void> = [];
  let chunks: ArrayBuffer[] = [];
  let mime = 'audio/webm';
  let objectUrl: string | null = null;

  const teardown = () => {
    try {
      pc?.close();
    } catch {
      // sudah tertutup
    }
    pc = null;
    audioEl.pause();
    audioEl.srcObject = null;
    onPlaying(false);
  };

  const stopOffer = onValue(ref(rtdb, `${base(key)}/sig/offer`), (snap) => {
    const offer = snap.val() as SignalDesc | null;
    if (!offer || offer.sid === currentSid) return;
    currentSid = offer.sid;
    teardown();
    for (const u of unsubs.splice(0)) u();

    const conn = new RTCPeerConnection(RTC_CONFIG);
    pc = conn;
    conn.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      void push(ref(rtdb, `${base(key)}/sig/iceCallee`), {
        sid: offer.sid,
        candidate: ev.candidate.toJSON(),
      } satisfies SignalIce).catch(() => undefined);
    };
    conn.ontrack = (ev) => {
      audioEl.srcObject = ev.streams[0] ?? new MediaStream([ev.track]);
      void audioEl.play().then(() => onPlaying(true)).catch(() => undefined);
    };
    conn.onconnectionstatechange = () => {
      if (conn.connectionState === 'disconnected' || conn.connectionState === 'failed') {
        onPlaying(false);
      }
    };
    conn.ondatachannel = (ev) => {
      const ch = ev.channel;
      ch.binaryType = 'arraybuffer';
      chunks = [];
      ch.onmessage = (m) => {
        if (typeof m.data === 'string') {
          try {
            const msg = JSON.parse(m.data) as { t: string; mime?: string };
            if (msg.t === 'meta') {
              mime = msg.mime || 'audio/webm';
              chunks = [];
            } else if (msg.t === 'end') {
              if (objectUrl) URL.revokeObjectURL(objectUrl);
              objectUrl = URL.createObjectURL(new Blob(chunks, { type: mime }));
              audioEl.srcObject = null;
              audioEl.src = objectUrl;
              audioEl.onended = () => {
                onPlaying(false);
                if (ch.readyState === 'open') ch.send(JSON.stringify({ t: 'played' }));
              };
              // Rekaman diterima utuh -> siap; diputar saat Remote menekan Play.
              if (ch.readyState === 'open') ch.send(JSON.stringify({ t: 'ready' }));
            } else if (msg.t === 'play') {
              audioEl.currentTime = 0;
              audioEl.playbackRate = 1;
              void audioEl.play().then(() => onPlaying(true)).catch(() => undefined);
            }
          } catch {
            // abaikan
          }
        } else {
          chunks.push(m.data as ArrayBuffer);
        }
      };
    };

    unsubs.push(
      onChildAdded(ref(rtdb, `${base(key)}/sig/iceCaller`), (s) => {
        const v = s.val() as SignalIce | null;
        if (!v || v.sid !== offer.sid) return;
        void conn.addIceCandidate(v.candidate).catch(() => undefined);
      })
    );

    void (async () => {
      try {
        await conn.setRemoteDescription({ type: offer.type, sdp: offer.sdp });
        const answer = await conn.createAnswer();
        await conn.setLocalDescription(answer);
        await set(ref(rtdb, `${base(key)}/sig/answer`), {
          sid: offer.sid,
          type: answer.type,
          sdp: answer.sdp ?? '',
        } satisfies SignalDesc);
      } catch (error) {
        console.error('Announcement answer:', error);
      }
    })();
  });

  return () => {
    stopOffer();
    for (const u of unsubs) u();
    teardown();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  };
}

/** Status pengumuman untuk banner Monitor. */
export function useAnnounceStatus(key: string, enabled: boolean): AnnounceStatus | null {
  const [status, setStatus] = useState<AnnounceStatus | null>(null);
  useEffect(() => {
    if (!enabled) return;
    return onValue(
      ref(rtdb, `${base(key)}/status`),
      (snap) => setStatus((snap.val() as AnnounceStatus | null) ?? null),
      () => undefined
    );
  }, [key, enabled]);
  return status;
}
