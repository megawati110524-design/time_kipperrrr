import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

const KEY = 'debate_timer_zoom';
const EVENT = 'debate-timer-zoom';
const MIN_PX = 32;

const readZoom = () => {
  try {
    const n = Number(localStorage.getItem(KEY));
    return n >= 40 && n <= 100 ? n : 100;
  } catch {
    return 100;
  }
};

/** Total luapan vertikal halaman, di luar area timer itu sendiri. */
function overflowScore(scene: Element): number {
  const root = document.documentElement;
  let total =
    Math.max(0, root.scrollHeight - root.clientHeight) +
    Math.max(0, root.scrollWidth - root.clientWidth);
  document.body.querySelectorAll<HTMLElement>('*').forEach((el) => {
    if (scene.contains(el) || !el.clientHeight) return;
    total += Math.max(0, el.scrollHeight - el.clientHeight);
  });
  return total;
}

function insideAncestors(el: Element): boolean {
  const r = el.getBoundingClientRect();
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const b = p.getBoundingClientRect();
    if (r.top < b.top - 2 || r.bottom > b.bottom + 2) return false;
  }
  return true;
}

type Props = React.HTMLAttributes<HTMLDivElement> & { 'data-testid'?: string };

export const FitTimer: React.FC<Props> = ({ className = '', style, children, ...rest }) => {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(readZoom);
  const fitRef = useRef<() => void>(() => undefined);
  const length = String(children).length;

  fitRef.current = () => {
    const wrap = box.current;
    const el = text.current;
    if (!wrap || !el || !wrap.clientWidth) return;
    const scene = wrap.closest('.timer-flip-scene') ?? wrap;
    const apply = (px: number) => {
      el.style.fontSize = `${px}px`;
    };
    apply(MIN_PX);
    const base = overflowScore(scene);
    const width = wrap.clientWidth;
    let low = MIN_PX;
    let high = Math.floor(window.innerHeight * 0.65);
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      apply(mid);
      const fits =
        el.scrollWidth <= width * 0.97 && insideAncestors(wrap) && overflowScore(scene) <= base + 2;
      if (fits) low = mid;
      else high = mid - 1;
    }
    const size = Math.max(MIN_PX, Math.floor((low * zoom) / 100));
    apply(size);
    wrap.closest<HTMLElement>('.timer-flip-card')?.style.setProperty('--fit', `${size}px`);
  };

  useLayoutEffect(() => {
    fitRef.current();
  }, [zoom, length, className]);

  useEffect(() => {
    let timer = 0;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fitRef.current(), 120);
    };
    const sync = () => setZoom(readZoom());
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    const events = ['resize', 'orientationchange'];
    events.forEach((e) => window.addEventListener(e, schedule));
    document.addEventListener('fullscreenchange', schedule);
    window.addEventListener(EVENT, sync);
    void document.fonts?.ready.then(schedule);
    schedule();
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      events.forEach((e) => window.removeEventListener(e, schedule));
      document.removeEventListener('fullscreenchange', schedule);
      window.removeEventListener(EVENT, sync);
    };
  }, []);

  const change = (value: number) => {
    const next = Math.min(100, Math.max(40, value));
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      // penyimpanan tidak tersedia
    }
    setZoom(next);
    window.dispatchEvent(new Event(EVENT));
  };

  const button =
    'h-8 min-w-8 px-2 rounded-lg border border-current/25 text-xs font-bold cursor-pointer disabled:opacity-30';

  return (
    <div ref={box} className="w-full min-w-0 flex flex-col items-center">
      <div ref={text} {...rest} className={`${className} whitespace-nowrap`} style={style}>
        {children}
      </div>
      <div className="flex items-center gap-1.5 mt-1 opacity-70 text-zinc-700 dark:text-zinc-200">
        <button type="button" className={button} aria-label="Perkecil timer" disabled={zoom <= 40} onClick={() => change(zoom - 10)}>
          −
        </button>
        <button type="button" className={button} aria-pressed={zoom === 100} onClick={() => change(100)}>
          {zoom === 100 ? 'Auto' : `${zoom}% · Auto`}
        </button>
        <button type="button" className={button} aria-label="Perbesar timer" disabled={zoom >= 100} onClick={() => change(zoom + 10)}>
          +
        </button>
      </div>
    </div>
  );
};
