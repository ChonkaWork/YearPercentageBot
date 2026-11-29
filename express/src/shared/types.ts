export type Dir = 0 | 1 | 2 | 3;                 // N E S W
export type Rot = 0 | 1 | 2 | 3;
export type Seat = 0 | 1;
export type Color = 'r' | 'g' | 'b' | 'y';
export type Terrain = 'plain' | 'lake' | 'forest';
export type TrackFace = 'straight' | 'curve' | 'switch' | 'halt' | 'cross' | 'dcurve';
export type PieceKind = TrackFace | 'bridge' | 'tunnelS' | 'tunnelC';
/** Same map for both seats (default) or the pair's two maps, checked for equal strength. */
export type MapMode = 'same' | 'different';
export type MagicFace = 'bridge' | 'tunnel' | 'wand' | 'owl' | 'floo' | 'willow';
export type PlaceId = 'hogwarts' | 'hogsmeade' | 'diagon' | 'burrow' | 'hagrid' | 'shack'
  | 'godric' | 'gringotts' | 'cauldron' | 'quidditch' | 'honeydukes' | 'privet';
export type OrderId = 'twoLines' | 'fourColours' | 'sixStations' | 'directHogwarts' | 'hogwartsLoop'
  | 'twoBridges' | 'twoTunnels' | 'junctions' | 'longLine' | 'threeHalts' | 'tidy' | 'square';

export interface StationDef { cell: number; color: Color; place: PlaceId }
export interface MapDef {
  id: string;                 // e.g. 'p03a'
  rows: string[];             // GRID strings of GRID chars: '.' plain, '~' lake, '^' forest, 'D' depot, 'r' 'g' 'b' 'y' station
  stations: StationDef[];     // 8 entries, 2 per colour, cells match rows; exactly one has place 'hogwarts'
  depot: number;
}
export interface MapPair { id: string; a: MapDef; b: MapDef; stats?: PairStats }
export interface PairStats { games: number; winShareA: number; meanA: number; meanB: number; sdA: number; sdB: number }

export interface PlacedPiece { cell: number; kind: PieceKind; rot: Rot; round: number }
export interface BoardState { pieces: PlacedPiece[]; floo: number[]; willows: number[] }   // floo = station cells with a fireplace

export type Action =
  | { t: 'piece'; die: 0 | 1 | 2 | 3; kind: PieceKind; cell: number; rot: Rot }   // die 3 is the magic die
  | { t: 'floo'; die: 3; cell: number };

export type Intent =
  | { t: 'willow'; cell: number }       // phase 'willow': a cell on the OPPONENT's map
  | { t: 'act'; action: Action }        // phase 'place'
  | { t: 'undo' } | { t: 'reset' } | { t: 'done' };

export type IntentError = 'wrong_phase' | 'already_done' | 'die_used' | 'bad_kind' | 'illegal_cell'
  | 'nothing_to_undo' | 'must_place' | 'bad_intent';

export interface RoundScore { round: number; deliveries: number; colours: Color[]; halts: number;
  orders: { id: OrderId; points: number }[]; total: number }
export interface PlayerState {
  board: BoardState;
  pending: Action[];                    // this round's actions, in order (for undo); their pieces are already in board
  done: boolean;
  willowPick: number | null;            // -1 in a redacted view = "picked, hidden"
  rounds: RoundScore[];
  ordersDone: Partial<Record<OrderId, number>>;   // round in which this player fulfilled it
  skipped: number;                      // dice skipped so far (statistics only)
}
export interface Dice { track: [TrackFace, TrackFace, TrackFace]; magic: MagicFace }
export interface FinalScore { rounds: number; looseEnds: number; total: number }
export interface GameState {
  v: 1;
  seed: number;
  pairId: string;
  maps: [MapDef, MapDef];               // index = seat
  orders: [OrderId, OrderId, OrderId];
  round: number;                        // 1..ROUNDS; stays ROUNDS when over
  phase: 'willow' | 'place' | 'over';
  dice: Dice;
  players: [PlayerState, PlayerState];
  final: [FinalScore, FinalScore] | null;
  winner: Seat | 'tie' | null;
}
