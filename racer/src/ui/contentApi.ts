// The slice of the content module that the UI needs. Screens receive it through React context
// (see env.tsx) so the dev fixtures can substitute a 6-region / 18-track set. View-model
// functions take it as a plain parameter, which keeps them testable in node.
import type { CarDef, CarId, Profile, RegionDef, RegionId, TrackDef, TrackId, WeatherKind } from '../shared/types';

export interface PaintDef {
  name: string;
  hex: string;
  hex2?: string;
}

type Results = Profile['results'];

export interface ContentApi {
  regions: readonly RegionDef[];
  tracks: readonly TrackDef[];
  cars: readonly CarDef[];
  paints: readonly PaintDef[];
  getTrack(id: TrackId): TrackDef;
  getCar(id: CarId): CarDef;
  getRegion(id: RegionId): RegionDef;
  isRegionUnlocked(results: Results, id: RegionId): boolean;
  isTrackUnlocked(results: Results, id: TrackId): boolean;
  isCarUnlocked(results: Results, id: CarId): boolean;
  isPaintUnlocked(results: Results, paint: number): boolean;
  totalStars(results: Results): number;
  totalBadges(results: Results): number;
  unlockedTrackMask(results: Results): number;
  trackFromMask(maskA: number, maskB: number, id: TrackId): boolean;
}

export const WEATHER_LABEL: Record<WeatherKind, string> = {
  clear: 'Clear',
  mist: 'Mist',
  dust: 'Dust storm',
  rain: 'Rain',
  snow: 'Snow',
  aurora: 'Aurora',
};
