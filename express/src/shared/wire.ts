import type { GameState, Intent, IntentError, MapMode, Seat } from './types';

export const WIRE_VERSION = 1;
export const WIRE_LIMITS = { frameBytes: 16384, nameChars: 16, rooms: 20, msgsPerSec: 20, burst: 40,
  pingMs: 5000, deadMs: 15000, roomIdleMs: 24 * 3600 * 1000 } as const;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // no I, no O
export type RoomError = 'bad_version' | 'bad_frame' | 'no_room' | 'room_full' | 'bad_token' | 'limit_reached' | 'rate_limited' | 'not_in_room';
export interface RoomView {
  code: string; rev: number;
  seats: [{ name: string; connected: boolean } | null, { name: string; connected: boolean } | null];
  game: GameState | null;        // redacted for the receiver
  rematch: [boolean, boolean];
  gamesPlayed: number;
  mapMode?: MapMode;             // absent on frames of an older hub: read as 'different'
}
export type C2S =
  | { t: 'hello'; v: 1 }
  | { t: 'create'; name: string; mapMode?: MapMode }
  | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'intent'; intent: Intent }
  | { t: 'rematch' }
  | { t: 'leave' }
  | { t: 'pong' };
export type S2C =
  | { t: 'welcome'; app: 'chuh-hub'; v: 1 }
  | { t: 'rooms'; open: { code: string; name: string; mapMode?: MapMode }[] }      // sent to sockets that are not in a room, on every change
  | { t: 'seated'; code: string; seat: Seat; token: string }
  | { t: 'state'; room: RoomView }                              // full state after every accepted change
  | { t: 'rejected'; error: IntentError | RoomError }
  | { t: 'ping' };
