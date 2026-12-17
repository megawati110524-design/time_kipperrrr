import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

/**
 * Shared marquee for team names.
 *
 * Rule: if ANY name in the group does not fit its box, EVERY name in the group
 * scrolls together (same direction, same start frame). If all names fit they are
 * rendered statically. Measurement uses real rendered widths, so it follows font,
 * size, padding, orientation, viewport and text changes.
 *
 * Marquee is local presentation only: nothing here is stored or synced.
 */

const GAP_PX = 48;
const SPEED_PX_PER_SEC = 38;
const MIN_DURATION_SEC = 6;

interface Registration {
  viewport: HTMLElement;
  content: HTMLElement;
}

interface GroupContextValue {
  active: boolean;
  reduced: boolean;
  paused: boolean;
  epoch: number;
  register: (id: string, reg: Registration | null) => void;
  requestMeasure: () => void;
}

const GroupContext = createContext<GroupContextValue | null>(null);

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

export function TeamNameMarqueeGroup({
  children,
  className,
  testId,
}: {
  children: ReactNode;
  className?: string;
  testId?: string;
}) {
  const regs = useRef(new Map<string, Registration>());
  const [overflowing, setOverflowing] = useState(false);
  const [paused, setPaused] = useState(false);
  const [epoch, setEpoch] = useState(0);
  const reduced = usePrefersReducedMotion();
  const raf = useRef(0);

  const measure = useCallback(() => {
    let anyOverflow = false;
    regs.current.forEach(({ viewport, content }) => {
      // Natural (unwrapped) text width vs. available width. 1px tolerance for subpixel rounding.
      if (content.scrollWidth > viewport.clientWidth + 1) anyOverflow = true;
    });
    setOverflowing((prev) => {
      if (prev !== anyOverflow) {
        // Restart every animation in the same commit so they start together.
        setEpoch((e) => e + 1);
      }
      return anyOverflow;
    });
  }, []);

  const requestMeasure = useCallback(() => {
    if (typeof window === 'undefined') return;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(measure);
  }, [measure]);

  const register = useCallback(
    (id: string, reg: Registration | null) => {
      if (reg) regs.current.set(id, reg);
      else regs.current.delete(id);
      requestMeasure();
    },
    [requestMeasure]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.addEventListener('resize', requestMeasure);
    window.addEventListener('orientationchange', requestMeasure);
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    void fonts?.ready.then(requestMeasure).catch(() => undefined);
    fonts?.addEventListener?.('loadingdone', requestMeasure);
    return () => {
      window.removeEventListener('resize', requestMeasure);
      window.removeEventListener('orientationchange', requestMeasure);
      fonts?.removeEventListener?.('loadingdone', requestMeasure);
      cancelAnimationFrame(raf.current);
    };
  }, [requestMeasure]);

  const value = useMemo<GroupContextValue>(
    () => ({
      active: overflowing && !reduced,
      reduced,
      paused,
      epoch,
      register,
      requestMeasure,
    }),
    [overflowing, reduced, paused, epoch, register, requestMeasure]
  );

  return (
    <GroupContext.Provider value={value}>
      <div
        className={className}
        data-testid={testId}
        data-marquee-active={value.active ? 'true' : 'false'}
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {children}
      </div>
    </GroupContext.Provider>
  );
}

/**
 * A single team name. Must be rendered inside <TeamNameMarqueeGroup>.
 * Outside a group (or with reduced motion) the full name is shown with normal wrapping.
 */
export function TeamNameMarquee({
  text,
  className,
  testId,
}: {
  text: string;
  className?: string;
  testId?: string;
}) {
  const group = useContext(GroupContext);
  const id = useId();
  const viewportRef = useRef<HTMLSpanElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const [vw, setVw] = useState(0);
  const [tw, setTw] = useState(0);

  const register = group?.register;
  const requestMeasure = group?.requestMeasure;

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content || !register) return;
    register(id, { viewport, content });
    const read = () => {
      setVw(viewport.clientWidth);
      setTw(content.scrollWidth);
      requestMeasure?.();
    };
    read();
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(read);
      ro.observe(viewport);
      ro.observe(content);
    }
    return () => {
      ro?.disconnect();
      register(id, null);
    };
  }, [id, register, requestMeasure, text]);

  if (!group) {
    return (
      <span data-testid={testId} className={`${className ?? ''} block break-words`}>
        {text}
      </span>
    );
  }

  const { active, reduced, paused, epoch } = group;
  const unit = Math.max(tw, vw) + GAP_PX;
  const leftPad = tw < vw ? (vw - tw) / 2 : 0;
  const duration = Math.max(MIN_DURATION_SEC, unit / SPEED_PX_PER_SEC);

  return (
    <span
      ref={viewportRef}
      data-testid={testId}
      className={`${className ?? ''} relative block overflow-hidden ${active ? 'team-marquee-viewport' : ''}`}
      title={active ? text : undefined}
    >
      {/* Invisible natural-width measurer: always the same element, so measurement never depends on the mode. */}
      <span
        ref={contentRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap"
      >
        {text}
      </span>
      {active ? (
        <span
          key={epoch}
          className="team-marquee-track"
          style={
            {
              '--mq-unit': `${unit}px`,
              '--mq-dur': `${duration}s`,
              animationPlayState: paused ? 'paused' : 'running',
            } as CSSProperties
          }
        >
          <span className="team-marquee-item" style={{ width: unit, paddingLeft: leftPad }}>
            {text}
          </span>
          <span aria-hidden="true" className="team-marquee-item" style={{ width: unit, paddingLeft: leftPad }}>
            {text}
          </span>
        </span>
      ) : (
        <span className={`block ${reduced ? 'whitespace-normal break-words' : 'whitespace-nowrap'}`}>{text}</span>
      )}
    </span>
  );
}
