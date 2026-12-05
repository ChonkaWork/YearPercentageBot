// Strict parsing of client frames and intents (PLAN 6): unknown fields, unknown types or wrong shapes give null.
import { POWER_IDS } from '../src/engine/core.ts';
import type { Intent, PowerId, Step, StepKind } from '../src/shared/types.ts';
import { WIRE_LIMITS, WIRE_VERSION, type C2S } from '../src/shared/wire.ts';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
/** An integer 0..24: a cell of the 5x5 mountain. */
const cell = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 24;
const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length >= 1 && x.length <= max;
/** The object has exactly these keys (all required except those in `optional`). */
function keysOk(o: Obj, required: string[], optional: string[] = []): boolean {
  const keys = Object.keys(o);
  return required.every((k) => k in o) && keys.every((k) => required.includes(k) || optional.includes(k));
}

const POWER_SET = new Set<string>(POWER_IDS);
const STEP_KINDS = new Set<string>(['move', 'build', 'butt', 'raze', 'web']);

function parseStep(x: unknown): Step | null {
  if (!isObj(x) || !keysOk(x, ['k', 'w', 'c'])) return null;
  if (typeof x.k !== 'string' || !STEP_KINDS.has(x.k) || !(x.w === 0 || x.w === 1) || !cell(x.c)) return null;
  return { k: x.k as StepKind, w: x.w, c: x.c };
}

export function parseIntent(x: unknown): Intent | null {
  if (!isObj(x) || typeof x.t !== 'string') return null;
  switch (x.t) {
    case 'resign':
      return keysOk(x, ['t']) ? { t: 'resign' } : null;
    case 'again':
      return keysOk(x, ['t', 'on']) && typeof x.on === 'boolean' ? { t: 'again', on: x.on } : null;
    case 'mode':
      return keysOk(x, ['t', 'powers']) && typeof x.powers === 'boolean' ? { t: 'mode', powers: x.powers } : null;
    case 'pick':
      return keysOk(x, ['t', 'power']) && typeof x.power === 'string' && POWER_SET.has(x.power) ? { t: 'pick', power: x.power as PowerId } : null;
    case 'place':
      return keysOk(x, ['t', 'c']) && cell(x.c) ? { t: 'place', c: x.c } : null;
    case 'turn': {
      if (!keysOk(x, ['t', 'steps']) || !Array.isArray(x.steps) || x.steps.length < 1 || x.steps.length > 3) return null;
      const steps: Step[] = [];
      for (const raw of x.steps) {
        const st = parseStep(raw);
        if (!st) return null;
        steps.push(st);
      }
      return { t: 'turn', steps };
    }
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
    case 'create': return keysOk(v, ['t', 'name', 'powers']) && name(v.name) && typeof v.powers === 'boolean' ? { t: 'create', name: v.name, powers: v.powers } : null;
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
