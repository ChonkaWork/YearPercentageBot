// Strict parsing of client frames and intents (PLAN 6): unknown fields, unknown types or wrong shapes give null.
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

export function parseIntent(x: unknown): Intent | null {
  if (!isObj(x) || typeof x.t !== 'string') return null;
  switch (x.t) {
    case 'swap': case 'hint':
      return keysOk(x, ['t']) ? { t: x.t } : null;
    case 'ready': case 'final': case 'lock': case 'again':
      return keysOk(x, ['t', 'on']) && typeof x.on === 'boolean' ? { t: x.t, on: x.on } : null;
    case 'open':
      if (!keysOk(x, ['t', 'node'], ['value']) || !str(x.node, 64)) return null;
      if ('value' in x) return typeof x.value === 'string' && x.value.length <= 64 ? { t: 'open', node: x.node, value: x.value } : null;
      return { t: 'open', node: x.node };
    case 'seen':
      return keysOk(x, ['t', 'node']) && str(x.node, 64) ? { t: 'seen', node: x.node } : null;
    case 'pin':
      return keysOk(x, ['t', 'node', 'on']) && str(x.node, 64) && typeof x.on === 'boolean' ? { t: 'pin', node: x.node, on: x.on } : null;
    case 'mark':
      return keysOk(x, ['t', 'suspect', 'mark']) && str(x.suspect, 64) && (x.mark === 0 || x.mark === 1 || x.mark === 2)
        ? { t: 'mark', suspect: x.suspect, mark: x.mark } : null;
    case 'answer':
      return keysOk(x, ['t', 'q', 'option']) && str(x.q, 64) && str(x.option, 64) ? { t: 'answer', q: x.q, option: x.option } : null;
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
