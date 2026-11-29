// Types of the second ruleset «Нічний рейс» (classic rules, docs/DEVIATIONS-V2.md «Класичні правила»).
import type { Dir, Rot, Seat } from './types';

export type Net = 'rail' | 'road';
export type BasicKind = 'railS' | 'railC' | 'railT' | 'roadS' | 'roadC' | 'roadT';
/** `via` is the overpass; `stS` the straight station; `stC` the curve station. */
export type TransferKind = 'stS' | 'stC' | 'via';
/**
 * The six special routes. All their ends are joined inside the tile.
 * `roadFork`: road on 3 sides, rail on 1, joined by a station. `railFork`: road on 1 side, rail on 3. `roadCross`, `railCross`: 4-way
 * crossroads. `stCorner`: road on 2 adjacent sides, rail on the other 2. `stThrough`: road on 2 opposite sides, rail on the other 2.
 */
export type SpecialKind = 'roadFork' | 'railFork' | 'roadCross' | 'railCross' | 'stCorner' | 'stThrough';
/** A kind a die can give. */
export type DieKind = BasicKind | TransferKind;
export type Kind2 = DieKind | SpecialKind;
export type PlaceId2 = 'platform' | 'hogsmeade' | 'gringotts' | 'quidditch' | 'shack' | 'hagrid'
  | 'cauldron' | 'privet' | 'burrow' | 'godric' | 'diagon' | 'honey';

/** One exit of a piece: a side and the net that leaves through it. */
export interface Exit2 { dir: Dir; net: Net }
/** A board exit (a named stop on the map edge). `slot` 0..11, clockwise from the top left. */
export interface BoardExit { slot: number; cell: number; side: Dir; net: Net; place: PlaceId2 }
/** The twelve board exits, index = slot. */
export interface Layout2 { exits: BoardExit[] }
export interface Placed2 { cell: number; kind: Kind2; rot: Rot; flip: boolean; round: number }

/** The roll of a round: three route dice and the special die. Dice 0..2 are the route dice, die 3 is the special die. */
export interface Dice2 { routes: [BasicKind, BasicKind, BasicKind]; special: TransferKind }

export type Action2 =
  | { t: 'die'; die: 0 | 1 | 2 | 3; kind: DieKind; cell: number; rot: Rot; flip: boolean }
  | { t: 'special'; kind: SpecialKind; cell: number; rot: Rot; flip: boolean };
export type Intent2 =
  | { t: 'act'; action: Action2 }
  | { t: 'undo' } | { t: 'reset' } | { t: 'done' }
  | { t: 'ready' };                                    // phase 'sealed'
export type IntentError2 = 'wrong_phase' | 'already_done' | 'die_used' | 'bad_kind' | 'occupied' | 'no_link'
  | 'special_round' | 'special_limit' | 'special_used' | 'nothing_to_undo' | 'must_place' | 'bad_intent';

export interface Player2 {
  pieces: Placed2[];                      // the board; this round's pieces are included (removed in a redacted opponent view)
  pending: Action2[];                     // this round's actions in order (empty in a redacted opponent view)
  pendingCount: number;                   // = pending.length, survives redaction
  done: boolean;
  specialsUsed: SpecialKind[];            // in order of use (this round's hidden in a redacted opponent view)
  skipped: number;
  ready: boolean;                         // phase 'sealed'
}
export interface NetScore { exits: number[]; cells: number[]; points: number }        // exits = slots, ascending
/** `cells` in travel order; a cell the line passes more than once appears more than once. `points` = `cells.length`. */
export interface LineScore { cells: number[]; points: number }
export interface Final2 {
  networks: NetScore[];                   // only networks (>= 2 exits), most exits first, then lowest slot
  netPoints: number;
  rail: LineScore; road: LineScore;       // longest rail, longest road
  centre: { cells: number[]; points: number };
  errors: { cell: number; dir: Dir }[];   // route ends that join nothing and do not face the board edge
  total: number;
}
export interface Game2State {
  v: 2;
  rules: 'night';
  seed: number;
  layout: Layout2;
  round: number;                          // 1..7; stays 7 in 'sealed' and 'over'
  phase: 'place' | 'sealed' | 'over';
  dice: Dice2;
  players: [Player2, Player2];
  final: [Final2, Final2] | null;         // null until 'over'
  winner: Seat | 'tie' | null;
}
