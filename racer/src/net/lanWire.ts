// Wire types and limits shared by the browser adapter and server/hub.ts (3.11). JSON text frames.
export const LAN_WIRE_VERSION = 1;
export const LAN_LIMITS = {
  presenceBytes: 4096,
  frameBytes: 8192,
  roomsPerPeer: 4,
  peersPerRoom: 16,
  peersTotal: 64,
  msgsPerSec: 40,
  burst: 80,
  graceMs: 6000,
  pingMs: 5000,
  deadMs: 15000,
} as const;
// client -> hub
export type C2S =
  | { t: 'hello'; v: 1; peer?: string; key?: string } // peer+key to resume an identity after a reconnect
  | { t: 'join'; room: string } // '' is not allowed: the lobby is joined implicitly
  | { t: 'leave'; room: string }
  | { t: 'p'; room: string; patch: Record<string, unknown> } // room '' = lobby; top-level null deletes a key
  | { t: 'pong' };
// hub -> client
export type S2C =
  | { t: 'welcome'; app: 'agr-hub'; v: 1; peer: string; key: string; resumed: boolean }
  | { t: 'room'; room: string; peers: { peer: string; presence: Record<string, unknown> }[] } // full snapshot after join (and for the lobby after welcome)
  | { t: 'joined'; room: string; peer: string; presence: Record<string, unknown> }
  | { t: 'updated'; room: string; peer: string; presence: Record<string, unknown> } // full merged object
  | { t: 'left'; room: string; peer: string }
  | { t: 'error'; room?: string; code: 'invalid_argument' | 'limit_reached' | 'rate_limited' | 'bad_version' }
  | { t: 'ping' };

// Grammar shared by the hub (enforcing) and the adapter (pre-validating).
export const ROOM_NAME_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
export const PRESENCE_KEY_RE = /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/;
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);
/** At most this many `updated` frames per second per (peer, room); the hub coalesces to it. */
export const COALESCE_PER_SEC = 30;

export function validPresenceKey(k: string): boolean {
  return PRESENCE_KEY_RE.test(k) && !FORBIDDEN_KEYS.has(k);
}
