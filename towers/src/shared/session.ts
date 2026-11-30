// The one interface the UI talks to (docs/PLAN.md 9.1). Online: src/session/onlineSession.ts.
// Local (bot or one phone for two): src/session/localSession.ts.
import type { BotLevel, GameView, Intent, Seat } from './types.ts';

export type Mode = 'online' | 'bot' | 'hotseat';

export interface Snapshot {
  status: 'idle' | 'connecting' | 'lobby' | 'game';       // lobby = seated, the second seat is still empty
  link: 'online' | 'reconnecting' | 'offline' | 'local';
  mode: Mode;
  botLevel: BotLevel | null;                              // mode 'bot' only
  botThinking: boolean;                                   // mode 'bot': the bot's search is running
  code: string | null; seat: Seat;                        // seat = whose view `view` is
  names: [string | null, string | null]; connected: [boolean, boolean];
  powers: boolean;                                        // lobby: the room's charm switch
  rooms: { code: string; name: string; powers: boolean }[];
  view: GameView | null;
  lastError: string | null;                               // IntentError | RoomError, cleared by the next accepted change
}

export interface Session {
  get(): Snapshot;
  subscribe(fn: (s: Snapshot) => void): () => void;
  create(name: string, powers: boolean): void;
  join(code: string, name: string): void;
  send(intent: Intent): void;
  leave(): void;
  dispose(): void;
  setSeat?(seat: Seat): void;                             // hotseat only: look at the game from the other seat
  debugCut?(ms: number): void;                            // online only: drop the socket and block reconnecting for ms
}
