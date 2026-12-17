import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Send, XCircle, X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { CommandRecord, DebateLanguage } from '../types/debate';

interface CommandStatusToastProps {
  records: CommandRecord[];
  language: DebateLanguage;
}

const LABELS: Record<string, { id: string; en: string }> = {
  START_TIMER: { id: 'Mulai', en: 'Start' },
  PAUSE_TIMER: { id: 'Jeda', en: 'Pause' },
  RESUME_TIMER: { id: 'Lanjutkan', en: 'Resume' },
  RESET_TIMER: { id: 'Reset timer', en: 'Reset timer' },
  STOP_MAIN_TIMER: { id: 'Hentikan timer', en: 'Stop timer' },
  ADJUST_TIME: { id: 'Ubah waktu', en: 'Adjust time' },
  SET_REMAINING_TIME: { id: 'Atur sisa waktu', en: 'Set remaining time' },
  RESTORE_INITIAL_DURATION: { id: 'Pulihkan durasi', en: 'Restore duration' },
  START_POI: { id: 'Ada interupsi', en: 'POI requested' },
  ACCEPT_POI: { id: 'Terima interupsi', en: 'Accept POI' },
  REJECT_POI: { id: 'Tolak interupsi', en: 'Reject POI' },
  END_POI: { id: 'Akhiri interupsi', en: 'End POI' },
  POI_UNAVAILABLE: { id: 'Interupsi tidak tersedia', en: 'POI unavailable' },
  PAUSE_OVERTIME: { id: 'Jeda waktu tambahan', en: 'Pause overtime' },
  RESUME_OVERTIME: { id: 'Lanjut waktu tambahan', en: 'Resume overtime' },
  STOP_OVERTIME: { id: 'Hentikan waktu tambahan', en: 'Stop overtime' },
  SET_OVERTIME_REMAINING: { id: 'Atur waktu tambahan', en: 'Set overtime' },
  NEXT_SESSION: { id: 'Sesi berikutnya', en: 'Next session' },
  PREV_SESSION: { id: 'Sesi sebelumnya', en: 'Previous session' },
  SELECT_SESSION: { id: 'Pilih sesi', en: 'Select session' },
  SKIP_SESSION: { id: 'Lewati sesi', en: 'Skip session' },
  REPEAT_SESSION: { id: 'Ulangi sesi', en: 'Repeat session' },
  RETURN_TO_ACTIVE_SESSION: { id: 'Kembali ke sesi aktif', en: 'Back to active session' },
  UPDATE_CONFIG: { id: 'Simpan pengaturan', en: 'Save settings' },
  UPDATE_BELL_CONFIG: { id: 'Pengaturan bel', en: 'Bell settings' },
  UPDATE_VOICE_CONFIG: { id: 'Pengaturan suara', en: 'Voice settings' },
  SET_LANGUAGE: { id: 'Ganti bahasa', en: 'Change language' },
  START_ALLOCATION_SPIN: { id: 'Mulai pengundian', en: 'Start draw' },
  PROCEED_STAGE: { id: 'Lanjut tahap', en: 'Next stage' },
  PREV_STAGE: { id: 'Tahap sebelumnya', en: 'Previous stage' },
  END_MATCH: { id: 'Akhiri pertandingan', en: 'End match' },
  CANCEL_MATCH: { id: 'Batalkan pertandingan', en: 'Cancel match' },
  RESTART_MATCH: { id: 'Mulai ulang', en: 'Restart' },
  REMATCH: { id: 'Rematch', en: 'Rematch' },
};

const AUTO_HIDE_SUCCESS_MS = 2500;
const AUTO_HIDE_FAILURE_MS = 7000;

export const CommandStatusToast: React.FC<CommandStatusToastProps> = ({ records, language }) => {
  const t = getTranslations(language);
  const [dismissed, setDismissed] = useState<Record<string, true>>({});
  const [, force] = useState(0);

  // Perbarui agar item selesai hilang otomatis.
  useEffect(() => {
    const id = window.setInterval(() => force((n) => n + 1), 500);
    return () => window.clearInterval(id);
  }, []);

  const now = Date.now();
  const visible = records
    .filter((r) => {
      if (dismissed[r.commandId]) return false;
      if (r.status === 'BERHASIL') return now - r.updatedAtMs < AUTO_HIDE_SUCCESS_MS;
      if (r.status === 'GAGAL') return now - r.updatedAtMs < AUTO_HIDE_FAILURE_MS;
      return true;
    })
    .slice(0, 3);

  if (visible.length === 0) return null;

  const reasonText = (reason?: string) => {
    switch (reason) {
      case 'OFFLINE':
        return t.cmdFailOffline;
      case 'TIMEOUT':
      case 'FAILED':
        return t.cmdFailTimeout;
      case 'NO_ACK':
        return t.cmdFailNoAck;
      case 'REJECTED':
        return t.cmdFailRejected;
      case 'CONFLICT':
        return t.cmdFailConflict;
      default:
        return '';
    }
  };

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-[70] flex flex-col gap-1.5 w-[min(92vw,360px)] pointer-events-none"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
      aria-live="polite"
    >
      {visible.map((r) => {
        const label = LABELS[r.type]?.[language] ?? r.type;
        const tone =
          r.status === 'BERHASIL'
            ? 'border-emerald-500/50 bg-emerald-600 text-white'
            : r.status === 'GAGAL'
            ? 'border-red-500/50 bg-red-600 text-white'
            : r.status === 'DITERIMA'
            ? 'border-sky-500/50 bg-sky-600 text-white'
            : 'border-zinc-500/40 bg-zinc-800 text-white';
        const statusLabel =
          r.status === 'BERHASIL'
            ? t.cmdSuccess
            : r.status === 'GAGAL'
            ? t.cmdFailed
            : r.status === 'DITERIMA'
            ? t.cmdReceived
            : t.cmdSent;
        const Icon =
          r.status === 'BERHASIL'
            ? CheckCircle2
            : r.status === 'GAGAL'
            ? XCircle
            : r.status === 'DITERIMA'
            ? Loader2
            : Send;
        return (
          <div
            key={r.commandId}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 shadow-lg ${tone}`}
            role="status"
          >
            <Icon
              className={`w-4 h-4 mt-0.5 shrink-0 ${r.status === 'DITERIMA' ? 'animate-spin' : ''}`}
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate">
                {label} · {statusLabel}
              </div>
              {r.status === 'DITERIMA' && (
                <div className="text-[11px] opacity-85">{t.cmdWaitingDevice}</div>
              )}
              {r.status === 'GAGAL' && reasonText(r.reason) && (
                <div className="text-[11px] opacity-90">{reasonText(r.reason)}</div>
              )}
            </div>
            {r.status === 'GAGAL' && (
              <button
                type="button"
                aria-label={t.close}
                onClick={() => setDismissed((d) => ({ ...d, [r.commandId]: true }))}
                className="shrink-0 p-0.5 rounded-md hover:bg-white/15 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
