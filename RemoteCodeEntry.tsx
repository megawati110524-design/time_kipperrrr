import React, { useRef, useState } from 'react';
import { fetchMatchSession, loadPreferences } from '../sync/matchSyncService';

const TEXT = {
  id: {
    title: 'Sambungkan Remote',
    hint: 'Masukkan 7 angka yang tampil di Monitor.',
    submit: 'Hubungkan',
    busy: 'Mencari…',
    confirm: 'Sambungkan ke pertandingan ini',
    back: 'Ganti kode',
    locked: 'Terlalu banyak percobaan salah. Tunggu 30 detik.',
    wrong: 'Kode tidak ditemukan. Cek angkanya, pastikan Remote di Monitor sudah aktif, dan internet tersambung.',
    digit: 'Angka ke',
  },
  en: {
    title: 'Connect Remote',
    hint: 'Enter the 7 digits shown on the Monitor.',
    submit: 'Connect',
    busy: 'Searching…',
    confirm: 'Connect to this match',
    back: 'Change code',
    locked: 'Too many wrong attempts. Wait 30 seconds.',
    wrong: 'Code not found. Check the digits, make sure Remote is on at the Monitor, and check your internet.',
    digit: 'Digit',
  },
};

const fromUrl = () =>
  (new URLSearchParams(window.location.search).get('code') ?? '').replace(/\D/g, '').slice(0, 7);

export const RemoteCodeEntry: React.FC = () => {
  const t = TEXT[loadPreferences().language];
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: 7 }, (_, i) => fromUrl()[i] ?? ''));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [found, setFound] = useState<Awaited<ReturnType<typeof fetchMatchSession>>>(null);
  const [locked, setLocked] = useState(false);
  const fails = useRef(0);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const code = digits.join('');

  const fill = (index: number, raw: string) => {
    const typed = raw.replace(/\D/g, '');
    const next = [...digits];
    if (!typed) next[index] = '';
    const start = typed.length >= 7 ? 0 : index;
    typed.slice(0, 7 - start).split('').forEach((d, i) => {
      next[start + i] = d;
    });
    setDigits(next);
    setFailed(false);
    if (typed) boxes.current[Math.min(6, start + typed.length)]?.focus();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (code.length !== 7 || busy || locked) return;
    setBusy(true);
    setFailed(false);
    const limit = new Promise<null>((r) => window.setTimeout(() => r(null), 10000));
    const match = await Promise.race([fetchMatchSession(code.slice(0, 4), code.slice(4)), limit]);
    setBusy(false);
    if (match && !match.revoked && match.matchStatus !== 'COMPLETED') {
      fails.current = 0;
      setFound(match);
      return;
    }
    setFailed(true);
    fails.current += 1;
    if (fails.current >= 5) {
      setLocked(true);
      window.setTimeout(() => {
        fails.current = 0;
        setLocked(false);
      }, 30000);
    }
  };

  if (found) {
    const c = found.config;
    return (
      <main className="min-h-dvh flex items-center justify-center bg-zinc-950 text-white p-4">
        <div className="w-full max-w-sm flex flex-col gap-3 text-center break-words">
          <p className="text-xs font-bold tracking-widest text-zinc-400">THE DEBATE TIMEKEEPER</p>
          <p className="text-3xl font-mono font-bold tracking-[0.2em]">{code}</p>
          <div className="rounded-2xl border border-zinc-700 p-4 text-sm space-y-1">
            <p className="font-bold">
              {c.motionType === 'impromptu' ? 'Impromptu Motion' : 'Prepared Motion'} · {found.language === 'en' ? 'English' : 'Bahasa Indonesia'}
            </p>
            <p>PRO: {c.teamProName || '-'}</p>
            <p>KONTRA: {c.teamKontraName || '-'}</p>
            {c.motionText && <p className="text-zinc-400">{c.motionText}</p>}
          </div>
          <button type="button" className="min-h-[52px] rounded-xl bg-white text-zinc-950 font-bold" onClick={() => window.location.assign(`/remote?r=${code}`)}>
            {t.confirm}
          </button>
          <button type="button" className="min-h-[44px] rounded-xl border border-zinc-700" onClick={() => setFound(null)}>
            {t.back}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh flex items-center justify-center bg-zinc-950 text-white p-4">
      <form onSubmit={submit} className="w-full max-w-sm flex flex-col gap-4 text-center">
        <p className="text-xs font-bold tracking-widest text-zinc-400">THE DEBATE TIMEKEEPER</p>
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <p className="text-sm text-zinc-400">{t.hint}</p>
        <div className="grid grid-cols-7 gap-1.5">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                boxes.current[i] = el;
              }}
              aria-label={`${t.digit} ${i + 1}`}
              className="w-full min-w-0 h-14 rounded-lg bg-zinc-900 border border-zinc-700 text-center text-2xl font-mono focus:border-white outline-none"
              inputMode="numeric"
              autoComplete="off"
              value={d}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const v = e.target.value;
                // Kotak sudah terisi: ambil angka yang baru diketik.
                fill(i, d && v.length === 2 ? v.replace(d, '') : v);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' && !d && i > 0) boxes.current[i - 1]?.focus();
              }}
            />
          ))}
        </div>
        {locked && <p role="alert" className="text-sm text-amber-400">{t.locked}</p>}
        {failed && !locked && (
          <p role="alert" className="text-sm text-red-400">
            {t.wrong}
          </p>
        )}
        <button type="submit" disabled={code.length !== 7 || busy || locked} className="min-h-[52px] rounded-xl bg-white text-zinc-950 font-bold disabled:opacity-40">
          {busy ? t.busy : t.submit}
        </button>
        {busy && <div className="skeleton h-24 rounded-2xl" />}
      </form>
    </main>
  );
};
