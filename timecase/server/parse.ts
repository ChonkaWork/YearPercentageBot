// Strict parsing of client frames and intents (docs/PLAN.md 8): unknown fields, unknown types or wrong shapes give null.
import type { Intent } from '../src/shared/types.ts';
import { WIRE_LIMITS, WIRE_VERSION, type C2S } from '../src/shared/wire.ts';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length >= 1 && x.length <= max;
/** The object has exactly these keys (all required except those in `optional`). */
function keysOk(o: Obj, required: string[], optional: string[] = []): boolean {
  const keys = Object.keys(o);
  return required.every((k) => k in o) && keys.every((k) => required.includes(k) || optional.includes(k));
}

const id = (x: unknown): x is string => str(x, 40) && /^[a-z0-9_.:-]+$/i.test(x);
const int = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;

export function parseIntent(x: unknown): Intent | null {
  if (!isObj(x) || typeof x.t !== 'string') return null;
  const on = (): boolean => keysOk(x, ['t', 'on']) && typeof x.on === 'boolean';
  switch (x.t) {
    case 'swap': return keysOk(x, ['t']) ? { t: 'swap' } : null;
    case 'ready': return on() ? { t: 'ready', on: x.on as boolean } : null;
    case 'open': return keysOk(x, ['t', 'node']) && id(x.node) ? { t: 'open', node: x.node } : null;
    case 'hands': return keysOk(x, ['t', 'h', 'm']) && int(x.h, 1, 12) && int(x.m, 0, 55) ? { t: 'hands', h: x.h, m: x.m } : null;
    case 'rosette': return keysOk(x, ['t', 'i']) && int(x.i, 0, 3) ? { t: 'rosette', i: x.i } : null;
    case 'stash': return keysOk(x, ['t', 'item']) && (x.item === null || id(x.item)) ? { t: 'stash', item: x.item } : null;
    case 'lab': return keysOk(x, ['t']) ? { t: 'lab' } : null;
    case 'index': return keysOk(x, ['t', 'code']) && typeof x.code === 'string' && /^\d{1,8}$/.test(x.code) ? { t: 'index', code: x.code } : null;
    case 'pin': return keysOk(x, ['t', 'node', 'on']) && id(x.node) && typeof x.on === 'boolean' ? { t: 'pin', node: x.node, on: x.on } : null;
    case 'mark': return keysOk(x, ['t', 'suspect', 'mark']) && id(x.suspect) && (x.mark === 0 || x.mark === 1 || x.mark === 2) ? { t: 'mark', suspect: x.suspect, mark: x.mark } : null;
    case 'hint': return keysOk(x, ['t']) ? { t: 'hint' } : null;
    case 'final': return on() ? { t: 'final', on: x.on as boolean } : null;
    case 'answer': return keysOk(x, ['t', 'q', 'option']) && id(x.q) && id(x.option) ? { t: 'answer', q: x.q, option: x.option } : null;
    case 'lock': return on() ? { t: 'lock', on: x.on as boolean } : null;
    case 'again': return on() ? { t: 'again', on: x.on as boolean } : null;
    default: return null;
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
