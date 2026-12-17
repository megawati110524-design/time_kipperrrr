import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectDeviceProfile,
  normalizeMobileMode,
  resolveMobileConstraints,
} from './displaySystem.ts';

test('1. detects standard portrait smartphone via touch and small viewport', () => {
  const profile = detectDeviceProfile({
    viewportWidth: 390,
    viewportHeight: 844,
    screenWidth: 390,
    screenHeight: 844,
    maxTouchPoints: 5,
    hasCoarsePointer: true,
    hasAnyHover: false,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
  });

  assert.equal(profile.detectedDevice, 'mobile');
  assert.equal(profile.isChromeDesktopSite, false);
  assert.equal(profile.viewportOrientation, 'portrait');
  assert.equal(profile.recommendedLayoutStyle, 'mobile');
});

test('2. detects Chrome Desktop Site on touch phone even with spoofed desktop User-Agent and ~980px width', () => {
  const profile = detectDeviceProfile({
    viewportWidth: 980,
    viewportHeight: 1740,
    screenWidth: 390,
    screenHeight: 844,
    maxTouchPoints: 5,
    hasCoarsePointer: true,
    hasAnyHover: false,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
  });

  assert.equal(profile.detectedDevice, 'mobile');
  assert.equal(profile.isChromeDesktopSite, true);
  assert.equal(profile.recommendedLayoutStyle, 'desktop-style');
});

test('3. detects real laptop/desktop monitor without false Chrome Desktop Site positive', () => {
  const profile = detectDeviceProfile({
    viewportWidth: 1440,
    viewportHeight: 900,
    screenWidth: 1440,
    screenHeight: 900,
    maxTouchPoints: 0,
    hasCoarsePointer: false,
    hasAnyHover: true,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0',
  });

  assert.equal(profile.detectedDevice, 'computer');
  assert.equal(profile.isChromeDesktopSite, false);
  assert.equal(profile.viewportOrientation, 'landscape');
});

test('4. split screen mode strictly locks orientation to portrait and forbids landscape choice', () => {
  const resolved = resolveMobileConstraints({
    mobileMode: 'split',
    requestedOrientation: 'landscape',
    layoutStyle: 'desktop-style',
  });

  assert.equal(resolved.mobileMode, 'split');
  assert.equal(resolved.effectiveOrientation, 'portrait');
  assert.equal(resolved.canChooseLandscape, false);
  assert.equal(resolved.effectiveLayoutStyle, 'mobile');
});

test('5. full screen mode supports both portrait and landscape and preserves desktop-style selection', () => {
  const portrait = resolveMobileConstraints({
    mobileMode: 'fullscreen',
    requestedOrientation: 'portrait',
    layoutStyle: 'mobile',
  });
  assert.equal(portrait.effectiveOrientation, 'portrait');
  assert.equal(portrait.canChooseLandscape, true);
  assert.equal(portrait.effectiveLayoutStyle, 'mobile');

  const landscapeDesktopStyle = resolveMobileConstraints({
    mobileMode: 'fullscreen',
    requestedOrientation: 'landscape',
    layoutStyle: 'desktop-style',
  });
  assert.equal(landscapeDesktopStyle.effectiveOrientation, 'landscape');
  assert.equal(landscapeDesktopStyle.canChooseLandscape, true);
  assert.equal(landscapeDesktopStyle.effectiveLayoutStyle, 'desktop-style');
});

test('6. normalizeMobileMode migrates legacy normal value cleanly to fullscreen', () => {
  assert.equal(normalizeMobileMode('normal'), 'fullscreen');
  assert.equal(normalizeMobileMode('split'), 'split');
  assert.equal(normalizeMobileMode(undefined), 'fullscreen');
});
