import React, { useEffect, useRef } from 'react';
import type { ThemeMode } from '../types/debate';

interface VantaBackgroundProps {
  theme: ThemeMode;
  className?: string;
}

/**
 * Decorative particle-network background (Vanta NET), tuned to be quiet:
 * few small neutral dots, very faint links, slow drift, no pointer/touch interaction.
 *
 * - Purely decorative: aria-hidden, pointer-events none, never wraps content.
 * - A static CSS dot pattern is always rendered underneath, so the page looks right
 *   while the effect loads, offline, with reduced motion, on low-end devices or without WebGL.
 * - Library is lazy-loaded after first paint; failures are swallowed.
 * - One instance per mount, destroyed on unmount; theme changes use setOptions (no re-init, no flash).
 */

type VantaLike = {
  destroy?: () => void;
  resize?: () => void;
  setOptions?: (options: Record<string, unknown>) => void;
};

function canUseWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  if (nav.connection?.saveData) return true;
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2) return true;
  return false;
}

function paletteFor(theme: ThemeMode) {
  return theme === 'dark'
    ? { color: 0x71717a, backgroundColor: 0x09090b }
    : { color: 0xa1a1aa, backgroundColor: 0xfafafa };
}

function pointsForViewport(width: number): number {
  if (width < 640) return 6; // phones: light
  if (width < 1100) return 8; // tablets
  return 10; // laptop / desktop: slightly richer, still calm
}

export const VantaBackground: React.FC<VantaBackgroundProps> = ({ theme, className = '' }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<VantaLike | null>(null);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || isLowEndDevice() || !canUseWebGL()) return;

    let cancelled = false;
    let ro: ResizeObserver | undefined;

    // Start after first paint so the effect never blocks initial render.
    const start = () => {
      void Promise.all([import('three'), import('vanta/dist/vanta.net.min')])
        .then(([THREE, netModule]) => {
          if (cancelled || !hostRef.current) return;
          const NET = netModule.default;
          const palette = paletteFor(themeRef.current);
          try {
            instanceRef.current = NET({
              el: hostRef.current,
              THREE,
              mouseControls: false,
              touchControls: false,
              gyroControls: false,
              minHeight: 200,
              minWidth: 200,
              scale: 1,
              scaleMobile: 1,
              color: palette.color,
              backgroundColor: palette.backgroundColor,
              points: pointsForViewport(window.innerWidth),
              maxDistance: 16,
              spacing: 20,
              showDots: true,
            });
            if (typeof ResizeObserver !== 'undefined') {
              ro = new ResizeObserver(() => instanceRef.current?.resize?.());
              ro.observe(hostRef.current);
            }
          } catch {
            instanceRef.current = null; // static CSS pattern remains
          }
        })
        .catch(() => {
          // Offline / chunk unavailable: static pattern remains.
        });
    };

    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number })
      .requestIdleCallback;
    const handle = idle ? idle(start) : window.setTimeout(start, 120);

    return () => {
      cancelled = true;
      ro?.disconnect();
      if (!idle) window.clearTimeout(handle as number);
      try {
        instanceRef.current?.destroy?.();
      } catch {
        // ignore cleanup error
      }
      instanceRef.current = null;
    };
  }, []);

  // Theme change: update colours in place (no re-initialisation, no flash).
  useEffect(() => {
    const palette = paletteFor(theme);
    try {
      instanceRef.current?.setOptions?.(palette);
    } catch {
      // ignore
    }
  }, [theme]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`vanta-static-dots pointer-events-none absolute inset-0 -z-0 opacity-70 ${className}`}
    />
  );
};
