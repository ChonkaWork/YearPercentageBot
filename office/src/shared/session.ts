import type { GameView, Intent, Seat } from './types';

export interface Snapshot {
  status: 'idle' | 'connecting' | 'lobby' | 'game';       // lobby = seated, game === null
  link: 'online' | 'reconnecting' | 'offline' | 'local';
  code: string | null; seat: Seat;
  names: [string | null, string | null]; connected: [boolean, boolean];
  rooms: { code: string; name: string }[];
  view: GameView | null;
  lastError: string | null;                               // IntentError | RoomError, cleared by the next accepted change
}

export interface Session {
  get(): Snapshot;
  subscribe(fn: (s: Snapshot) => void): () => void;
  create(name: string): void;
  join(code: string, name: string): void;
  send(intent: Intent): void;
  leave(): void;
  dispose(): void;
  debugCut?(ms: number): void;                            // online session only: drop the socket for ms
}
