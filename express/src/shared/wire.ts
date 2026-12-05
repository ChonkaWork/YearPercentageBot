import type { GameState, Intent, IntentError, MapMode, Seat } from './types';
import type { Expansions, Game2State, Intent2, IntentError2 } from './types2';

export const WIRE_VERSION = 1;
export const WIRE_LIMITS = { frameBytes: 16384, nameChars: 16, rooms: 20, msgsPerSec: 20, burst: 40,
  pingMs: 5000, deadMs: 15000, roomIdleMs: 24 * 3600 * 1000 } as const;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // no I, no O
export type RoomError = 'bad_version' | 'bad_frame' | 'no_room' | 'room_full' | 'bad_token' | 'limit_reached' | 'rate_limited' | 'not_in_room';
/**
 * `G` is `GameState` (pax) by default so v1 code and tests keep compiling. A night room sends the same frame with
 * `rules: 'night'` and a `Game2State` (`v === 2`) in `game`; read it through `nightRoomOf` (PLAN-V2 3.2, see DEVIATIONS-V2).
 */
export interface RoomView<G = GameState> {
  code: string; rev: number;
  seats: [{ name: string; connected: boolean } | null, { name: string; connected: boolean } | null];
  game: G | null;                // redacted for the receiver
  rematch: [boolean, boolean];
  gamesPlayed: number;
  mapMode?: MapMode;             // absent on frames of an older hub: read as 'different'
  rules?: 'night';               // absent = pax
}
export type RoomView2 = RoomView<Game2State> & { rules: 'night' };
/** The room as a night room, or null for a pax room. The wire frame is the same object; only the static type changes. */
export function nightRoomOf(room: RoomView): RoomView2 | null {
  return room.rules === 'night' ? (room as unknown as RoomView2) : null;
}
export type C2S =
  | { t: 'hello'; v: 1 }
  | { t: 'create'; name: string; mapMode?: MapMode; rules?: 'night'; exp?: Expansions }
  | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'intent'; intent: Intent }
  | { t: 'intent2'; intent: Intent2 }
  | { t: 'rematch' }
  | { t: 'leave' }
  | { t: 'pong' };
export type S2C =
  | { t: 'welcome'; app: 'chuh-hub'; v: 1 }
  | { t: 'rooms'; open: { code: string; name: string; mapMode?: MapMode; rules?: 'night'; exp?: Expansions }[] }      // sent to sockets that are not in a room, on every change
  | { t: 'seated'; code: string; seat: Seat; token: string }
  | { t: 'state'; room: RoomView }                              // full state after every accepted change
  | { t: 'rejected'; error: IntentError | IntentError2 | RoomError }
  | { t: 'ping' };
