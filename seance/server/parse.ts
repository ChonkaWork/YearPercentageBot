// Strict parsing of client frames and intents (PLAN 6): unknown fields, unknown types or wrong shapes give null.
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS, RULES } from '../src/content/features.ts';
import { isArtId } from '../src/engine/art.ts';
import type { Intent } from '../src/shared/types.ts';
import { WIRE_LIMITS, WIRE_VERSION, type C2S } from '../src/shared/wire.ts';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length >= 1 && x.length <= max;
const oneOf = <T extends string>(x: unknown, allowed: readonly T[]): x is T => typeof x === 'string' && (allowed as readonly string[]).includes(x);
const cardIdx = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < RULES.spread;

/** The object has exactly these keys (all required except those in `optional`). */
function keysOk(o: Obj, required: string[], optional: string[] = []): boolean {
  const keys = Object.keys(o);
  return required.every((k) => k in o) && keys.every((k) => required.includes(k) || optional.includes(k));
}

export function parseIntent(x: unknown): Intent | null {
  if (!isObj(x) || typeof x.t !== 'string') return null;
  switch (x.t) {
    case 'draft':
      return keysOk(x, ['t']) ? { t: 'draft' } : null;
    case 'again':
      return keysOk(x, ['t', 'on']) && typeof x.on === 'boolean' ? { t: 'again', on: x.on } : null;
    case 'send':
      return keysOk(x, ['t', 'motif', 'palette', 'manner']) && oneOf(x.motif, MOTIF_IDS) && oneOf(x.palette, PALETTE_IDS) && oneOf(x.manner, MANNER_IDS)
        ? { t: 'send', motif: x.motif, palette: x.palette, manner: x.manner } : null;
    case 'sendArt':
      return keysOk(x, ['t', 'art', 'palette']) && isArtId(x.art) && oneOf(x.palette, PALETTE_IDS) ? { t: 'sendArt', art: x.art, palette: x.palette } : null;
    case 'eye':
      return keysOk(x, ['t', 'card']) && (x.card === null || cardIdx(x.card)) ? { t: 'eye', card: x.card as number | null } : null;
    case 'pick':
      return keysOk(x, ['t', 'card']) && cardIdx(x.card) ? { t: 'pick', card: x.card } : null;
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
    case 'create': return keysOk(v, ['t', 'name'], ['deck']) && name(v.name) && (v.deck === undefined || v.deck === 'compose' || v.deck === 'art') ? { t: 'create', name: v.name, ...(v.deck ? { deck: v.deck } : {}) } : null;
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
