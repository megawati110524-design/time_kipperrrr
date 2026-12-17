import React from 'react';
import { Maximize2, Monitor, Smartphone, Sparkles, Moon, Sun } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { DebateLanguage, MonitorDisplayMode, ThemeMode } from '../types/debate';
import { PWAInstallButton } from './PWAInstallButton';
import { VantaBackground } from './VantaBackground';

interface WelcomeScreenProps {
  theme: ThemeMode;
  language: DebateLanguage;
  monitorDisplayMode: MonitorDisplayMode;
  onToggleTheme: (e?: React.MouseEvent) => void;
  onChangeMonitorDisplayMode: (mode: MonitorDisplayMode) => void;
  onStart: () => void;
  layoutChoice: 'auto' | 'mobile' | 'desktop';
  onSelectLayout: (choice: 'auto' | 'mobile' | 'desktop') => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  theme,
  language,
  monitorDisplayMode,
  onToggleTheme,
  onChangeMonitorDisplayMode,
  onStart,
  layoutChoice,
  onSelectLayout,
}) => {
  const t = getTranslations(language);

  return (
    <div className="min-h-screen w-full relative overflow-hidden flex flex-col justify-between bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 transition-colors duration-300">
      <VantaBackground theme={theme} />
      {/* Subtle Liquid Glass atmospheric fog */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 dark:bg-[radial-gradient(ellipse_at_50%_20%,rgba(255,255,255,0.08),transparent_58%),radial-gradient(ellipse_at_80%_80%,rgba(161,161,170,0.07),transparent_50%)] bg-[radial-gradient(ellipse_at_50%_20%,rgba(24,24,27,0.06),transparent_58%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[560px] h-[340px] rounded-full blur-3xl opacity-30 dark:opacity-20 bg-zinc-400 dark:bg-white/20"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-6 sm:px-10 py-6">
        <div className="flex items-center gap-3">
          <PWAInstallButton label={t.installApp} />
        </div>
        <button
          type="button"
          onClick={(e) => onToggleTheme(e)}
          aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 dark:border-white/15 bg-white/75 dark:bg-white/10 backdrop-blur-xl px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-white dark:hover:bg-white/15 transition cursor-pointer whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span>{theme === 'dark' ? t.themeLight : t.themeDark}</span>
        </button>
      </header>

      {/* Center Focal Brand & Primary Action */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
        <div className="max-w-2xl w-full flex flex-col items-center">
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-zinc-950 dark:text-white text-balance leading-[1.08]">
            THE DEBATE TIMEKEEPER
          </h1>
          <p className="mt-4 text-base sm:text-lg text-zinc-600 dark:text-zinc-400 max-w-lg text-balance">
            {t.welcomeSubtitle}
          </p>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={onStart}
            className="mt-10 min-h-[56px] min-w-[240px] px-10 py-4 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-display text-lg font-bold tracking-wide shadow-xl shadow-black/15 dark:shadow-black/50 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
          >
            {t.startBtn}
          </button>

          {/* Monitor Display Mode selector (Browser Normal vs Fullscreen) */}
          <div className="mt-10 flex flex-col items-center gap-2.5">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t.monitorDisplayMode}
            </span>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-200/75 dark:bg-white/10 backdrop-blur-md border border-zinc-300/60 dark:border-white/10">
              <button
                type="button"
                onClick={() => onChangeMonitorDisplayMode('normal')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                  monitorDisplayMode === 'normal'
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-900 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                {t.browserNormal}
              </button>
              <button
                type="button"
                onClick={() => onChangeMonitorDisplayMode('fullscreen')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                  monitorDisplayMode === 'fullscreen'
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-900 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                {t.fullscreenMode}
              </button>
            </div>
          </div>
          <div className="mt-3 w-full max-w-sm grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-200/75 dark:bg-white/10 border border-zinc-300/60 dark:border-white/10">
            {(
              [
                ['auto', 'Auto', Sparkles],
                ['mobile', 'Mobile Style', Smartphone],
                ['desktop', 'Desktop Style', Monitor],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={layoutChoice === value}
                onClick={() => onSelectLayout(value)}
                className={`min-h-[52px] min-w-0 flex flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium cursor-pointer transition active:scale-95 ${
                  layoutChoice === value
                    ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-900 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </main>

      <footer className="relative z-10 px-6 py-5 text-center text-xs text-zinc-500 dark:text-zinc-500">
        THE DEBATE TIMEKEEPER · v6
      </footer>
    </div>
  );
};
