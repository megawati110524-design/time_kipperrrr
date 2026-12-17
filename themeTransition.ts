import type React from 'react';
import { flushSync } from 'react-dom';

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => { finished: Promise<void> };
};

export function triggerThemeRadialTransition(
  event: React.MouseEvent | { clientX?: number; clientY?: number } | undefined,
  applyThemeChange: () => void
): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    applyThemeChange();
    return;
  }

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const doc = document as ViewTransitionDoc;
  if (prefersReducedMotion || typeof doc.startViewTransition !== 'function') {
    applyThemeChange();
    return;
  }

  const x =
    event && 'clientX' in event && typeof event.clientX === 'number' && event.clientX > 0
      ? event.clientX
      : window.innerWidth - 44;
  const y =
    event && 'clientY' in event && typeof event.clientY === 'number' && event.clientY > 0
      ? event.clientY
      : 32;

  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const root = document.documentElement;
  root.style.setProperty('--vt-x', `${x}px`);
  root.style.setProperty('--vt-y', `${y}px`);
  root.style.setProperty('--vt-r', `${Math.ceil(maxRadius)}px`);

  try {
    doc.startViewTransition(() => {
      flushSync(() => {
        applyThemeChange();
      });
    });
  } catch {
    applyThemeChange();
  }
}
