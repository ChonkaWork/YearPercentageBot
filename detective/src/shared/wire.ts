// Wire protocol between the hub and a phone (docs/PLAN.md 6): JSON text frames over WebSocket at /ws.
import type { GameView, Intent, IntentError, Seat } from './types';

export const WIRE_VERSION = 1;
export const WIRE_LIMITS = { frameBytes: 16384, nameChars: 16, rooms: 20, msgsPerSec: 20, burst: 40,
  pingMs: 5000, deadMs: 15000, roomIdleMs: 24 * 3600 * 1000 } as const;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // no I, no O
export type RoomError = 'bad_version' | 'bad_frame' | 'no_room' | 'room_full' | 'bad_token' | 'limit_reached' | 'rate_limited' | 'not_in_room';

export interface RoomView {
  code: string; rev: number;
  seats: [{ name: string; connected: boolean } | null, { name: string; connected: boolean } | null];
  game: GameView | null;                  // already redacted for the receiver
}

export type C2S =
  | { t: 'hello'; v: 1 }
  | { t: 'create'; name: string }
  | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'intent'; intent: Intent }
  | { t: 'leave' }
  | { t: 'pong' };

export type S2C =
  | { t: 'welcome'; app: 'det-hub'; v: 1 }
  | { t: 'rooms'; open: { code: string; name: string }[] }   // to sockets outside a room, on every change
  | { t: 'seated'; code: string; seat: Seat; token: string }
  | { t: 'state'; room: RoomView }                           // after every accepted change, to both seats, each with its own view
  | { t: 'wrong'; node: string; text: string }               // to the acting seat only, right before the state frame
  | { t: 'rejected'; error: IntentError | RoomError }
  | { t: 'ping' };
