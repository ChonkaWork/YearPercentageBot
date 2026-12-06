// The one interface the UI talks to (docs/PLAN.md 10.1). Online: src/session/onlineSession.ts. Local (one phone, both seats): src/session/localSession.ts.
import type { GameView, Intent, Note, Seat } from './types.ts';

export type Mode = 'online' | 'solo';

export interface Snapshot {
  status: 'idle' | 'connecting' | 'lobby' | 'game';       // lobby = seated, the second seat is still empty
  link: 'online' | 'reconnecting' | 'offline' | 'local';
  mode: Mode;
  code: string | null; seat: Seat;                        // seat = whose view `view` is
  names: [string | null, string | null]; connected: [boolean, boolean];
  rooms: { code: string; name: string }[];
  view: GameView | null;
  lastError: string | null;                               // IntentError | RoomError, cleared by the next accepted change
  /** The latest note of this session (the hub tells it to the acting seat only); `n` counts notes from 1 so the UI reacts once. */
  lastNote: { n: number; note: Note } | null;
}

export interface Session {
  get(): Snapshot;
  subscribe(fn: (s: Snapshot) => void): () => void;
  create(name: string): void;
  join(code: string, name: string): void;
  send(intent: Intent): void;
  leave(): void;
  dispose(): void;
  setSeat?(seat: Seat): void;                             // solo only: look at the game from the other seat
  debugCut?(ms: number): void;                            // online only: drop the socket and block reconnecting for ms
}
