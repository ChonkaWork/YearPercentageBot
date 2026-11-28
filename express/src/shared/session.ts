import type { GameState, Intent, IntentError, MapMode, Seat } from './types';
import type { RoomError } from './wire';

export interface SessionSnapshot {
  status: 'idle' | 'connecting' | 'lobby' | 'playing' | 'over';
  mode: 'solo' | 'online';
  link: 'local' | 'online' | 'reconnecting' | 'offline';
  code: string | null;
  seat: Seat;
  names: [string, string];
  connected: [boolean, boolean];
  game: GameState | null;               // already redacted for `seat`
  rematch: [boolean, boolean];
  openRooms: { code: string; name: string; mapMode?: MapMode }[];   // online only, while not in a room
  lastError: IntentError | RoomError | null;
  /** Map mode of the current game or room; null before a room exists. */
  mapMode: MapMode | null;
}
export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export interface TimerLike { set(fn: () => void, ms: number): unknown; clear(h: unknown): void }
export interface Session {
  get(): SessionSnapshot;
  subscribe(fn: (s: SessionSnapshot) => void): () => void;
  send(intent: Intent): void;
  rematch(): void;
  leave(): void;
  dispose(): void;
}
