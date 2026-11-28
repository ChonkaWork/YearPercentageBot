import type { CarId, RegionId } from '../shared/types';
import { createAudioManager } from './audioManager';

export { createAudioManager } from './audioManager';
export { SFX_NAMES } from './sfx';

export type SfxName =
  | 'click'
  | 'back'
  | 'count'
  | 'go'
  | 'orb'
  | 'prism'
  | 'boost'
  | 'bump'
  | 'pass'
  | 'lap'
  | 'finish'
  | 'star'
  | 'unlock'
  | 'link'
  | 'join'
  | 'leave'
  | 'horn'
  | 'pop';

export interface AudioManager {
  unlock(): void; // call from every pointerdown/keydown until running
  setVolumes(v: { master: number; music: number; sfx: number; muted: boolean }): void;
  playSfx(name: SfxName, intensity?: number, variant?: number): void; // variant: car index for horn, reaction kind for pop
  startEngine(car: CarId): void;
  updateEngine(speedFrac: number, throttle: number, boosting: boolean, offroad: boolean): void;
  stopEngine(): void;
  playMusic(key: RegionId | 'menu' | 'results' | 'finalLap'): void;
  stopMusic(fadeMs?: number): void;
  suspend(): void;
  resume(): void;
}

export const audio: AudioManager = createAudioManager({ watchVisibility: true });
