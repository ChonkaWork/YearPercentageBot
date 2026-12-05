// Ruleset registry of the hub (PLAN-V2 3.3): the seven functions rooms.ts needs from a game, per ruleset.
import { GRID } from '../src/shared/constants.ts';
import { applyIntent, decodeGame, encodeGame, newGame, redactFor } from '../src/engine/index.ts';
import { applyIntent2, decodeGame2, encodeGame2, newGame2, redactFor2 } from '../src/engine2/index.ts';
import { ALL_DIE_KINDS, SPECIAL_KINDS } from '../src/engine2/pieces.ts';
import type { RulesetId } from '../src/shared/ruleset.ts';
import { hash32 } from '../src/shared/rng.ts';
import type { Action, GameState, Intent, IntentError, MapMode, MapPair, PieceKind, Seat } from '../src/shared/types.ts';
import type { Action2, DieIndex, DieKind, Expansions, Game2State, Intent2, IntentError2, SpecialKind } from '../src/shared/types2.ts';

export interface ServerRuleset<G, I> {
  id: RulesetId;
  newGame(o: { seed: number; firstSeed: number; gameIndex: number; mapMode?: MapMode; pairs: MapPair[]; expansions?: Expansions }): G;
  apply(g: G, seat: Seat, intent: I): { ok: true; state: G } | { ok: false; error: IntentError | IntentError2 };
  redact(g: G, seat: Seat): G;
  encode(g: G): string;
  decode(text: string): G | null;
  isOver(g: G): boolean;
  /** Strict; null for anything malformed. */
  parseIntent(x: unknown): I | null;
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isInt = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;

const KINDS: readonly PieceKind[] = ['straight', 'curve', 'switch', 'cross', 'dcurve', 'halt', 'bridge', 'tunnelS', 'tunnelC'];

function parseAction(x: unknown): Action | null {
  if (!isObj(x)) return null;
  if (x.t === 'floo') return isInt(x.die, 3, 3) && isInt(x.cell, 0, GRID * GRID - 1) ? { t: 'floo', die: 3, cell: x.cell } : null;
  if (x.t === 'piece') {
    if (!isInt(x.die, 0, 3) || !isInt(x.cell, 0, GRID * GRID - 1) || !isInt(x.rot, 0, 3)) return null;
    if (typeof x.kind !== 'string' || !KINDS.includes(x.kind as PieceKind)) return null;
    return { t: 'piece', die: x.die as 0 | 1 | 2 | 3, kind: x.kind as PieceKind, cell: x.cell, rot: x.rot as 0 | 1 | 2 | 3 };
  }
  return null;
}

/** The v1 intent parser, moved here unchanged. */
export function parseIntent(x: unknown): Intent | null {
  if (!isObj(x)) return null;
  switch (x.t) {
    case 'willow': return isInt(x.cell, 0, GRID * GRID - 1) ? { t: 'willow', cell: x.cell } : null;
    case 'act': {
      const action = parseAction(x.action);
      return action ? { t: 'act', action } : null;
    }
    case 'undo': case 'reset': case 'done': return { t: x.t };
    default: return null;
  }
}

function parseAction2(x: unknown): Action2 | null {
  if (!isObj(x)) return null;
  if (!isInt(x.cell, 0, 48) || !isInt(x.rot, 0, 3) || typeof x.flip !== 'boolean') return null;
  const rot = x.rot as 0 | 1 | 2 | 3;
  if (x.t === 'die') {
    if (!isInt(x.die, 0, 7) || typeof x.kind !== 'string' || !(ALL_DIE_KINDS as string[]).includes(x.kind)) return null;
    return { t: 'die', die: x.die as DieIndex, kind: x.kind as DieKind, cell: x.cell, rot, flip: x.flip };
  }
  if (x.t === 'special') {
    if (typeof x.kind !== 'string' || !(SPECIAL_KINDS as string[]).includes(x.kind)) return null;
    return { t: 'special', kind: x.kind as SpecialKind, cell: x.cell, rot, flip: x.flip };
  }
  return null;
}

export function parseIntent2(x: unknown): Intent2 | null {
  if (!isObj(x)) return null;
  switch (x.t) {
    case 'act': {
      const action = parseAction2(x.action);
      return action ? { t: 'act', action } : null;
    }
    case 'undo': case 'reset': case 'done': case 'ready': return { t: x.t };
    default: return null;
  }
}

const pax: ServerRuleset<GameState, Intent> = {
  id: 'pax',
  newGame(o) {
    const idx = (hash32(o.firstSeed) + Math.floor(o.gameIndex / 2)) % o.pairs.length;
    return newGame({ seed: o.seed, pair: o.pairs[idx], swap: o.gameIndex % 2 === 1, sameMap: o.mapMode === 'same' });
  },
  apply: applyIntent,
  redact: redactFor,
  encode: encodeGame,
  decode: decodeGame,
  isOver: (g) => g.phase === 'over',
  parseIntent,
};

const night: ServerRuleset<Game2State, Intent2> = {
  id: 'night',
  newGame: (o) => newGame2({ seed: o.seed, expansions: o.expansions }),
  apply: applyIntent2,
  redact: redactFor2,
  encode: encodeGame2,
  decode: decodeGame2,
  isOver: (g) => g.phase === 'over',
  parseIntent: parseIntent2,
};

export const RULESETS: { pax: ServerRuleset<GameState, Intent>; night: ServerRuleset<Game2State, Intent2> } = { pax, night };
