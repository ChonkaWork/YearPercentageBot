// Piece shapes of «Нічний рейс» (classic rules): exits per group, orientations, canonical form. Pure; imports only `shared`.
import type { Dir, Rot } from '../shared/types';
import type { DieKind, Exit2, Kind2, LakeDieKind, RiverKind, SpecialKind, Wire } from '../shared/types2';

/** All 26 kinds: six basic routes, the three transfers, the six specials, the four river kinds and the lake kinds (with the auto-fill). */
export const KINDS2: Kind2[] = ['railS', 'railC', 'railT', 'roadS', 'roadC', 'roadT', 'stS', 'stC', 'via',
  'roadFork', 'railFork', 'roadCross', 'railCross', 'stCorner', 'stThrough',
  'riverS', 'riverC', 'bridgeRoad', 'bridgeRail', 'lakeB', 'lakeC', 'lakeT', 'pierBoth', 'pierRail', 'pierRoad', 'lakeF'];
/** The 9 kinds of the base dice. */
export const DIE_KINDS: DieKind[] = ['railS', 'railC', 'railT', 'roadS', 'roadC', 'roadT', 'stS', 'stC', 'via'];
export const RIVER_KINDS: RiverKind[] = ['riverS', 'riverC', 'bridgeRoad', 'bridgeRail'];
export const LAKE_DIE_KINDS: LakeDieKind[] = ['lakeB', 'lakeC', 'lakeT', 'pierBoth', 'pierRail', 'pierRoad'];
/** Every kind some die can give (base and expansion dice). */
export const ALL_DIE_KINDS: DieKind[] = [...DIE_KINDS, ...RIVER_KINDS, ...LAKE_DIE_KINDS];
export const SPECIAL_KINDS: SpecialKind[] = ['roadFork', 'railFork', 'roadCross', 'railCross', 'stCorner', 'stThrough'];

export interface Orient { rot: Rot; flip: boolean }

const N = 0, E = 1, S = 2, W = 3;
const R: Wire = 'rail';
const D: Wire = 'road';
const V: Wire = 'river';
const L: Wire = 'lake';
const x = (dir: Dir, net: Wire): Exit2 => ({ dir, net });

/** Groups at rot 0, flip false. Exits of one group are joined inside the cell. */
const BASE: Record<Kind2, Exit2[][]> = {
  railS: [[x(N, R), x(S, R)]],
  railC: [[x(N, R), x(E, R)]],
  railT: [[x(N, R), x(E, R), x(S, R)]],
  roadS: [[x(N, D), x(S, D)]],
  roadC: [[x(N, D), x(E, D)]],
  roadT: [[x(N, D), x(E, D), x(S, D)]],
  stS: [[x(N, R), x(S, D)]],
  stC: [[x(N, R), x(E, D)]],
  via: [[x(N, R), x(S, R)], [x(E, D), x(W, D)]],
  roadFork: [[x(N, D), x(E, D), x(S, D), x(W, R)]],
  railFork: [[x(N, R), x(E, R), x(S, R), x(W, D)]],
  roadCross: [[x(N, D), x(E, D), x(S, D), x(W, D)]],
  railCross: [[x(N, R), x(E, R), x(S, R), x(W, R)]],
  stCorner: [[x(N, D), x(E, D), x(S, R), x(W, R)]],
  stThrough: [[x(N, D), x(S, D), x(E, R), x(W, R)]],
  // rivers: a bridge keeps the river and the route in two separate groups (like the overpass)
  riverS: [[x(N, V), x(S, V)]],
  riverC: [[x(N, V), x(E, V)]],
  bridgeRoad: [[x(N, V), x(S, V)], [x(E, D), x(W, D)]],
  bridgeRail: [[x(N, V), x(S, V)], [x(E, R), x(W, R)]],
  // lakes: the water sides of one cell are one body of water; a pier is a station: its stems and its water side are one group
  lakeB: [[x(S, L)]],
  lakeC: [[x(S, L), x(E, L)]],
  lakeT: [[x(E, L), x(S, L), x(W, L)]],
  pierBoth: [[x(N, R), x(W, D), x(S, L)]],
  pierRail: [[x(N, R), x(S, L)]],
  pierRoad: [[x(N, D), x(S, L)]],
  lakeF: [[x(N, L), x(E, L), x(S, L), x(W, L)]],
};

const STATION_KINDS = new Set<Kind2>(['stS', 'stC', 'roadFork', 'railFork', 'stCorner', 'stThrough', 'pierBoth']);
const SPECIAL_SET = new Set<Kind2>(SPECIAL_KINDS);

function build(kind: Kind2, rot: Rot, flip: boolean): Exit2[][] {
  return BASE[kind].map((g) => g.map((e) => {
    const d: Dir = flip && e.dir === E ? W : flip && e.dir === W ? E : e.dir;
    return { dir: ((d + rot) % 4) as Dir, net: e.net };
  }));
}

const SIG: Record<Wire, string> = { rail: 'R', road: 'D', river: 'V', lake: 'L' };
/** Order-free fingerprint of an orientation (groups and exits sorted), used to find equal layouts. */
function signature(groups: Exit2[][]): string {
  return groups
    .map((g) => g.map((e) => `${e.dir}${SIG[e.net]}`).sort().join(''))
    .sort()
    .join('|');
}

const ROT_LIST: Rot[] = [0, 1, 2, 3];
const ORIENTS: Record<string, Orient[]> = {};
const SIG_TO_ORIENT: Record<string, Map<string, Orient>> = {};
for (const k of KINDS2) {
  const list: Orient[] = [];
  const map = new Map<string, Orient>();
  for (const flip of [false, true]) {
    for (const rot of ROT_LIST) {
      const sig = signature(build(k, rot, flip));
      if (!map.has(sig)) {
        const o = { rot, flip };
        map.set(sig, o);
        list.push(o);
      }
    }
  }
  ORIENTS[k] = list;
  SIG_TO_ORIENT[k] = map;
}

/**
 * Exit groups of a piece. Take the base groups; if `flip`, swap E and W; then rotate every exit by `rot`
 * quarter turns clockwise. Fresh copy: groups and exits in base order.
 */
export function exitsOf2(kind: Kind2, rot: Rot, flip: boolean): Exit2[][] {
  return build(kind, rot, flip);
}

/** Orientations with pairwise different exit layouts, lowest `flip` then lowest `rot` first. Fresh copy. */
export function orientsOf(kind: Kind2): Orient[] {
  return ORIENTS[kind].map((o) => ({ rot: o.rot, flip: o.flip }));
}

/** The member of `orientsOf(kind)` with the same exit layout as `(rot, flip)`. The engine stores pieces canonically. */
export function canonOrient(kind: Kind2, rot: Rot, flip: boolean): Orient {
  const o = SIG_TO_ORIENT[kind].get(signature(build(kind, rot, flip)));
  return o ? { rot: o.rot, flip: o.flip } : { rot, flip };   // unreachable: every input is in the map
}

/** Station kinds: they hold a group with both nets (a transfer). */
export function isStationKind(kind: Kind2): boolean {
  return STATION_KINDS.has(kind);
}
export function isSpecial(kind: Kind2): kind is SpecialKind {
  return SPECIAL_SET.has(kind);
}
const RIVER_SET = new Set<Kind2>(RIVER_KINDS);
const LAKE_SET = new Set<Kind2>([...LAKE_DIE_KINDS, 'lakeF']);
export const isRiverKind = (kind: Kind2): kind is RiverKind => RIVER_SET.has(kind);
export const isLakeKind = (kind: Kind2): boolean => LAKE_SET.has(kind);
const PIER_SET = new Set<Kind2>(['pierBoth', 'pierRail', 'pierRoad']);
export const isPier = (kind: Kind2): boolean => PIER_SET.has(kind);
/**
 * Kinds that need no joined end to be placed: the pure river pieces and the pure lake shapes. Every other kind (routes, bridges, piers) needs
 * one end joined (`canPlace2`).
 */
export const isFreeKind = (kind: Kind2): boolean => kind === 'riverS' || kind === 'riverC' || kind === 'lakeB' || kind === 'lakeC' || kind === 'lakeT' || kind === 'lakeF';

/** Per group (same order as `exitsOf2`): true when the group contains both nets. */
export function stationGroups(kind: Kind2, rot: Rot, flip: boolean): boolean[] {
  return build(kind, rot, flip).map((g) => g.some((e) => e.net === 'rail') && g.some((e) => e.net === 'road'));
}
