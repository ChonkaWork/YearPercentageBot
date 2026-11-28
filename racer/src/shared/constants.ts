import type { CarId, RegionId, TrackId, WeatherKind } from './types';

export const SIM_HZ = 60;
export const DT = 1 / 60;
export const SEG_LEN = 4;
export const ROAD_HALF_WIDTH = 7;
export const LANE_X = [-0.6, 0, 0.6] as const;
export const CAR_LEN = 4.5;
export const CAR_HIT_X = 0.28;
export const OFFROAD_X = 1.08;
export const WALL_X = 2.2;
export const FIELD_SIZE = 8;
export const REF_SPEED = 75;
export const MAX_PLAUSIBLE_SPEED = 110;
export const GRID_SPACING = 8;
export const COUNTDOWN_MS = 4000;
export const FINAL_DASH_MS = 20000;

export const REGION_IDS: readonly RegionId[] = ['saltglass', 'pinewake', 'ochre', 'neonhaven', 'frostfell', 'afterglow'];

export const TRACK_IDS: readonly TrackId[] = [
  'saltglass-1',
  'saltglass-2',
  'saltglass-3',
  'pinewake-1',
  'pinewake-2',
  'pinewake-3',
  'ochre-1',
  'ochre-2',
  'ochre-3',
  'neonhaven-1',
  'neonhaven-2',
  'neonhaven-3',
  'frostfell-1',
  'frostfell-2',
  'frostfell-3',
  'afterglow-1',
  'afterglow-2',
  'afterglow-3',
];

/** In tier order. */
/** Garage order (not tier order: AI fields pick by `CarDef.tier`). The index is the wire value in the net protocol. */
export const CAR_IDS: readonly CarId[] = [
  'ember', 'tidewing', 'daydream', 'sundowner', 'bruin', 'ironbark', 'sable', 'voltaic', 'halcyon', 'skylance',
];

export const PAINT_COUNT = 10;

export const WEATHER_GRIP: Readonly<Record<WeatherKind, number>> = {
  clear: 1.0,
  mist: 1.0,
  dust: 0.96,
  rain: 0.92,
  snow: 0.86,
  aurora: 1.0,
};
