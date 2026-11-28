// Audio (PLAN 5.6): the manager, the SFX names and the music keys. Imports only `shared`.
import { createAudioManager } from './audioManager';

export { createAudioManager, type AudioEvent, type ManagerOpts } from './audioManager';
export { SFX_NAMES } from './sfx';
export { SFX_NAMES2 } from './sfx2';
export type { MusicKey } from './music';
export type { MusicSource } from './fileMusic';

export type SfxName1 = 'click' | 'back' | 'dice' | 'scribble' | 'invalid' | 'undo' | 'done' | 'whistle' | 'bell'
  | 'chime' | 'tick' | 'fanfare' | 'floo' | 'willow' | 'coin' | 'win' | 'lose' | 'join' | 'leave';
/** Sound effects added for «Нічний рейс» (PLAN-V2 7.6); recipes in sfx2.ts. */
export type SfxName2 = 'horn' | 'drum' | 'stamp' | 'minus' | 'seal';
export type SfxName = SfxName1 | SfxName2;

export interface AudioManager {
  unlock(): void; // call from every pointerdown/keydown until running
  setVolumes(v: { master: number; music: number; sfx: number; muted: boolean }): void;
  playSfx(name: SfxName, opts?: { intensity?: number; far?: boolean }): void; // far = opponent channel: gain 0.3, low-pass 1200 Hz
  chuff: { start(o?: { far?: boolean }): number; setSpeed(id: number, speedFrac: number): void; stop(id: number): void }; // at most 2 voices; a third start steals the oldest
  hum: { start(o?: { far?: boolean }): number; setSpeed(id: number, speedFrac: number): void; stop(id: number): void }; // bus engine voice (PLAN-V2 7.6); same rules as chuff
  playMusic(key: 'lobby' | 'journey'): void;
  setMusicSource(src: 'files' | 'box'): void;
  stopMusic(fadeMs?: number): void;
  suspend(): void;
  resume(): void;
}

export const audio: AudioManager = createAudioManager({ watchVisibility: true });
