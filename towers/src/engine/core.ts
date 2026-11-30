// The rules of «Лиса гора» as a small mutable position with make/unmake (docs/PLAN.md 2, 3).
// This is the only place where the move rules live: the engine validates intents with it, the UI asks it
// for highlights, the bots search on it. Pure: no I/O, no clock, no randomness.
import type { PowerId, Seat, Step, StepKind } from '../shared/types.ts';

export const SIZE = 5;
export const CELLS = 25;
export const PUMPKIN = 4;                 // board value of a three-floor tower closed with a pumpkin

/** Charm codes used inside a Pos. 0 = no charm. The order is the order of POWER_IDS. */
export const PW = { none: 0, mitla: 1, kit: 2, zhaba: 3, tsap: 4, pavuk: 5, voron: 6, chort: 7, krit: 8, kvochka: 9, kocherha: 10 } as const;
export const POWER_IDS: readonly PowerId[] = ['mitla', 'kit', 'zhaba', 'tsap', 'pavuk', 'voron', 'chort', 'krit', 'kvochka', 'kocherha'];
export const powerCode = (id: PowerId | null): number => (id === null ? 0 : PW[id]);

const DX = [-1, 0, 1, -1, 1, -1, 0, 1];
const DY = [-1, -1, -1, 0, 0, 1, 1, 1];
/** NBD[c][d]: the neighbour of cell c in direction d, or -1. FAR[c][d]: two cells away in the same direction, or -1. */
export const NBD: number[][] = [];
export const FAR: number[][] = [];
/** NB[c]: the neighbours of c without the -1 holes. */
export const NB: number[][] = [];
for (let c = 0; c < CELLS; c++) {
  const x = c % SIZE, y = Math.floor(c / SIZE);
  const at = (xx: number, yy: number): number => (xx < 0 || yy < 0 || xx >= SIZE || yy >= SIZE ? -1 : xx + SIZE * yy);
  NBD.push(DX.map((dx, d) => at(x + dx, y + DY[d])));
  FAR.push(DX.map((dx, d) => at(x + 2 * dx, y + 2 * DY[d])));
  NB.push(NBD[c].filter((n) => n >= 0));
}

/**
 * A position in the play phase.
 * b[c]: 0..3 floors, 4 = pumpkin. w[seat * 2 + i]: the cell of witch i of that seat. o[c]: the witch index standing there, or -1.
 * ch[seat]: how many times the seat may still use its charm.
 * web[seat]: the cell the seat covered with the Spider's web in its last turn, -1 if none; it holds during the opponent's next turn.
 */
export interface Pos { b: number[]; w: number[]; o: number[]; pw: [number, number]; ch: [number, number]; web: [number, number]; hist: number[] }

export function makePos(board: readonly number[], witches: readonly (readonly number[])[], powers: readonly (PowerId | null)[],
  charges: readonly number[] = [0, 0], web: readonly number[] = [-1, -1]): Pos {
  const w = [witches[0][0], witches[0][1], witches[1][0], witches[1][1]];
  const o = new Array<number>(CELLS).fill(-1);
  w.forEach((c, i) => { if (c >= 0) o[c] = i; });
  return { b: [...board], w, o, pw: [powerCode(powers[0] ?? null), powerCode(powers[1] ?? null)], ch: [charges[0], charges[1]], web: [web[0], web[1]], hist: [] };
}

// ---------- turns as integers ----------
// A turn is at most three steps. Step i sits in bits 9i..9i+8: kind (3 bits) | witch (1 bit) | cell (5 bits).
// Bit 30 marks a turn that wins the game, bit 29 a turn that spends one use of the charm.
export const K_MOVE = 1, K_BUILD = 2, K_BUTT = 3, K_RAZE = 4, K_WEB = 5;
export const WIN = 1 << 30;
export const USE = 1 << 29;
const STEPS_MASK = (1 << 27) - 1;
const KINDS: readonly (StepKind | null)[] = [null, 'move', 'build', 'butt', 'raze', 'web'];
const mk = (k: number, w: number, c: number): number => (k << 6) | (w << 5) | c;

export function encodeTurn(steps: readonly Step[]): number {
  let t = 0;
  steps.forEach((s, i) => { t |= mk(KINDS.indexOf(s.k), s.w, s.c) << (9 * i); });
  return t;
}
export function decodeTurn(t: number): Step[] {
  const out: Step[] = [];
  for (let i = 0; i < 3; i++) {
    const s = (t >> (9 * i)) & 511;
    const k = KINDS[s >> 6];
    if (!k) break;
    out.push({ k, w: ((s >> 5) & 1) as 0 | 1, c: s & 31 });
  }
  return out;
}
export const isWin = (t: number): boolean => (t & WIN) !== 0;
export const usesCharm = (t: number): boolean => (t & USE) !== 0;
export const stepsOf = (t: number): number => t & STEPS_MASK;

/** Rule details of the charms. The shipped values are RULE_PARAMS; scripts/balance.ts tries others with --set. */
export interface RuleParams {
  /** How many times per game each charm works. */
  uses: Record<PowerId, number>;
  /** Broom: how many floors up the jump may go (0 = level or down only). */
  mitlaUp: number;
  /** Cat: may the first of the two steps go up. */
  kitUp: boolean;
  /** Toad: the highest level a witch may raise herself to. */
  zhabaMax: number;
  /** Goat: does the butt replace the build of that turn. */
  tsapNoBuild: boolean;
  /** Goat: may it butt a witch that stands higher than the butting one. */
  tsapHigher: boolean;
  /** Goat: may it butt diagonally. */
  tsapDiagonal: boolean;
  /** Spider: the highest tower the web may cover (2 = never a third floor). */
  webMax: number;
  /** Raven: the highest level the far build may produce (4 = it may also bring a pumpkin). */
  voronMax: number;
  /** Mole: the highest level it may take a floor from (3 = any floor, never a pumpkin). */
  kritMax: number;
  /** Broom: may she jump over an enemy witch too (false = only over the own one). */
  mitlaAny: boolean;
  /** Broom, Cat: does the charm replace the build of that turn. */
  mitlaNoBuild: boolean;
  kitNoBuild: boolean;
  /** Poker: the highest level the build across a cell may produce (4 = it may also place a pumpkin). */
  kocherhaMax: number;
}
export const RULE_PARAMS: RuleParams = {
  uses: { mitla: 1, kit: 1, zhaba: 1, tsap: 1, pavuk: 1, voron: 1, chort: 1, krit: 1, kvochka: 1, kocherha: 1 },
  mitlaUp: 0, mitlaAny: true, mitlaNoBuild: false, kitUp: true, kitNoBuild: true, zhabaMax: 1,
  tsapNoBuild: true, tsapHigher: true, tsapDiagonal: false, webMax: 2, voronMax: 2, kritMax: 3, kocherhaMax: 3,
};

/** The cell `seat` may not enter this turn because of the opponent's web, or -1. */
export function webCell(p: Pos, seat: Seat): number {
  return p.web[1 - seat];
}

/** Every legal complete turn of `seat`. An empty list means the seat has lost. */
export function genTurns(p: Pos, seat: Seat, out: number[] = [], rp: RuleParams = RULE_PARAMS): number[] {
  const me = p.pw[seat];
  const { b, o, w } = p;
  const can = p.ch[seat] > 0;
  const web = p.web[1 - seat];
  for (let i = 0; i < 2; i++) {
    const wi = seat * 2 + i;
    const from = w[wi];
    const h = b[from];
    for (let d = 0; d < 8; d++) {
      const n = NBD[from][d];
      if (n < 0) continue;
      let to = -1;
      let use = 0;
      if (o[n] < 0) { if (b[n] < PUMPKIN) to = n; }
      else if (me === PW.mitla && can && (rp.mitlaAny || (o[n] >> 1) === seat)) {
        const l = FAR[from][d];
        if (l >= 0 && o[l] < 0 && b[l] < PUMPKIN && b[l] - h <= rp.mitlaUp) { to = l; use = USE; }
      }
      if (to < 0) continue;
      const up = b[to] - h;
      if (to === web) continue;
      if (up > 1) continue;
      const m1 = mk(K_MOVE, i, to) | use;
      if (b[to] === 3 && h < 3) { out.push(m1 | WIN); continue; }
      if (use && rp.mitlaNoBuild) { out.push(m1); continue; }
      o[from] = -1; o[to] = wi; w[wi] = to;
      builds(p, seat, i, to, m1, 1, out, rp);
      if (me === PW.kit && can && (rp.kitUp || up <= 0)) {
        for (const n2 of NB[to]) {
          if (o[n2] >= 0 || b[n2] >= PUMPKIN || b[n2] > b[to] || n2 === from || n2 === web) continue;
          if (rp.kitNoBuild) { out.push(m1 | (mk(K_MOVE, i, n2) << 9) | USE); continue; }
          o[to] = -1; o[n2] = wi; w[wi] = n2;
          builds(p, seat, i, n2, m1 | (mk(K_MOVE, i, n2) << 9) | USE, 2, out, rp);
          o[n2] = -1; o[to] = wi; w[wi] = to;
        }
      } else if (me === PW.tsap && can) {
        for (let d2 = 0; d2 < 8; d2++) {
          const e = NBD[to][d2];
          if (e < 0) continue;
          const v = o[e];
          if (v < 0 || (v >> 1) === seat || (!rp.tsapHigher && b[e] > b[to]) || (!rp.tsapDiagonal && (d2 === 0 || d2 === 2 || d2 === 5 || d2 === 7))) continue;
          const dest = FAR[to][d2];
          if (dest < 0 || o[dest] >= 0 || b[dest] >= PUMPKIN) continue;
          const t = m1 | (mk(K_BUTT, i, e) << 9) | USE;
          if (rp.tsapNoBuild) { out.push(t); continue; }
          o[e] = -1; o[dest] = v; w[v] = dest;
          builds(p, seat, i, to, t, 2, out, rp);
          o[dest] = -1; o[e] = v; w[v] = e;
        }
      }
      o[to] = -1; o[from] = wi; w[wi] = from;
    }
    // Brood hen: the witch stays where she is and only builds
    if (me === PW.kvochka && can) builds(p, seat, i, from, USE, 0, out, rp);
    // Imp: the build comes first, then a step that does not go up
    if (me === PW.chort && can) {
      for (const c of NB[from]) {
        if (o[c] >= 0 || b[c] >= PUMPKIN) continue;
        b[c]++;
        for (const to of NB[from]) {
          if (o[to] >= 0 || b[to] >= PUMPKIN || b[to] > h || to === web) continue;
          out.push(mk(K_BUILD, i, c) | (mk(K_MOVE, i, to) << 9) | USE);
        }
        b[c]--;
      }
    }
  }
  return out;
}

function builds(p: Pos, seat: Seat, i: number, at: number, acc: number, n: number, out: number[], rp: RuleParams): void {
  const me = p.pw[seat];
  const { b, o } = p;
  for (const c of NB[at]) if (o[c] < 0 && b[c] < PUMPKIN) out.push(acc | (mk(K_BUILD, i, c) << (9 * n)));
  if (p.ch[seat] <= 0 || (acc & USE) !== 0) return;
  const extra = (k: number, c: number): void => { out.push(acc | (mk(k, i, c) << (9 * n)) | USE); };
  if (me === PW.kocherha) { for (const c of FAR[at]) if (c >= 0 && o[c] < 0 && b[c] < rp.kocherhaMax) extra(K_BUILD, c); }
  else if (me === PW.zhaba) { if (b[at] < rp.zhabaMax) extra(K_BUILD, at); }
  else if (me === PW.voron) { for (let c = 0; c < CELLS; c++) if (b[c] < rp.voronMax && o[c] < 0 && !NB[at].includes(c)) extra(K_BUILD, c); }
  else if (me === PW.krit) { for (const c of NB[at]) if (o[c] < 0 && b[c] >= 1 && b[c] <= rp.kritMax) extra(K_RAZE, c); }
  else if (me === PW.pavuk) { for (const c of NB[at]) if (o[c] < 0 && b[c] <= rp.webMax) extra(K_WEB, c); }
}

/** Plays a turn produced by genTurns. `undo` reverses exactly the last played turn (they nest like a stack). */
export function play(p: Pos, seat: Seat, t: number): void {
  p.hist.push(p.web[seat]);
  p.web[seat] = -1;
  if (t & USE) p.ch[seat]--;
  for (let s = 0; s < 3; s++) {
    const st = (t >> (9 * s)) & 511;
    const k = st >> 6;
    if (k === 0) break;
    const wi = seat * 2 + ((st >> 5) & 1);
    const c = st & 31;
    if (k === K_MOVE) {
      const from = p.w[wi];
      p.hist.push(from);
      p.o[from] = -1; p.w[wi] = c; p.o[c] = wi;
    } else if (k === K_BUILD) p.b[c]++;
    else if (k === K_RAZE) p.b[c]--;
    else if (k === K_WEB) p.web[seat] = c;
    else {
      const dest = c + (c - p.w[wi]);
      const v = p.o[c];
      p.o[c] = -1; p.w[v] = dest; p.o[dest] = v;
    }
  }
}

export function undo(p: Pos, seat: Seat, t: number): void {
  for (let s = 2; s >= 0; s--) {
    const st = (t >> (9 * s)) & 511;
    const k = st >> 6;
    if (k === 0) continue;
    const wi = seat * 2 + ((st >> 5) & 1);
    const c = st & 31;
    if (k === K_MOVE) {
      const from = p.hist.pop() as number;
      p.o[c] = -1; p.w[wi] = from; p.o[from] = wi;
    } else if (k === K_BUILD) p.b[c]--;
    else if (k === K_RAZE) p.b[c]++;
    else if (k === K_WEB) { /* restored below */ }
    else {
      const dest = c + (c - p.w[wi]);
      const v = p.o[dest];
      p.o[dest] = -1; p.w[v] = c; p.o[c] = v;
    }
  }
  if (t & USE) p.ch[seat]++;
  p.web[seat] = p.hist.pop() as number;
}
