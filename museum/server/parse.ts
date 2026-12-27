// Strict parsing of client frames and intents (docs/PLAN.md 7.2): exact keys per type, values from the unions; anything else is null.
import { HALLS, KEEPERS, LEVELS, NIGHTS, SPOTS, type Hall, type Intent } from '../src/shared/types.ts';
import { WIRE_LIMITS, WIRE_VERSION, type C2S } from '../src/shared/wire.ts';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length >= 1 && x.length <= max;
const keysOk = (o: Obj, keys: readonly string[]): boolean => Object.keys(o).length === keys.length && keys.every((k) => k in o);
const oneOf = <T>(x: unknown, all: readonly T[]): x is T => (all as readonly unknown[]).includes(x);
const index = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 9999;
const pick = (x: unknown): x is 0 | 1 => x === 0 || x === 1;
const hallOrNull = (x: unknown): x is Hall | null => x === null || oneOf(x, HALLS);

export function parseIntent(x: unknown): Intent | null {
  if (!isObj(x) || typeof x.t !== 'string') return null;
  switch (x.t) {
    case 'night': return keysOk(x, ['t', 'night']) && oneOf(x.night, NIGHTS) ? { t: 'night', night: x.night } : null;
    case 'level': return keysOk(x, ['t', 'level']) && oneOf(x.level, LEVELS) ? { t: 'level', level: x.level } : null;
    case 'keeper': return keysOk(x, ['t', 'who']) && oneOf(x.who, KEEPERS) ? { t: 'keeper', who: x.who } : null;
    case 'ready': return keysOk(x, ['t', 'on']) && typeof x.on === 'boolean' ? { t: 'ready', on: x.on } : null;
    case 'start': case 'playAll': case 'end': case 'stop': case 'again': return keysOk(x, ['t']) ? { t: x.t } : null;
    case 'play': case 'toss':
      return keysOk(x, ['t', 'card', 'pick', 'hall']) && index(x.card) && pick(x.pick) && hallOrNull(x.hall) ? { t: x.t, card: x.card, pick: x.pick, hall: x.hall } : null;
    case 'calm': case 'take': return keysOk(x, ['t', 'at']) && oneOf(x.at, SPOTS) ? { t: x.t, at: x.at } : null;
    case 'buy': return keysOk(x, ['t', 'slot']) && index(x.slot) ? { t: 'buy', slot: x.slot } : null;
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
