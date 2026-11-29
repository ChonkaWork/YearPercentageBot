// What the UI talks to: one interface for the hub connection and for the in-browser games (bot, one phone).
import type { BotKind, GameView, Intent, Seat } from './types';

export type Mode = 'online' | 'bot' | 'hotseat';

export interface Snapshot {
  status: 'idle' | 'connecting' | 'lobby' | 'game';       // lobby = seated, game === null
  link: 'online' | 'reconnecting' | 'offline' | 'local';
  mode: Mode;
  bot: BotKind | null;                                    // mode 'bot': who sits on seat 1
  code: string | null;
  seat: Seat;                                             // the seat this screen acts for (hotseat: follows the turn)
  names: [string | null, string | null];
  connected: [boolean, boolean];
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
  setSeat?(seat: Seat): void;                             // local sessions only
  debugCut?(ms: number): void;                            // online session only
}
