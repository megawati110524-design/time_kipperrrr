import React, { useEffect, useRef } from 'react';
import type { DebateLanguage } from '../types/debate';

interface LoadingScreenProps {
  language: DebateLanguage;
  onReady: () => void;
}

const Bone: React.FC<{ className: string }> = ({ className }) => (
  <div className={`skeleton ${className}`} />
);

/** Kerangka halaman awal; hilang begitu aplikasi siap (tanpa jeda buatan). */
export const LoadingScreen: React.FC<LoadingScreenProps> = ({ language, onReady }) => {
  const ready = useRef(onReady);
  ready.current = onReady;

  useEffect(() => {
    let active = true;
    const fonts = document.fonts?.ready ?? Promise.resolve();
    const limit = new Promise((r) => window.setTimeout(r, 1500));
    void Promise.race([fonts, limit]).then(() => {
      if (active) ready.current();
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      role="status"
      aria-label={language === 'en' ? 'Loading' : 'Memuat'}
      className="min-h-dvh w-full bg-zinc-50 dark:bg-zinc-950 flex flex-col items-center justify-center gap-5 p-6"
    >
      <Bone className="h-10 w-4/5 max-w-xl rounded-xl" />
      <Bone className="h-4 w-3/5 max-w-sm rounded-lg" />
      <Bone className="h-14 w-60 rounded-2xl mt-4" />
      <Bone className="h-10 w-64 rounded-xl mt-4" />
      <Bone className="h-10 w-72 max-w-full rounded-xl" />
    </div>
  );
};
