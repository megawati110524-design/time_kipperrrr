import React from 'react';
import {
  ArrowLeft,
  Monitor,
  Moon,
  RotateCcw,
  RotateCw,
  Smartphone,
  Sun,
} from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type {
  DebateLanguage,
  MobileLayoutMode,
  MobileLayoutStyle,
  MobileOrientation,
  ThemeMode,
} from '../types/debate';

interface MobileDisplaySetupScreenProps {
  theme: ThemeMode;
  language: DebateLanguage;
  mobileMode: MobileLayoutMode;
  mobileOrientation: MobileOrientation;
  mobileLayoutStyle: MobileLayoutStyle;
  isChromeDesktopSite: boolean;
  onToggleTheme: (e?: React.MouseEvent) => void;
  onSelectMobileMode: (mode: MobileLayoutMode) => void;
  onSelectOrientation: (orientation: MobileOrientation) => void;
  onSelectLayoutStyle: (style: MobileLayoutStyle) => void;
  onContinue: () => void;
  onBack: () => void;
}

const FullScreenPhoneSvg: React.FC<{ active: boolean }> = ({ active }) => (
  <svg
    viewBox="0 0 88 148"
    className="w-20 h-32 shrink-0"
    aria-hidden="true"
  >
    <rect
      x="6"
      y="4"
      width="76"
      height="140"
      rx="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      className={active ? 'opacity-90' : 'opacity-45'}
    />
    <rect
      x="11"
      y="10"
      width="66"
      height="128"
      rx="9"
      fill="currentColor"
      className={active ? 'opacity-15' : 'opacity-10'}
    />
    {/* Top identity bar */}
    <rect x="20" y="20" width="48" height="7" rx="3" fill="currentColor" opacity="0.65" />
    {/* Large central timer */}
    <rect x="18" y="42" width="52" height="22" rx="4" fill="currentColor" opacity="0.9" />
    {/* POI strip */}
    <rect x="18" y="72" width="52" height="12" rx="3" fill="currentColor" opacity="0.45" />
    {/* Bottom action dock */}
    <rect x="18" y="96" width="24" height="16" rx="4" fill="currentColor" opacity="0.85" />
    <rect x="46" y="96" width="24" height="16" rx="4" fill="currentColor" opacity="0.55" />
    <rect x="18" y="116" width="52" height="12" rx="4" fill="currentColor" opacity="0.4" />
  </svg>
);

const SplitScreenPhoneSvg: React.FC<{ active: boolean }> = ({ active }) => (
  <svg
    viewBox="0 0 88 148"
    className="w-20 h-32 shrink-0"
    aria-hidden="true"
  >
    <rect
      x="6"
      y="4"
      width="76"
      height="140"
      rx="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      className={active ? 'opacity-90' : 'opacity-45'}
    />
    {/* Other OS app occupying upper half */}
    <rect x="14" y="12" width="60" height="44" rx="6" fill="currentColor" opacity="0.08" />
    <rect x="20" y="22" width="38" height="5" rx="2.5" fill="currentColor" opacity="0.25" />
    <rect x="20" y="32" width="48" height="4" rx="2" fill="currentColor" opacity="0.18" />
    {/* Divider */}
    <rect x="34" y="61" width="20" height="3" rx="1.5" fill="currentColor" opacity="0.55" />
    {/* 100% of Debate Timekeeper split-screen window filled cleanly */}
    <rect
      x="11"
      y="68"
      width="66"
      height="70"
      rx="8"
      fill="currentColor"
      className={active ? 'opacity-18' : 'opacity-10'}
    />
    <rect x="16" y="75" width="42" height="6" rx="2.5" fill="currentColor" opacity="0.7" />
    <rect x="16" y="87" width="56" height="17" rx="4" fill="currentColor" opacity="0.9" />
    <rect x="16" y="109" width="56" height="8" rx="3" fill="currentColor" opacity="0.4" />
    {/* 7 circular icon controls row */}
    {[18, 26, 34, 42, 50, 58, 66].map((cx) => (
      <circle key={cx} cx={cx} cy="127" r="3.2" fill="currentColor" opacity="0.82" />
    ))}
  </svg>
);

export const MobileDisplaySetupScreen: React.FC<MobileDisplaySetupScreenProps> = ({
  theme,
  language,
  mobileMode,
  mobileOrientation,
  mobileLayoutStyle,
  isChromeDesktopSite,
  onToggleTheme,
  onSelectMobileMode,
  onSelectOrientation,
  onSelectLayoutStyle,
  onContinue,
  onBack,
}) => {
  const t = getTranslations(language);

  return (
    <div
      data-testid="mobile-display-setup-screen"
      className="min-h-screen w-full bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 flex flex-col justify-between p-5 sm:p-8"
    >
      <div className="max-w-4xl w-full mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 min-h-[44px] text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {t.backBtn}
          </button>

          <button
            type="button"
            onClick={(e) => onToggleTheme(e)}
            aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
            className="w-11 h-11 rounded-xl border border-zinc-300 dark:border-white/15 flex items-center justify-center hover:bg-zinc-200/60 dark:hover:bg-white/10 transition cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Page Title */}
        <div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight">
            {t.mobileSetupTitle}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
            {t.mobileSetupSubtitle}
          </p>
          {isChromeDesktopSite && (
            <p className="mt-2 text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              {t.chromeDesktopSiteDetected}
            </p>
          )}
        </div>

        {/* Two Large Mode Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            data-testid="card-mobile-fullscreen"
            onClick={() => onSelectMobileMode('fullscreen')}
            className={`text-left rounded-3xl p-6 border transition-all cursor-pointer flex items-center gap-5 min-h-[176px] ${
              mobileMode === 'fullscreen'
                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white shadow-xl'
                : 'glass-surface text-zinc-950 dark:text-zinc-50 hover:border-zinc-400 dark:hover:border-white/25'
            }`}
          >
            <FullScreenPhoneSvg active={mobileMode === 'fullscreen'} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
                {t.mobileFullScreenCardTitle}
              </div>
              <p
                className={`text-sm leading-relaxed ${
                  mobileMode === 'fullscreen'
                    ? 'text-zinc-200 dark:text-zinc-700'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.mobileFullScreenCardDesc}
              </p>
              <div
                className={`text-xs font-semibold pt-1 ${
                  mobileMode === 'fullscreen'
                    ? 'text-zinc-300 dark:text-zinc-600'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {t.mobileFullScreenOrientationTag}
              </div>
            </div>
          </button>

          <button
            type="button"
            data-testid="card-mobile-split"
            onClick={() => {
              onSelectMobileMode('split');
              onSelectOrientation('portrait');
            }}
            className={`text-left rounded-3xl p-6 border transition-all cursor-pointer flex items-center gap-5 min-h-[176px] ${
              mobileMode === 'split'
                ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white shadow-xl'
                : 'glass-surface text-zinc-950 dark:text-zinc-50 hover:border-zinc-400 dark:hover:border-white/25'
            }`}
          >
            <SplitScreenPhoneSvg active={mobileMode === 'split'} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
                {t.mobileSplitCardTitle}
              </div>
              <p
                className={`text-sm leading-relaxed ${
                  mobileMode === 'split'
                    ? 'text-zinc-200 dark:text-zinc-700'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {t.mobileSplitCardDesc}
              </p>
              <div
                className={`text-xs font-semibold pt-1 ${
                  mobileMode === 'split'
                    ? 'text-zinc-300 dark:text-zinc-600'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {t.mobileSplitOrientationTag}
              </div>
            </div>
          </button>
        </div>

        {/* Orientation Selector (Shown ONLY for Full Screen Mode; hidden in Split Screen) */}
        {mobileMode === 'fullscreen' ? (
          <section
            data-testid="mobile-orientation-section"
            className="glass-surface rounded-3xl p-5 sm:p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-bold">{t.mobileOrientationTitle}</h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
                {t.mobileOrientationApiHint}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                data-testid="btn-orientation-portrait"
                onClick={() => onSelectOrientation('portrait')}
                className={`text-left rounded-2xl p-4 sm:p-5 border transition cursor-pointer flex items-start gap-4 min-h-[96px] ${
                  mobileOrientation === 'portrait'
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                    : 'border-zinc-300 dark:border-white/15 hover:border-zinc-500'
                }`}
              >
                <RotateCcw className="w-6 h-6 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display text-base font-bold">
                    {t.mobileOrientationPortrait}
                  </div>
                  <p
                    className={`mt-1 text-xs sm:text-sm leading-relaxed ${
                      mobileOrientation === 'portrait'
                        ? 'text-zinc-300 dark:text-zinc-700'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {t.mobileOrientationPortraitDesc}
                  </p>
                </div>
              </button>

              <button
                type="button"
                data-testid="btn-orientation-landscape"
                onClick={() => onSelectOrientation('landscape')}
                className={`text-left rounded-2xl p-4 sm:p-5 border transition cursor-pointer flex items-start gap-4 min-h-[96px] ${
                  mobileOrientation === 'landscape'
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                    : 'border-zinc-300 dark:border-white/15 hover:border-zinc-500'
                }`}
              >
                <RotateCw className="w-6 h-6 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display text-base font-bold">
                    {t.mobileOrientationLandscape}
                  </div>
                  <p
                    className={`mt-1 text-xs sm:text-sm leading-relaxed ${
                      mobileOrientation === 'landscape'
                        ? 'text-zinc-300 dark:text-zinc-700'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {t.mobileOrientationLandscapeDesc}
                  </p>
                </div>
              </button>
            </div>
          </section>
        ) : (
          <section
            data-testid="mobile-split-portrait-notice"
            className="glass-surface rounded-3xl p-5 flex items-center gap-3 text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            <Smartphone className="w-5 h-5 shrink-0" />
            <span>{t.splitScreenLockedPortraitNote}</span>
          </section>
        )}

        {/* Layout Style Selector (Mobile vs Mobile Desktop-Style for Chrome Desktop Site & PWA) */}
        {mobileMode === 'fullscreen' && (
          <section className="glass-surface rounded-3xl p-5 sm:p-6 space-y-3.5">
            <h2 className="font-display text-lg font-bold">{t.mobileLayoutStyleTitle}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                data-testid="btn-style-mobile"
                onClick={() => onSelectLayoutStyle('mobile')}
                className={`text-left rounded-2xl p-4 border transition cursor-pointer flex items-start gap-3.5 min-h-[86px] ${
                  mobileLayoutStyle === 'mobile'
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                    : 'border-zinc-300 dark:border-white/15 hover:border-zinc-500'
                }`}
              >
                <Smartphone className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display text-sm sm:text-base font-bold">
                    {t.mobileStyleMobileLabel}
                  </div>
                  <p
                    className={`mt-1 text-xs leading-relaxed ${
                      mobileLayoutStyle === 'mobile'
                        ? 'text-zinc-300 dark:text-zinc-700'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {t.mobileStyleMobileDesc}
                  </p>
                </div>
              </button>

              <button
                type="button"
                data-testid="btn-style-desktop"
                onClick={() => onSelectLayoutStyle('desktop-style')}
                className={`text-left rounded-2xl p-4 border transition cursor-pointer flex items-start gap-3.5 min-h-[86px] ${
                  mobileLayoutStyle === 'desktop-style'
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                    : 'border-zinc-300 dark:border-white/15 hover:border-zinc-500'
                }`}
              >
                <Monitor className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display text-sm sm:text-base font-bold">
                    {t.mobileStyleDesktopLabel}
                  </div>
                  <p
                    className={`mt-1 text-xs leading-relaxed ${
                      mobileLayoutStyle === 'desktop-style'
                        ? 'text-zinc-300 dark:text-zinc-700'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {t.mobileStyleDesktopDesc}
                  </p>
                </div>
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Continue action */}
      <div className="max-w-4xl w-full mx-auto mt-8 flex justify-end">
        <button
          type="button"
          data-testid="mobile-setup-continue"
          onClick={onContinue}
          className="w-full sm:w-auto min-h-[50px] px-8 py-3 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold text-sm hover:opacity-90 transition cursor-pointer"
        >
          {t.continueBtn}
        </button>
      </div>
    </div>
  );
};
