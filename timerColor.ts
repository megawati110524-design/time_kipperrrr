import type { ThemeMode } from '../types/debate';

export interface TimerColorResult {
  color: string;
  textShadow?: string;
  isUrgentRed: boolean;
  shouldBlinkZero: boolean;
}

interface ColorStop {
  at: number; // 0 = 100% remaining (start), 1 = 0% remaining (end)
  rgb: [number, number, number];
}

// Light theme smooth continuous sequence:
// BLACK -> WHITE -> GRAY -> YELLOW -> ORANGE -> RED
const LIGHT_STOPS: ColorStop[] = [
  { at: 0.0, rgb: [9, 9, 11] },       // BLACK (#09090b)
  { at: 0.22, rgb: [248, 250, 252] }, // WHITE (#f8fafc)
  { at: 0.44, rgb: [113, 113, 122] }, // GRAY (#71717a)
  { at: 0.66, rgb: [234, 179, 8] },   // YELLOW (#eab308)
  { at: 0.84, rgb: [249, 115, 22] },  // ORANGE (#f97316)
  { at: 1.0, rgb: [220, 38, 38] },    // RED (#dc2626)
];

// Dark theme smooth continuous urgency progression ending in strong red
const DARK_STOPS: ColorStop[] = [
  { at: 0.0, rgb: [250, 250, 250] },  // CRISP WHITE (#fafafa)
  { at: 0.35, rgb: [161, 161, 170] }, // SILVER GRAY (#a1a1aa)
  { at: 0.65, rgb: [250, 204, 21] },  // BRIGHT YELLOW (#facc15)
  { at: 0.84, rgb: [251, 146, 60] },  // ORANGE (#fb923c)
  { at: 1.0, rgb: [239, 68, 68] },    // STRONG RED (#ef4444)
];

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function interpolateStops(stops: ColorStop[], progress: number): [number, number, number] {
  const p = Math.max(0, Math.min(1, progress));
  for (let i = 0; i < stops.length - 1; i++) {
    const start = stops[i];
    const end = stops[i + 1];
    if (p >= start.at && p <= end.at) {
      const span = end.at - start.at || 1;
      const localT = (p - start.at) / span;
      return [
        lerp(start.rgb[0], end.rgb[0], localT),
        lerp(start.rgb[1], end.rgb[1], localT),
        lerp(start.rgb[2], end.rgb[2], localT),
      ];
    }
  }
  return stops[stops.length - 1].rgb;
}

export function getRelativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContinuousTimerColor(params: {
  remainingMs: number;
  totalMs: number;
  theme: ThemeMode;
  isOvertime?: boolean;
  isFinished?: boolean;
  isUntimed?: boolean;
}): TimerColorResult {
  const { remainingMs, totalMs, theme, isOvertime, isFinished, isUntimed } = params;

  if (isOvertime || isFinished || (totalMs > 0 && remainingMs <= 0)) {
    return {
      color: theme === 'dark' ? 'rgb(239, 68, 68)' : 'rgb(220, 38, 38)',
      isUrgentRed: true,
      shouldBlinkZero: Boolean(isFinished || (totalMs > 0 && remainingMs <= 0 && !isOvertime)),
    };
  }

  if (isUntimed || totalMs <= 0) {
    return {
      color: theme === 'dark' ? 'rgb(250, 250, 250)' : 'rgb(9, 9, 11)',
      isUrgentRed: false,
      shouldBlinkZero: false,
    };
  }

  // Final 30 seconds smoothly enters strong red range
  const ratioRemaining = Math.max(0, Math.min(1, remainingMs / totalMs));
  const rawProgress = 1 - ratioRemaining;
  const final30Threshold = Math.min(0.96, 1 - Math.min(30_000, totalMs * 0.25) / totalMs);
  let progress = rawProgress;
  if (remainingMs <= 30_000 && totalMs > 30_000) {
    const redT = 1 - remainingMs / 30_000;
    progress = Math.max(progress, 0.92 + redT * 0.08);
  } else if (rawProgress >= final30Threshold && totalMs > 60_000) {
    progress = Math.min(0.92, rawProgress);
  }

  const stops = theme === 'dark' ? DARK_STOPS : LIGHT_STOPS;
  const rgb = interpolateStops(stops, progress);
  const color = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

  // Preserve crisp contrast whenever Light theme smoothly interpolates through white/yellow
  const luminance = getRelativeLuminance(rgb);
  const textShadow =
    theme === 'light' && luminance > 0.45
      ? '0 2px 6px rgba(9, 9, 11, 0.48), 0 0 2px rgba(9, 9, 11, 0.72)'
      : undefined;

  return {
    color,
    textShadow,
    isUrgentRed: remainingMs <= 30_000,
    shouldBlinkZero: false,
  };
}
