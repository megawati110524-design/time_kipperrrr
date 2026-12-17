import { useEffect, useState, type RefObject } from 'react';
import type { MobileLayoutMode, MobileLayoutStyle, MobileOrientation } from '../types/debate';

export type ViewportLayoutTier = 'desktop' | 'portrait' | 'landscape' | 'split-screen';

export interface ViewportMetrics {
  width: number;
  height: number;
  layoutTier: ViewportLayoutTier;
  isPortrait: boolean;
  isLandscape: boolean;
  isSplitScreen: boolean;
  isCompactHeight: boolean;
}

export function resolveViewportLayoutTier(params: {
  width: number;
  height: number;
  context: 'monitor' | 'remote';
  explicitMobileMode?: MobileLayoutMode;
  explicitOrientation?: MobileOrientation;
  explicitLayoutStyle?: MobileLayoutStyle;
}): ViewportLayoutTier {
  const {
    width,
    height,
    context,
    explicitMobileMode,
    explicitOrientation,
    explicitLayoutStyle,
  } = params;

  const w = Math.max(1, width);
  const h = Math.max(1, height);

  if (explicitMobileMode === 'split') {
    return 'split-screen';
  }

  // Real Android Multi-Window / Split Screen viewport proportions:
  // Compact height (<= 520px) with portrait or near-square width (<= 640px).
  if (w <= 640 && h <= 520 && h / w >= 0.72) {
    return 'split-screen';
  }

  // Mobile landscape or resized narrow short window (width > height, short viewport)
  if (w > h && h <= 560) {
    return 'landscape';
  }

  if (context === 'remote') {
    if (explicitLayoutStyle === 'desktop-style' && w >= 768 && h >= 540) {
      return 'desktop';
    }
    if (w > h && (explicitOrientation === 'landscape' || h <= 620)) {
      return 'landscape';
    }
    if (w < 768) {
      return 'portrait';
    }
    return explicitOrientation === 'landscape' ? 'landscape' : 'portrait';
  }

  // Monitor Dashboard context: stay on Desktop layout on laptop/desktop/tablet landscape,
  // and cleanly adapt to Portrait/Landscape/Split when window is mobile-sized.
  if (w < 640) {
    return 'portrait';
  }

  return 'desktop';
}

export function useViewportMode(params: {
  containerRef?: RefObject<HTMLElement | null>;
  context: 'monitor' | 'remote';
  explicitMobileMode?: MobileLayoutMode;
  explicitOrientation?: MobileOrientation;
  explicitLayoutStyle?: MobileLayoutStyle;
}): ViewportMetrics {
  const {
    containerRef,
    context,
    explicitMobileMode,
    explicitOrientation,
    explicitLayoutStyle,
  } = params;

  const readWindowSize = () => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  const [size, setSize] = useState(readWindowSize);

  useEffect(() => {
    const updateFromElementOrWindow = () => {
      const el = containerRef?.current;
      const vv = typeof window !== 'undefined' ? window.visualViewport : null;
      const w =
        el && el.clientWidth > 0
          ? el.clientWidth
          : vv?.width && vv.width > 0
          ? Math.round(vv.width)
          : window.innerWidth;
      const h =
        el && el.clientHeight > 0
          ? el.clientHeight
          : vv?.height && vv.height > 0
          ? Math.round(vv.height)
          : window.innerHeight;
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    updateFromElementOrWindow();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef?.current) {
      ro = new ResizeObserver(updateFromElementOrWindow);
      ro.observe(containerRef.current);
    }

    window.addEventListener('resize', updateFromElementOrWindow);
    window.addEventListener('orientationchange', updateFromElementOrWindow);
    window.visualViewport?.addEventListener('resize', updateFromElementOrWindow);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateFromElementOrWindow);
      window.removeEventListener('orientationchange', updateFromElementOrWindow);
      window.visualViewport?.removeEventListener('resize', updateFromElementOrWindow);
    };
  }, [containerRef]);

  const layoutTier = resolveViewportLayoutTier({
    width: size.width,
    height: size.height,
    context,
    explicitMobileMode,
    explicitOrientation,
    explicitLayoutStyle,
  });

  return {
    width: size.width,
    height: size.height,
    layoutTier,
    isPortrait: layoutTier === 'portrait',
    isLandscape: layoutTier === 'landscape',
    isSplitScreen: layoutTier === 'split-screen',
    isCompactHeight: size.height <= 520,
  };
}
