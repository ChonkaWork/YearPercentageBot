import type { GameState, Intent, IntentError, MapMode, Seat } from './types';
import type { Expansions, Game2State, Intent2, IntentError2 } from './types2';
import type { RoomError } from './wire';

/** Snapshot shared by both rulesets (PLAN-V2 3.2). `rules` is omitted for pax, so v1 snapshots keep their exact shape. */
export interface SessionSnapshotOf<G, E> {
  status: 'idle' | 'connecting' | 'lobby' | 'playing' | 'over';
  mode: 'solo' | 'online';
  link: 'local' | 'online' | 'reconnecting' | 'offline';
  code: string | null;
  seat: Seat;
  names: [string, string];
  connected: [boolean, boolean];
  game: G | null;                       // already redacted for `seat`
  rematch: [boolean, boolean];
  openRooms: { code: string; name: string; mapMode?: MapMode; rules?: 'night'; exp?: Expansions }[];   // online only, while not in a room
  lastError: E | RoomError | null;
  /** Map mode of the current game or room; null before a room exists. */
  mapMode: MapMode | null;
  rules?: 'night';                      // absent = pax
}
export type SessionSnapshot = SessionSnapshotOf<GameState, IntentError>;        // v1
export type Session2Snapshot = SessionSnapshotOf<Game2State, IntentError2> & { rules: 'night' };
export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export interface TimerLike { set(fn: () => void, ms: number): unknown; clear(h: unknown): void }
export interface SessionOf<G, I, E> {
  get(): SessionSnapshotOf<G, E>;
  subscribe(fn: (s: SessionSnapshotOf<G, E>) => void): () => void;
  send(intent: I): void;
  rematch(): void;
  leave(): void;
  dispose(): void;
}
export type Session = SessionOf<GameState, Intent, IntentError>;                // v1, unchanged
export type Session2 = SessionOf<Game2State, Intent2, IntentError2>;
