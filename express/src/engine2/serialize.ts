// Strict text form of a game (classic rules). Pure.
import {
  LAKE_DIE_FACES, RIVER_DIE_FACES, ROUNDS2, roundsFor, ROUTE_FACES, SLOTS, SPECIALS_PER_GAME, SPECIAL_DIE_FACES,
} from '../shared/constants2';
import type { Action2, Expansions, Final2, Game2State, Net, Placed2, Player2 } from '../shared/types2';
import { PLACE_NET } from './layout';
import { ALL_DIE_KINDS, canonOrient, isLakeKind, isRiverKind, isSpecial, KINDS2, SPECIAL_KINDS } from './pieces';

export function encodeGame2(g: Game2State): string { return JSON.stringify(g); }

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
const int = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const DIE_KINDS_SET = new Set<string>(ALL_DIE_KINDS);
const KIND_SET = new Set<string>(KINDS2);
const SPECIAL_SET = new Set<string>(SPECIAL_KINDS);

function validAction(a: unknown): a is Action2 {
  if (!isRec(a) || !int(a.cell, 0, 48) || !int(a.rot, 0, 3) || typeof a.flip !== 'boolean' || typeof a.kind !== 'string') return false;
  if (a.t === 'die') return int(a.die, 0, 7) && DIE_KINDS_SET.has(a.kind);
  return a.t === 'special' && SPECIAL_SET.has(a.kind);
}
function validPiece(p: unknown): p is Placed2 {
  if (!isRec(p) || !int(p.cell, 0, 48) || !int(p.rot, 0, 3) || typeof p.flip !== 'boolean' || !int(p.round, 1, ROUNDS2)) return false;
  if (typeof p.kind !== 'string' || !KIND_SET.has(p.kind)) return false;
  const c = canonOrient(p.kind as Placed2['kind'], p.rot as 0, p.flip);
  return c.rot === p.rot && c.flip === p.flip;
}
function validLine(l: unknown): boolean {
  return isRec(l) && Array.isArray(l.cells) && l.cells.every((c) => int(c, 0, 48)) && typeof l.points === 'number';
}
function validExtra(x: unknown): boolean {
  return x === undefined || (isRec(x) && Array.isArray(x.cells) && x.cells.every((c) => int(c, 0, 48)) && typeof x.points === 'number');
}
function validFinal(f: unknown): f is Final2 {
  if (!isRec(f) || !validExtra(f.river) || !validExtra(f.lake)) return false;
  const errors = f.errors, centre = f.centre;
  return Array.isArray(f.networks) && f.networks.every((n) => isRec(n) && Array.isArray(n.exits) && Array.isArray(n.cells) && typeof n.points === 'number')
    && typeof f.netPoints === 'number' && validLine(f.rail) && validLine(f.road)
    && isRec(centre) && Array.isArray(centre.cells) && typeof centre.points === 'number' && Array.isArray(errors)
    && errors.every((l) => isRec(l) && int(l.cell, 0, 48) && int(l.dir, 0, 3)) && typeof f.total === 'number';
}

function validPlayer(p: unknown, phase: string, round: number, exp: Expansions): p is Player2 {
  if (!isRec(p) || !Array.isArray(p.pieces) || !p.pieces.every(validPiece)) return false;
  const pieces = p.pieces as Placed2[];
  if (new Set(pieces.map((q) => q.cell)).size !== pieces.length) return false;
  if (pieces.some((q) => (isRiverKind(q.kind) && !exp.rivers) || (isLakeKind(q.kind) && !exp.lakes))) return false;
  if (phase === 'place' && pieces.some((q) => q.round > round)) return false;
  if (!Array.isArray(p.pending) || !p.pending.every(validAction)) return false;
  const pending = p.pending as Action2[];
  if (!int(p.pendingCount, 0, 9) || (pending.length !== 0 && pending.length !== p.pendingCount)) return false;
  if (typeof p.done !== 'boolean' || typeof p.ready !== 'boolean' || !int(p.skipped, 0, 100)) return false;
  if (!Array.isArray(p.specialsUsed) || p.specialsUsed.length > SPECIALS_PER_GAME || new Set(p.specialsUsed).size !== p.specialsUsed.length) return false;
  if (!p.specialsUsed.every((k) => typeof k === 'string' && SPECIAL_SET.has(k))) return false;
  const onBoard = pieces.filter((q) => isSpecial(q.kind)).map((q) => q.kind).sort().join(',');
  if (onBoard !== [...(p.specialsUsed as string[])].sort().join(',')) return false;
  for (const a of pending) {
    const q = pieces.find((x) => x.cell === a.cell);
    if (!q || q.kind !== a.kind || q.round !== round || q.rot !== a.rot || q.flip !== a.flip) return false;
  }
  return true;
}

/** Strict; null on anything malformed or inconsistent. */
export function decodeGame2(text: string): Game2State | null {
  try {
    const g: unknown = JSON.parse(text);
    if (!isRec(g) || g.v !== 2 || g.rules !== 'night' || !int(g.seed, -2147483648, 4294967295)) return null;
    // saves from before the expansions have no `expansions`: both are off
    let exp: Expansions = { rivers: false, lakes: false };
    if (g.expansions !== undefined) {
      if (!isRec(g.expansions) || typeof g.expansions.rivers !== 'boolean' || typeof g.expansions.lakes !== 'boolean') return null;
      exp = { rivers: g.expansions.rivers, lakes: g.expansions.lakes };
    }
    if (!int(g.round, 1, roundsFor(exp)) || (g.phase !== 'place' && g.phase !== 'sealed' && g.phase !== 'over')) return null;
    // layout
    if (!isRec(g.layout) || !Array.isArray(g.layout.exits) || g.layout.exits.length !== SLOTS.length) return null;
    const placesSeen = new Set<string>();
    const nets: Net[] = [];
    for (let s = 0; s < SLOTS.length; s++) {
      const e = g.layout.exits[s];
      if (!isRec(e) || e.slot !== s || e.cell !== SLOTS[s].cell || e.side !== SLOTS[s].side || e.net !== SLOTS[s].net) return null;
      if (typeof e.place !== 'string' || !(e.place in PLACE_NET) || placesSeen.has(e.place) || PLACE_NET[e.place as keyof typeof PLACE_NET] !== e.net) return null;
      placesSeen.add(e.place);
      nets.push(e.net as Net);
    }
    if (nets.filter((n) => n === 'rail').length !== 6) return null;
    // dice
    const d = g.dice;
    const faces = ROUTE_FACES as readonly string[];
    if (!isRec(d) || !Array.isArray(d.routes) || d.routes.length !== 3 || !d.routes.every((k) => typeof k === 'string' && faces.includes(k))
      || typeof d.special !== 'string' || !(d.special in SPECIAL_DIE_FACES)) return null;
    const pair = (x: unknown, faceSet: object, on: boolean): boolean => (on
      ? Array.isArray(x) && x.length === 2 && x.every((k) => typeof k === 'string' && k in faceSet)
      : x === undefined);
    if (!pair(d.rivers, RIVER_DIE_FACES, exp.rivers) || !pair(d.lakes, LAKE_DIE_FACES, exp.lakes)) return null;
    if (!Array.isArray(g.players) || g.players.length !== 2) return null;
    if (!g.players.every((p) => validPlayer(p, g.phase as string, g.round as number, exp))) return null;
    const over = g.phase === 'over';
    if (over !== (g.final !== null) || over !== (g.winner !== null)) return null;
    if (over) {
      if (!Array.isArray(g.final) || g.final.length !== 2 || !g.final.every(validFinal)) return null;
      if (g.winner !== 0 && g.winner !== 1 && g.winner !== 'tie') return null;
    }
    if (g.phase !== 'sealed' && g.phase !== 'over' && (g.players as Player2[]).some((p) => p.ready)) return null;
    return { ...g, expansions: exp } as unknown as Game2State;
  } catch {
    return null;
  }
}
