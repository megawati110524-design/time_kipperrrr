import React, { useEffect, useRef } from 'react';

interface WheelColumnProps {
  values: number[];
  selected: number;
  label: string;
  onChange: (val: number) => void;
}

const ITEM_HEIGHT = 40;

const WheelColumn: React.FC<WheelColumnProps> = ({ values, selected, label, onChange }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isProgrammaticScroll = useRef(false);
  const scrollTimer = useRef<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const idx = values.indexOf(selected);
    if (idx < 0) return;
    const targetTop = idx * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      isProgrammaticScroll.current = true;
      el.scrollTo({ top: targetTop, behavior: 'smooth' });
      const tid = window.setTimeout(() => {
        isProgrammaticScroll.current = false;
      }, 220);
      return () => window.clearTimeout(tid);
    }
  }, [selected, values]);

  const handleScroll = () => {
    if (isProgrammaticScroll.current) return;
    if (scrollTimer.current) {
      window.clearTimeout(scrollTimer.current);
    }
    scrollTimer.current = window.setTimeout(() => {
      const el = containerRef.current;
      if (!el) return;
      const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(values.length - 1, idx));
      const snappedTop = clamped * ITEM_HEIGHT;
      if (Math.abs(el.scrollTop - snappedTop) > 1) {
        el.scrollTo({ top: snappedTop, behavior: 'smooth' });
      }
      if (values[clamped] !== selected) {
        onChange(values[clamped]);
      }
    }, 85);
  };

  const selectValue = (val: number, idx: number) => {
    const el = containerRef.current;
    if (el) {
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
    }
    onChange(val);
  };

  return (
    <div className="flex flex-col items-center">
      <span className="text-[11px] font-medium tracking-wide text-zinc-500 dark:text-zinc-400 mb-1.5">
        {label}
      </span>
      <div className="relative h-[160px] w-20 overflow-hidden rounded-2xl bg-zinc-100/80 dark:bg-zinc-900/75 border border-zinc-200/80 dark:border-white/10">
        {/* Center selection highlight bar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 right-1.5 top-[60px] h-[40px] rounded-xl bg-white dark:bg-zinc-800 shadow-sm border border-zinc-200 dark:border-white/15"
        />
        {/* Top and bottom fade masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-14 z-10 bg-gradient-to-b from-zinc-100 via-zinc-100/75 to-transparent dark:from-zinc-900 dark:via-zinc-900/75"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 z-10 bg-gradient-to-t from-zinc-100 via-zinc-100/75 to-transparent dark:from-zinc-900 dark:via-zinc-900/75"
        />

        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="relative z-0 h-full overflow-y-auto snap-y snap-mandatory no-scrollbar py-[60px]"
          style={{ WebkitOverflowScrolling: 'touch' }}
          aria-label={label}
        >
          {values.map((val, idx) => {
            const isSelected = val === selected;
            return (
              <button
                key={val}
                type="button"
                onClick={() => selectValue(val, idx)}
                className={`w-full h-[40px] snap-center flex items-center justify-center font-mono-tabular text-lg transition-all cursor-pointer ${
                  isSelected
                    ? 'font-bold text-zinc-950 dark:text-white scale-105'
                    : 'font-medium text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
              >
                {String(val).padStart(2, '0')}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ScrollWheelPickerProps {
  title: string;
  durationMs: number;
  minMinutes?: number;
  maxMinutes?: number;
  minutesLabel: string;
  secondsLabel: string;
  onChange: (nextDurationMs: number) => void;
}

export const ScrollWheelPicker: React.FC<ScrollWheelPickerProps> = ({
  title,
  durationMs,
  minMinutes = 0,
  maxMinutes = 30,
  minutesLabel,
  secondsLabel,
  onChange,
}) => {
  const totalSeconds = Math.round(durationMs / 1000);
  const currentMins = Math.floor(totalSeconds / 60);
  const currentSecs = totalSeconds % 60;

  const minuteValues = Array.from(
    { length: maxMinutes - minMinutes + 1 },
    (_, i) => minMinutes + i
  );
  const secondValues = Array.from({ length: 60 }, (_, i) => i);

  const handleMinsChange = (nextMins: number) => {
    const nextMs = Math.max(10_000, (nextMins * 60 + currentSecs) * 1000);
    onChange(nextMs);
  };

  const handleSecsChange = (nextSecs: number) => {
    const nextMs = Math.max(10_000, (currentMins * 60 + nextSecs) * 1000);
    onChange(nextMs);
  };

  return (
    <div className="glass-surface rounded-2xl p-4 flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</span>
        <span className="font-mono-tabular text-base font-bold text-zinc-950 dark:text-white">
          {String(currentMins).padStart(2, '0')}:{String(currentSecs).padStart(2, '0')}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <WheelColumn
          values={minuteValues}
          selected={currentMins}
          label={minutesLabel}
          onChange={handleMinsChange}
        />
        <span className="text-2xl font-bold text-zinc-400 dark:text-zinc-500 mt-5">:</span>
        <WheelColumn
          values={secondValues}
          selected={currentSecs}
          label={secondsLabel}
          onChange={handleSecsChange}
        />
      </div>
    </div>
  );
};
