import type { CaretakerStateV1, WorldWeatherState } from './types';

export type TimePeriod = 'morning' | 'afternoon' | 'dusk' | 'night';

export interface DayNightLightingParams {
  period: TimePeriod;
  overlayColor: string;
  overlayAlpha: number;
  lanternBoost: number;
}

export const DEFAULT_MINUTES_PER_REAL_SEC = 1.2;

export function normalizeWorldMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 480;
  const mod = minutes % 1440;
  const res = mod < 0 ? mod + 1440 : mod;
  return res === 0 ? 0 : res;
}

export function getTimePeriod(minutes: number): TimePeriod {
  const m = normalizeWorldMinutes(minutes);
  if (m >= 360 && m < 720) return 'morning';
  if (m >= 720 && m < 1050) return 'afternoon';
  if (m >= 1050 && m < 1200) return 'dusk';
  return 'night';
}

export function formatClockTime(minutes: number): string {
  const m = Math.floor(normalizeWorldMinutes(minutes));
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function advanceWorldClock(
  state: CaretakerStateV1,
  dtSeconds: number,
  minutesPerRealSec = DEFAULT_MINUTES_PER_REAL_SEC
): TimePeriod {
  if (dtSeconds > 0 && Number.isFinite(dtSeconds) && minutesPerRealSec > 0) {
    state.worldTimeMinutes = normalizeWorldMinutes(
      state.worldTimeMinutes + dtSeconds * minutesPerRealSec
    );
  }
  // Gentle Island Caretaker design: NO exhaustion or sleep penalty regardless of hour
  return getTimePeriod(state.worldTimeMinutes);
}

const LIGHTING_PRESETS: Record<TimePeriod, DayNightLightingParams> = {
  morning: {
    period: 'morning',
    overlayColor: '#fff4d4',
    overlayAlpha: 0.03,
    lanternBoost: 0.85
  },
  afternoon: {
    period: 'afternoon',
    overlayColor: '#fff9ea',
    overlayAlpha: 0.0,
    lanternBoost: 0.75
  },
  dusk: {
    period: 'dusk',
    overlayColor: '#b85a48',
    overlayAlpha: 0.16,
    lanternBoost: 1.25
  },
  night: {
    period: 'night',
    overlayColor: '#1a2346',
    overlayAlpha: 0.28,
    lanternBoost: 1.45
  }
};

export function getDayNightLighting(minutes: number): DayNightLightingParams {
  return LIGHTING_PRESETS[getTimePeriod(minutes)];
}

export function cycleWeatherForPeriod(period: TimePeriod, roll = 0.5): WorldWeatherState {
  const r = Math.max(0, Math.min(0.999, roll));
  if (period === 'night') {
    return r < 0.45 ? 'firefly_mist' : r < 0.7 ? 'light_rain' : 'clear';
  }
  if (period === 'dusk') {
    return r < 0.4 ? 'breeze' : r < 0.65 ? 'firefly_mist' : 'clear';
  }
  return r < 0.35 ? 'breeze' : r < 0.5 ? 'light_rain' : 'clear';
}
