// Strict parsing of client frames and intents (PLAN 6): unknown fields, unknown types or wrong shapes give null.
import { BRANCHES } from '../src/shared/constants.ts';
import type { BranchId, Intent } from '../src/shared/types.ts';
import { WIRE_LIMITS, WIRE_VERSION, type C2S } from '../src/shared/wire.ts';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length >= 1 && x.length <= max;
/** The object has exactly these keys (all required except those in `optional`). */
function keysOk(o: Obj, required: string[], optional: string[] = []): boolean {
  const keys = Object.keys(o);
  return required.every((k) => k in o) && keys.every((k) => required.includes(k) || optional.includes(k));
}

const int = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

/** An integer in [lo, hi]. */
const rng = (x: unknown, lo: number, hi: number): x is number => int(x) && x >= lo && x <= hi;

/** Validates the exact shape of an intent (PLAN 5): known `t`, no extra keys, integers in range. Anything else is null. */
export function parseIntent(x: unknown): Intent | null {
  if (!isObj(x) || typeof x.t !== 'string') return null;
  switch (x.t) {
    case 'branch':
      return keysOk(x, ['t', 'id']) && typeof x.id === 'string' && (BRANCHES as string[]).includes(x.id) ? { t: 'branch', id: x.id as BranchId } : null;
    case 'start': case 'freeze': case 'ready': case 'again':
      return keysOk(x, ['t', 'on']) && typeof x.on === 'boolean' ? { t: x.t, on: x.on } : null;
    case 'buy': case 'buyCard':
      return keysOk(x, ['t', 'slot']) && rng(x.slot, 0, 4) ? { t: x.t, slot: x.slot } : null;
    case 'sell':
      return keysOk(x, ['t', 'uid']) && rng(x.uid, 1, 1e9 - 1) ? { t: 'sell', uid: x.uid } : null;
    case 'move':
      return keysOk(x, ['t', 'uid', 'to']) && rng(x.uid, 1, 1e9 - 1) && rng(x.to, 0, 6) ? { t: 'move', uid: x.uid, to: x.to } : null;
    case 'refresh': case 'up': case 'seen':
      return keysOk(x, ['t']) ? { t: x.t } : null;
    case 'play':
      return keysOk(x, ['t', 'hand', 'target']) && rng(x.hand, 0, 19) && rng(x.target, 1, 1e9 - 1) ? { t: 'play', hand: x.hand, target: x.target } : null;
    case 'shred':
      return keysOk(x, ['t', 'from', 'index']) && (x.from === 'played' || x.from === 'hand') && rng(x.index, 0, 29) ? { t: 'shred', from: x.from, index: x.index } : null;
    case 'pick':
      return keysOk(x, ['t', 'option']) && rng(x.option, 0, 2) ? { t: 'pick', option: x.option } : null;
    default:
      return null;
  }
}

/** Strict parse of one client frame; null for anything malformed or unknown. */
export function parseFrame(data: unknown): C2S | { t: 'bad_version' } | null {
  if (typeof data !== 'string' || data.length > WIRE_LIMITS.frameBytes) return null;
  let v: unknown;
  try {
    v = JSON.parse(data);
  } catch {
    return null;
  }
  if (!isObj(v)) return null;
  const name = (x: unknown): x is string => typeof x === 'string' && x.length <= 256;
  switch (v.t) {
    case 'hello':
      if (!keysOk(v, ['t', 'v'])) return null;
      return v.v === WIRE_VERSION ? { t: 'hello', v: 1 } : { t: 'bad_version' };
    case 'create': return keysOk(v, ['t', 'name']) && name(v.name) ? { t: 'create', name: v.name } : null;
    case 'join': return keysOk(v, ['t', 'code', 'name']) && str(v.code, 32) && name(v.name) ? { t: 'join', code: v.code, name: v.name } : null;
    case 'rejoin': return keysOk(v, ['t', 'code', 'token']) && str(v.code, 32) && str(v.token, 128) ? { t: 'rejoin', code: v.code, token: v.token } : null;
    case 'intent': {
      if (!keysOk(v, ['t', 'intent'])) return null;
      const intent = parseIntent(v.intent);
      return intent ? { t: 'intent', intent } : null;
    }
    case 'leave': return keysOk(v, ['t']) ? { t: 'leave' } : null;
    case 'pong': return keysOk(v, ['t']) ? { t: 'pong' } : null;
    default: return null;
  }
}
