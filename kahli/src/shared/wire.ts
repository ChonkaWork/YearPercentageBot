// Wire protocol between the hub and a phone (docs/PLAN.md 6): JSON text frames over WebSocket at /ws.
import type { GameView, Intent, IntentError, Seat } from './types.ts';

export const WIRE_VERSION = 1;
export const WIRE_LIMITS = { frameBytes: 16384, nameChars: 16, rooms: 20, msgsPerSec: 20, burst: 40,
  pingMs: 5000, deadMs: 15000, roomIdleMs: 24 * 3600 * 1000 } as const;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // no I, no O
export type RoomError = 'bad_version' | 'bad_frame' | 'no_room' | 'room_full' | 'bad_token' | 'limit_reached' | 'rate_limited' | 'not_in_room';

export interface RoomView {
  code: string; rev: number;
  free: boolean;                          // the setup chosen by the creator: the free-stove variant
  seats: [{ name: string; connected: boolean } | null, { name: string; connected: boolean } | null];
  game: GameView | null;                  // built for the receiver (`you` is its seat)
}

export type C2S =
  | { t: 'hello'; v: 1 }
  | { t: 'create'; name: string; free: boolean }
  | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'intent'; intent: Intent }
  | { t: 'leave' }
  | { t: 'pong' };

export type S2C =
  | { t: 'welcome'; app: 'kahli-hub'; v: 1 }
  | { t: 'rooms'; open: { code: string; name: string; free: boolean; live: boolean }[] }   // to sockets outside a room, on every change
  | { t: 'seated'; code: string; seat: Seat; token: string }
  | { t: 'state'; room: RoomView }                           // after every accepted change, to both seats
  | { t: 'rejected'; error: IntentError | RoomError }
  | { t: 'ping' };
