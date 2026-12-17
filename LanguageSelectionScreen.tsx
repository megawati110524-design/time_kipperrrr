import React from 'react';
import { ArrowLeft, Globe2 } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import { VantaBackground } from './VantaBackground';
import type { ThemeMode, DebateLanguage } from '../types/debate';

interface LanguageSelectionScreenProps {
  language: DebateLanguage;
  theme: ThemeMode;
  onSelectLanguage: (lang: DebateLanguage) => void;
  onContinue: () => void;
  onBack: () => void;
}

export const LanguageSelectionScreen: React.FC<LanguageSelectionScreenProps> = ({
  language,
  theme,
  onSelectLanguage,
  onContinue,
  onBack,
}) => {
  const t = getTranslations(language);

  const options: {
    id: DebateLanguage;
    name: string;
    sample: string;
  }[] = [
    {
      id: 'id',
      name: 'Bahasa Indonesia',
      sample: 'PRO · KONTRA · Pembicara Pertama · Pidato Penutup · Interupsi · Waktu Tambahan',
    },
    {
      id: 'en',
      name: 'English',
      sample: 'GOVERNMENT · OPPOSITION · First Speaker · Closing Speech · POI · Overtime',
    },
  ];

  return (
    <div className="relative overflow-hidden min-h-screen w-full bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 flex flex-col justify-between p-6 sm:p-10">
      <VantaBackground theme={theme} />
      <div className="relative z-10 max-w-3xl w-full mx-auto">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {t.backBtn}
        </button>

        <div className="mt-8">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            {t.languageTitle}
          </h1>
          <p className="mt-2 text-base text-zinc-600 dark:text-zinc-400">{t.languageSubtitle}</p>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {options.map((opt) => {
            const active = language === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectLanguage(opt.id)}
                className={`text-left rounded-3xl p-6 border transition-all cursor-pointer flex flex-col justify-between min-h-[170px] ${
                  active
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white shadow-xl'
                    : 'glass-surface text-zinc-900 dark:text-zinc-100 hover:border-zinc-400 dark:hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Globe2 className="w-6 h-6" />
                  <span className="text-xs font-mono-tabular font-semibold uppercase">
                    {opt.id}
                  </span>
                </div>
                <div className="mt-6">
                  <div className="font-display text-xl font-bold">{opt.name}</div>
                  <p
                    className={`mt-2 text-xs leading-relaxed ${
                      active ? 'text-zinc-300 dark:text-zinc-700' : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {opt.sample}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative z-10 max-w-3xl w-full mx-auto mt-8 flex justify-end">
        <button
          type="button"
          onClick={onContinue}
          className="min-h-[48px] px-8 py-3 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold text-sm hover:opacity-90 transition cursor-pointer"
        >
          {t.continueBtn}
        </button>
      </div>
    </div>
  );
};
