// Strict text form of a game (PLAN-V2 4.3). Pure.
import { ROUNDS2, SLOTS } from '../shared/constants2';
import type { Action2, Final2, Game2State, Net, Placed2, Player2 } from '../shared/types2';
import { PLACE_NET } from './layout';
import { canonOrient, isSpecial, KINDS2, SPECIAL_KINDS } from './pieces';
import { TUNING2 } from './tuning';

export function encodeGame2(g: Game2State): string { return JSON.stringify(g); }

type Rec = Record<string, unknown>;
const isRec = (x: unknown): x is Rec => typeof x === 'object' && x !== null && !Array.isArray(x);
const int = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const ALL_QUESTS = ['express', 'nightBus', 'crossTown', 'fiveStops', 'fourSides', 'heart', 'threeTransfers', 'ring', 'tidy', 'longBoth'];
const DIE_KINDS_SET = new Set(['railS', 'railC', 'railT', 'roadS', 'roadC', 'roadT', 'stS', 'stC', 'via']);
const KIND_SET = new Set<string>(KINDS2);
const SPECIAL_SET = new Set<string>(SPECIAL_KINDS);

function validAction(a: unknown): a is Action2 {
  if (!isRec(a) || !int(a.cell, 0, 48) || !int(a.rot, 0, 3) || typeof a.flip !== 'boolean' || typeof a.kind !== 'string') return false;
  if (a.t === 'die') return int(a.die, 0, 3) && DIE_KINDS_SET.has(a.kind);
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
function validFinal(f: unknown): f is Final2 {
  if (!isRec(f)) return false;
  const loose = f.loose, castle = f.castle;
  return Array.isArray(f.networks) && f.networks.every((n) => isRec(n) && Array.isArray(n.exits) && Array.isArray(n.cells) && typeof n.points === 'number')
    && typeof f.netPoints === 'number' && validLine(f.rail) && validLine(f.road)
    && typeof f.railRibbon === 'number' && typeof f.roadRibbon === 'number'
    && isRec(castle) && Array.isArray(castle.cells) && typeof castle.full === 'boolean' && typeof castle.points === 'number'
    && Array.isArray(f.quests) && f.quests.length === 3 && f.quests.every((q) => isRec(q) && typeof q.id === 'string' && ALL_QUESTS.includes(q.id)
      && (q.round === null || int(q.round, 1, ROUNDS2)) && typeof q.points === 'number')
    && typeof f.questPoints === 'number' && Array.isArray(loose)
    && loose.every((l) => isRec(l) && int(l.cell, 0, 48) && int(l.dir, 0, 3)) && typeof f.total === 'number';
}

function validPlayer(p: unknown, phase: string, round: number): p is Player2 {
  if (!isRec(p) || !Array.isArray(p.pieces) || !p.pieces.every(validPiece)) return false;
  const pieces = p.pieces as Placed2[];
  if (new Set(pieces.map((q) => q.cell)).size !== pieces.length) return false;
  if (phase === 'place' && pieces.some((q) => q.round > round)) return false;
  if (!Array.isArray(p.pending) || !p.pending.every(validAction)) return false;
  const pending = p.pending as Action2[];
  if (!int(p.pendingCount, 0, 5) || (pending.length !== 0 && pending.length !== p.pendingCount)) return false;
  if (typeof p.done !== 'boolean' || typeof p.ready !== 'boolean' || !int(p.skipped, 0, 100)) return false;
  if (!Array.isArray(p.specialsUsed) || p.specialsUsed.length > TUNING2.SPECIALS_PER_GAME || new Set(p.specialsUsed).size !== p.specialsUsed.length) return false;
  if (!p.specialsUsed.every((k) => typeof k === 'string' && SPECIAL_SET.has(k))) return false;
  const onBoard = pieces.filter((q) => isSpecial(q.kind)).map((q) => q.kind).sort().join(',');
  if (onBoard !== [...(p.specialsUsed as string[])].sort().join(',')) return false;
  for (const a of pending) {
    const q = pieces.find((x) => x.cell === a.cell);
    if (!q || q.kind !== a.kind || q.round !== round || q.rot !== a.rot || q.flip !== a.flip) return false;
  }
  if (!isRec(p.questsDone)) return false;
  for (const [k, v] of Object.entries(p.questsDone)) if (!ALL_QUESTS.includes(k) || !int(v, 1, ROUNDS2)) return false;
  return true;
}

/** Strict; null on anything malformed or inconsistent. */
export function decodeGame2(text: string): Game2State | null {
  try {
    const g: unknown = JSON.parse(text);
    if (!isRec(g) || g.v !== 2 || g.rules !== 'night' || !int(g.seed, -2147483648, 4294967295)) return null;
    if (!int(g.round, 1, ROUNDS2) || (g.phase !== 'place' && g.phase !== 'sealed' && g.phase !== 'over')) return null;
    // layout
    if (!isRec(g.layout) || !Array.isArray(g.layout.exits) || g.layout.exits.length !== 10) return null;
    const placesSeen = new Set<string>();
    const nets: Net[] = [];
    for (let s = 0; s < 10; s++) {
      const e = g.layout.exits[s];
      if (!isRec(e) || e.slot !== s || e.cell !== SLOTS[s].cell || e.side !== SLOTS[s].side) return null;
      if (typeof e.place !== 'string' || !(e.place in PLACE_NET) || placesSeen.has(e.place) || PLACE_NET[e.place as keyof typeof PLACE_NET] !== e.net) return null;
      placesSeen.add(e.place);
      nets.push(e.net as Net);
    }
    if (nets.filter((n) => n === 'rail').length !== 5) return null;
    // quests
    if (!Array.isArray(g.quests) || g.quests.length !== 3 || new Set(g.quests).size !== 3
      || !g.quests.every((q) => typeof q === 'string' && ALL_QUESTS.includes(q))) return null;
    // dice
    const d = g.dice;
    if (!isRec(d) || !['railS', 'railC', 'railT'].includes(d.rail as string) || !['roadS', 'roadC', 'roadT'].includes(d.road as string)
      || !['S', 'C', 'T'].includes(d.free as string) || !['stS', 'stC', 'via', 'owl', 'wand'].includes(d.magic as string)) return null;
    if (!Array.isArray(g.players) || g.players.length !== 2) return null;
    if (!g.players.every((p) => validPlayer(p, g.phase as string, g.round as number))) return null;
    const over = g.phase === 'over';
    if (over !== (g.final !== null) || over !== (g.winner !== null)) return null;
    if (over) {
      if (!Array.isArray(g.final) || g.final.length !== 2 || !g.final.every(validFinal)) return null;
      if (g.winner !== 0 && g.winner !== 1 && g.winner !== 'tie') return null;
    }
    if (g.phase !== 'sealed' && g.phase !== 'over' && (g.players as Player2[]).some((p) => p.ready)) return null;
    return g as unknown as Game2State;
  } catch {
    return null;
  }
}
