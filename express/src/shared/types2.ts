// Types of the second ruleset «Нічний рейс» (PLAN-V2 4.1). Frozen after V0; workstreams never edit this file.
import type { Dir, Rot, Seat } from './types';

export type Net = 'rail' | 'road';
export type BasicKind = 'railS' | 'railC' | 'railT' | 'roadS' | 'roadC' | 'roadT';
export type TransferKind = 'stS' | 'stC' | 'via';
export type SpecialKind = 'kingsX' | 'kazan' | 'weave' | 'twinRail' | 'twinRoad' | 'duo';
/** A kind a die can give. */
export type DieKind = BasicKind | TransferKind;
export type Kind2 = DieKind | SpecialKind;
export type Shape = 'S' | 'C' | 'T';
export type MagicFace2 = 'stS' | 'stC' | 'via' | 'owl' | 'wand';
export type PlaceId2 = 'platform' | 'hogsmeade' | 'gringotts' | 'quidditch' | 'shack'
  | 'cauldron' | 'privet' | 'burrow' | 'godric' | 'diagon';
export type QuestId = 'express' | 'nightBus' | 'crossTown' | 'fiveStops' | 'fourSides'
  | 'heart' | 'threeTransfers' | 'ring' | 'tidy' | 'longBoth';

/** One exit of a piece: a side and the net that leaves through it. */
export interface Exit2 { dir: Dir; net: Net }
/** A board exit (a named stop on the map edge). `slot` 0..9, see PLAN-V2 2.1. */
export interface BoardExit { slot: number; cell: number; side: Dir; net: Net; place: PlaceId2 }
/** The ten board exits, index = slot. */
export interface Layout2 { exits: BoardExit[] }
export interface Placed2 { cell: number; kind: Kind2; rot: Rot; flip: boolean; round: number }

export interface Dice2 { rail: 'railS' | 'railC' | 'railT'; road: 'roadS' | 'roadC' | 'roadT'; free: Shape; magic: MagicFace2 }

export type Action2 =
  | { t: 'die'; die: 0 | 1 | 2 | 3; kind: DieKind; cell: number; rot: Rot; flip: boolean }
  | { t: 'special'; kind: SpecialKind; cell: number; rot: Rot; flip: boolean };
export type Intent2 =
  | { t: 'act'; action: Action2 }
  | { t: 'undo' } | { t: 'reset' } | { t: 'done' }
  | { t: 'ready' };                                    // phase 'sealed'
export type IntentError2 = 'wrong_phase' | 'already_done' | 'die_used' | 'bad_kind' | 'occupied' | 'mismatch' | 'no_link'
  | 'special_round' | 'special_limit' | 'special_used' | 'nothing_to_undo' | 'must_place' | 'bad_intent';

export interface Player2 {
  pieces: Placed2[];                      // the board; this round's pieces are included (removed in a redacted opponent view)
  pending: Action2[];                     // this round's actions in order (empty in a redacted opponent view)
  pendingCount: number;                   // = pending.length, survives redaction
  done: boolean;
  specialsUsed: SpecialKind[];            // in order of use (this round's hidden in a redacted opponent view)
  questsDone: Partial<Record<QuestId, number>>;   // round of fulfilment, public
  skipped: number;
  ready: boolean;                         // phase 'sealed'
}
export interface NetScore { exits: number[]; cells: number[]; points: number }        // exits = slots, ascending
export interface LineScore { cells: number[]; points: number }                        // cells in travel order
export interface Final2 {
  networks: NetScore[];                   // only networks (>= 2 exits), most exits first, then lowest slot
  netPoints: number;
  rail: LineScore; road: LineScore;
  railRibbon: number; roadRibbon: number; // 0, RIBBON_TIE or RIBBON
  castle: { cells: number[]; full: boolean; points: number };
  quests: { id: QuestId; round: number | null; points: number }[];   // the 3 quests in game order
  questPoints: number;
  loose: { cell: number; dir: Dir }[];
  total: number;
}
export interface Game2State {
  v: 2;
  rules: 'night';
  seed: number;
  layout: Layout2;
  quests: [QuestId, QuestId, QuestId];
  round: number;                          // 1..7; stays 7 in 'sealed' and 'over'
  phase: 'place' | 'sealed' | 'over';
  dice: Dice2;
  players: [Player2, Player2];
  final: [Final2, Final2] | null;         // null until 'over'
  winner: Seat | 'tie' | null;
}
