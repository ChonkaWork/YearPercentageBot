// WS0 stub. WS7 replaces the contents (keeping these exports and signatures).
import type { CarId, RegionId } from '../shared/types';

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
  | 'leave';

export interface AudioManager {
  unlock(): void; // call from every pointerdown/keydown until running
  setVolumes(v: { master: number; music: number; sfx: number; muted: boolean }): void;
  playSfx(name: SfxName, intensity?: number): void;
  startEngine(car: CarId): void;
  updateEngine(speedFrac: number, throttle: number, boosting: boolean, offroad: boolean): void;
  stopEngine(): void;
  playMusic(key: RegionId | 'menu' | 'results'): void;
  stopMusic(fadeMs?: number): void;
  suspend(): void;
  resume(): void;
}

const noop = (): void => {};
export const audio: AudioManager = {
  unlock: noop,
  setVolumes: noop,
  playSfx: noop,
  startEngine: noop,
  updateEngine: noop,
  stopEngine: noop,
  playMusic: noop,
  stopMusic: noop,
  suspend: noop,
  resume: noop,
};
