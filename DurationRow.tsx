import React, { useEffect, useState } from 'react';

interface DurationRowProps {
  label: string;
  currentMs: number;
  minMs: number;
  maxMs: number;
  rangeHint: string;
  /** true bila perubahan memengaruhi sesi yang sedang aktif atau selisihnya besar -> butuh konfirmasi. */
  needsConfirm: boolean;
  note?: string;
  disabled?: boolean;
  disabledReason?: string;
  labels: { current: string; next: string; save: string; confirm: string };
  onSave: (ms: number) => void;
}

const fmt = (ms: number) => {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

export const DurationRow: React.FC<DurationRowProps> = ({
  label,
  currentMs,
  minMs,
  maxMs,
  rangeHint,
  needsConfirm,
  note,
  disabled,
  disabledReason,
  labels,
  onSave,
}) => {
  const [min, setMin] = useState(Math.floor(currentMs / 60000));
  const [sec, setSec] = useState(Math.round((currentMs % 60000) / 1000));
  const [confirming, setConfirming] = useState(false);

  // Ikuti nilai terbaru dari server (mis. diubah dari perangkat lain).
  useEffect(() => {
    setMin(Math.floor(currentMs / 60000));
    setSec(Math.round((currentMs % 60000) / 1000));
    setConfirming(false);
  }, [currentMs]);

  const nextMs = (min * 60 + sec) * 1000;
  const changed = nextMs !== currentMs;
  const valid = Number.isFinite(nextMs) && nextMs >= minMs && nextMs <= maxMs;
  const input =
    'w-16 h-10 rounded-xl border border-zinc-300 dark:border-white/15 bg-white dark:bg-zinc-900 px-2 font-mono-tabular text-center font-bold disabled:opacity-40';

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-white/10 p-3 space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold">{label}</span>
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
          {labels.current}: <span className="font-mono-tabular font-bold">{fmt(currentMs)}</span>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={60}
          value={min}
          disabled={disabled}
          onChange={(e) => {
            setMin(Math.max(0, Math.min(60, Math.trunc(Number(e.target.value)) || 0)));
            setConfirming(false);
          }}
          aria-label={`${label} (min)`}
          className={input}
        />
        <span className="font-bold">:</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={59}
          value={sec}
          disabled={disabled}
          onChange={(e) => {
            setSec(Math.max(0, Math.min(59, Math.trunc(Number(e.target.value)) || 0)));
            setConfirming(false);
          }}
          aria-label={`${label} (dtk)`}
          className={input}
        />
        <button
          type="button"
          disabled={disabled || !changed || !valid}
          onClick={() => {
            if (needsConfirm && !confirming) {
              setConfirming(true);
              return;
            }
            setConfirming(false);
            onSave(nextMs);
          }}
          className="min-h-[40px] px-4 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {confirming ? labels.confirm : labels.save}
        </button>
      </div>
      {changed && (
        <p className="text-[11px]">
          {labels.next}: <span className="font-mono-tabular font-bold">{fmt(nextMs)}</span>
          {!valid && <span className="text-red-600 dark:text-red-400"> · {rangeHint}</span>}
        </p>
      )}
      {note && <p className="text-[11px] text-amber-600 dark:text-amber-400">{note}</p>}
      {disabled && disabledReason && (
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{disabledReason}</p>
      )}
    </div>
  );
};
