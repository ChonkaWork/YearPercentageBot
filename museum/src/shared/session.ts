// The one interface the UI talks to (docs/PLAN.md 8.1). Online: src/session/onlineSession.ts.
// Local (partner bot or one phone): src/session/localSession.ts. Both are written in step 0.
import type { GameView, Intent, Seat } from './types.ts';

export type Mode = 'online' | 'bot' | 'hotseat';

export interface Snapshot {
  status: 'idle' | 'connecting' | 'lobby' | 'game';       // lobby = seated, the second seat is still empty
  link: 'online' | 'reconnecting' | 'offline' | 'local';
  mode: Mode;
  code: string | null; seat: Seat;                        // seat = whose view `view` is
  names: [string | null, string | null]; connected: [boolean, boolean];
  rooms: { code: string; name: string; live: boolean }[];
  view: GameView | null;                                  // carries the campaign, also in the setup
  lastError: string | null;                               // IntentError | RoomError, cleared by the next accepted change
}

export interface Session {
  get(): Snapshot;
  subscribe(fn: (s: Snapshot) => void): () => void;
  create(name: string): void;
  join(code: string, name: string): void;
  /** `as`: local modes only, the seat that acts when it is not the one in `seat`. One phone: the partner tosses a card over the
   *  table, both choose their caretakers. With the bot: the human chooses the bot's caretaker in the setup; nothing else. */
  send(intent: Intent, as?: Seat): void;
  leave(): void;
  dispose(): void;
  setSeat?(seat: Seat): void;                             // hotseat only: look at the game from the other seat
  /** Bot mode only: the UI is showing something (danger phase, intro, result) and the bot must wait. Off = it goes on. */
  hold?(on: boolean): void;
  debugCut?(ms: number): void;                            // online only: drop the socket and block reconnecting for ms
}
