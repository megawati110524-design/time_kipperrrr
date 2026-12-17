import React from 'react';
import { ArrowLeft, Laptop, Smartphone, Tablet } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import { VantaBackground } from './VantaBackground';
import type { DebateLanguage, DeviceCategory, ThemeMode } from '../types/debate';

interface DeviceSelectionScreenProps {
  language: DebateLanguage;
  theme: ThemeMode;
  detectedDevice: DeviceCategory;
  selectedDevice: DeviceCategory;
  onSelectDevice: (device: DeviceCategory) => void;
  onContinue: () => void;
  onBack: () => void;
}

export const DeviceSelectionScreen: React.FC<DeviceSelectionScreenProps> = ({
  language,
  theme,
  detectedDevice,
  selectedDevice,
  onSelectDevice,
  onContinue,
  onBack,
}) => {
  const t = getTranslations(language);

  const devices: {
    id: DeviceCategory;
    title: string;
    desc: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'mobile',
      title: t.deviceMobile,
      desc: t.deviceMobileDesc,
      icon: <Smartphone className="w-6 h-6" />,
    },
    {
      id: 'tablet',
      title: t.deviceTablet,
      desc: t.deviceTabletDesc,
      icon: <Tablet className="w-6 h-6" />,
    },
    {
      id: 'computer',
      title: t.deviceComputer,
      desc: t.deviceComputerDesc,
      icon: <Laptop className="w-6 h-6" />,
    },
  ];

  return (
    <div className="relative overflow-hidden min-h-screen w-full bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 flex flex-col justify-between p-6 sm:p-10">
      <VantaBackground theme={theme} />
      <div className="relative z-10 max-w-4xl w-full mx-auto">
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
            {t.deviceTitle}
          </h1>
          <p className="mt-2 text-base text-zinc-600 dark:text-zinc-400">{t.deviceSubtitle}</p>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          {devices.map((item) => {
            const isSelected = selectedDevice === item.id;
            const isDetected = detectedDevice === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`device-card-${item.id}`}
                onClick={() => onSelectDevice(item.id)}
                className={`text-left rounded-3xl p-6 transition-all cursor-pointer flex flex-col justify-between min-h-[190px] border ${
                  isSelected
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white shadow-xl'
                    : 'glass-surface text-zinc-900 dark:text-zinc-100 hover:border-zinc-400 dark:hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                      isSelected
                        ? 'bg-white/15 dark:bg-zinc-900/10'
                        : 'bg-zinc-200/70 dark:bg-white/10'
                    }`}
                  >
                    {item.icon}
                  </div>
                  {isDetected && (
                    <span
                      className={`text-xs font-medium ${
                        isSelected
                          ? 'text-zinc-300 dark:text-zinc-600'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {t.detectedLabel}
                    </span>
                  )}
                </div>

                <div className="mt-6">
                  <h2 className="font-display text-lg font-bold">{item.title}</h2>
                  <p
                    className={`mt-1.5 text-sm leading-relaxed ${
                      isSelected
                        ? 'text-zinc-300 dark:text-zinc-700'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative z-10 max-w-4xl w-full mx-auto mt-8 flex justify-end">
        <button
          type="button"
          data-testid="device-continue-btn"
          onClick={onContinue}
          className="min-h-[48px] px-8 py-3 rounded-2xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 font-semibold text-sm hover:opacity-90 transition cursor-pointer"
        >
          {t.continueBtn}
        </button>
      </div>
    </div>
  );
};
