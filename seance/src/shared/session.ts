// The one interface the UI talks to (docs/PLAN.md 7.1). Online: src/session/onlineSession.ts.
// Local (solo ghost or one phone): src/session/localSession.ts. Both are written in step 0.
import type { BotLevel, Deck, GameView, Intent, Seat } from './types.ts';

export type Mode = 'online' | 'solo' | 'hotseat';

export interface Snapshot {
  status: 'idle' | 'connecting' | 'lobby' | 'game';       // lobby = seated, the second seat is still empty
  link: 'online' | 'reconnecting' | 'offline' | 'local';
  mode: Mode;
  deck: Deck;                                             // the room's / game's dreams
  botLevel: BotLevel | null;                              // mode 'solo' only
  code: string | null; seat: Seat;                        // seat = whose view `view` is
  names: [string | null, string | null]; connected: [boolean, boolean];
  rooms: { code: string; name: string }[];
  view: GameView | null;
  lastError: string | null;                               // IntentError | RoomError, cleared by the next accepted change
}

export interface Session {
  get(): Snapshot;
  subscribe(fn: (s: Snapshot) => void): () => void;
  create(name: string, deck?: Deck): void;
  join(code: string, name: string): void;
  send(intent: Intent): void;
  leave(): void;
  dispose(): void;
  setSeat?(seat: Seat): void;                             // hotseat only: the curtain calls it when the phone has changed hands
  debugCut?(ms: number): void;                            // online only: drop the socket and block reconnecting for ms
}
