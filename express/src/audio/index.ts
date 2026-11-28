// STUB (WS0 part B replaces this with the real audio manager, PLAN 5.6).
export type SfxName = 'click' | 'back' | 'dice' | 'scribble' | 'invalid' | 'undo' | 'done' | 'whistle' | 'bell'
  | 'chime' | 'tick' | 'fanfare' | 'floo' | 'willow' | 'coin' | 'win' | 'lose' | 'join' | 'leave';
export interface AudioManager {
  unlock(): void;
  setVolumes(v: { master: number; music: number; sfx: number; muted: boolean }): void;
  playSfx(name: SfxName, opts?: { intensity?: number; far?: boolean }): void;
  chuff: { start(o?: { far?: boolean }): number; setSpeed(id: number, speedFrac: number): void; stop(id: number): void };
  playMusic(key: 'lobby' | 'journey'): void;
  setMusicSource(src: 'files' | 'box'): void;
  stopMusic(fadeMs?: number): void;
  suspend(): void;
  resume(): void;
}
export function createAudioManager(): AudioManager {
  throw new Error('not implemented');
}
