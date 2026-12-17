import type {
  DeviceCategory,
  MobileLayoutMode,
  MobileLayoutStyle,
  MobileOrientation,
} from '../types/debate';

export interface DeviceSignals {
  viewportWidth: number;
  viewportHeight: number;
  screenWidth?: number;
  screenHeight?: number;
  maxTouchPoints: number;
  hasCoarsePointer: boolean;
  hasAnyHover: boolean;
  userAgent: string;
}

export interface DeviceProfile {
  detectedDevice: DeviceCategory;
  isChromeDesktopSite: boolean;
  viewportOrientation: MobileOrientation;
  recommendedLayoutStyle: MobileLayoutStyle;
}

export function normalizeMobileMode(mode?: string | null): MobileLayoutMode {
  if (mode === 'split') return 'split';
  return 'fullscreen';
}

export function detectDeviceProfile(signals: DeviceSignals): DeviceProfile {
  const vw = Math.max(1, signals.viewportWidth);
  const vh = Math.max(1, signals.viewportHeight);
  const sw = signals.screenWidth && signals.screenWidth > 0 ? signals.screenWidth : vw;
  const sh = signals.screenHeight && signals.screenHeight > 0 ? signals.screenHeight : vh;
  const ua = signals.userAgent.toLowerCase();

  const viewportOrientation: MobileOrientation = vw > vh ? 'landscape' : 'portrait';
  const minViewportDim = Math.min(vw, vh);
  const minScreenDim = Math.min(sw, sh);

  const isTouchHardware = signals.hasCoarsePointer || signals.maxTouchPoints > 0;
  const isPhoneUa = /iphone|ipod|android.*mobile|windows phone|blackberry|mobile safari/.test(ua);
  const isTabletUa = /ipad|android(?!.*mobile)|tablet/.test(ua);
  const looksLikeDesktopUa =
    !isPhoneUa && !isTabletUa && /(linux|windows nt|macintosh|x11|cros)/.test(ua);

  // Chrome "Desktop Site" on a mobile phone widens viewport CSS px (~980px portrait) and
  // spoofs a desktop Linux/Mac/Windows User-Agent, while physical touch cues (coarse pointer,
  // no fine hover, touch points > 0, and/or phone-sized physical screen dimension) remain true.
  const isChromeDesktopSiteOnPhone =
    isTouchHardware &&
    !signals.hasAnyHover &&
    (looksLikeDesktopUa || (vw >= 760 && minScreenDim < 600));

  let detectedDevice: DeviceCategory = 'computer';
  if (isPhoneUa || isChromeDesktopSiteOnPhone || (minViewportDim < 600 && isTouchHardware)) {
    detectedDevice = 'mobile';
  } else if (
    isTabletUa ||
    (isTouchHardware && minViewportDim >= 600 && minViewportDim <= 1024 && !signals.hasAnyHover)
  ) {
    detectedDevice = 'tablet';
  } else if (minViewportDim < 600) {
    detectedDevice = 'mobile';
  }

  return {
    detectedDevice,
    isChromeDesktopSite: isChromeDesktopSiteOnPhone,
    viewportOrientation,
    recommendedLayoutStyle: isChromeDesktopSiteOnPhone ? 'desktop-style' : 'mobile',
  };
}

export function readBrowserDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined') {
    return {
      detectedDevice: 'computer',
      isChromeDesktopSite: false,
      viewportOrientation: 'landscape',
      recommendedLayoutStyle: 'mobile',
    };
  }

  const hasCoarsePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  const hasAnyHover =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(any-hover: hover)').matches
      : true;

  return detectDeviceProfile({
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    screenWidth: window.screen?.width,
    screenHeight: window.screen?.height,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    hasCoarsePointer,
    hasAnyHover,
    userAgent: navigator.userAgent ?? '',
  });
}

export interface MobileConstraintInput {
  mobileMode: MobileLayoutMode;
  requestedOrientation: MobileOrientation;
  layoutStyle: MobileLayoutStyle;
  viewportWidth?: number;
  viewportHeight?: number;
  isChromeDesktopSite?: boolean;
}

export interface ResolvedMobileConstraints {
  mobileMode: MobileLayoutMode;
  effectiveOrientation: MobileOrientation;
  canChooseLandscape: boolean;
  effectiveLayoutStyle: MobileLayoutStyle;
}

export function resolveMobileConstraints(
  input: MobileConstraintInput
): ResolvedMobileConstraints {
  const mode = normalizeMobileMode(input.mobileMode);

  // Split Screen Mode strictly enforces Portrait-only and never permits Landscape.
  if (mode === 'split') {
    return {
      mobileMode: 'split',
      effectiveOrientation: 'portrait',
      canChooseLandscape: false,
      effectiveLayoutStyle: 'mobile',
    };
  }

  const effectiveStyle: MobileLayoutStyle =
    input.layoutStyle === 'desktop-style'
      ? 'desktop-style'
      : input.isChromeDesktopSite && !input.layoutStyle
      ? 'desktop-style'
      : input.layoutStyle;

  return {
    mobileMode: 'fullscreen',
    effectiveOrientation: input.requestedOrientation === 'landscape' ? 'landscape' : 'portrait',
    canChooseLandscape: true,
    effectiveLayoutStyle: effectiveStyle,
  };
}

export async function tryLockMobileOrientation(orientation: MobileOrientation): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const orientApi = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
      | undefined;
    if (orientApi && typeof orientApi.lock === 'function') {
      await orientApi.lock(orientation === 'landscape' ? 'landscape-primary' : 'portrait-primary');
      return true;
    }
  } catch {
    // Expected in non-fullscreen browsers or desktop simulations; UI remains responsive.
  }
  return false;
}
