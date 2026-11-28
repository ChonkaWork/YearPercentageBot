// Content and preview providers. Production uses the real modules; the dev host swaps them.
import { createContext, useContext } from 'react';
import * as content from '../content';
import { drawCarPreview, drawRegionThumb, drawTrackMinimap } from '../render';
import type { CarId, RegionId, TrackDef } from '../shared/types';
import type { ContentApi } from './contentApi';

export interface PreviewApi {
  drawCarPreview(canvas: HTMLCanvasElement, carId: CarId, paint: number): void;
  drawRegionThumb(canvas: HTMLCanvasElement, region: RegionId): void;
  drawTrackMinimap(canvas: HTMLCanvasElement, def: TrackDef): void;
}
export interface UiEnv {
  content: ContentApi;
  previews: PreviewApi;
}

export const realEnv: UiEnv = {
  content: {
    regions: content.REGIONS,
    tracks: content.TRACKS,
    cars: content.CARS,
    paints: content.PAINTS,
    getTrack: content.getTrack,
    getCar: content.getCar,
    getRegion: content.getRegion,
    isRegionUnlocked: content.isRegionUnlocked,
    isTrackUnlocked: content.isTrackUnlocked,
    isCarUnlocked: content.isCarUnlocked,
    isPaintUnlocked: content.isPaintUnlocked,
    totalStars: content.totalStars,
    totalBadges: content.totalBadges,
    unlockedTrackMask: content.unlockedTrackMask,
    trackFromMask: content.trackFromMask,
  },
  previews: { drawCarPreview, drawRegionThumb, drawTrackMinimap },
};

const Ctx = createContext<UiEnv>(realEnv);
export const EnvProvider = Ctx.Provider;
export function useEnv(): UiEnv {
  return useContext(Ctx);
}
