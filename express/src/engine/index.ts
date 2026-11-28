// STUB (WS0 part A). WS1 replaces this file with re-exports of pieces.ts, board.ts, legal.ts, graph.ts,
// scoring.ts, orders.ts, game.ts, routes.ts, path.ts, completions.ts and serialize.ts. Signatures: PLAN 2.3 and 5.4.
import type {
  Action, BoardState, Color, Dice, Dir, FinalScore, GameState, Intent, IntentError, MapDef, MapPair,
  OrderId, PieceKind, PlacedPiece, PlayerState, Rot, RoundScore, Seat, StationDef, Terrain,
} from '../shared/types';

const nope = (): never => {
  throw new Error('not implemented');
};

// pieces.ts
export function exitsOf(_kind: PieceKind, _rot: Rot): Dir[][] { return nope(); }
export function mirrorRot(_kind: PieceKind, _rot: Rot): Rot { return nope(); }
export function distinctRots(_kind: PieceKind): Rot[] { return nope(); }

// board.ts
export interface CellInfo { terrain: Terrain; station: StationDef | null; depot: boolean; willow: boolean; piece: PlacedPiece | null; floo: boolean }
export function cellInfo(_map: MapDef, _board: BoardState, _cell: number): CellInfo { return nope(); }
export function neighbour(_cell: number, _d: Dir): number | null { return nope(); }
export function emptyBoard(): BoardState { return nope(); }

// legal.ts
export function canPlace(_map: MapDef, _board: BoardState, _kind: PieceKind, _cell: number, _rot: Rot): boolean { return nope(); }
export function kindsForDie(_dice: Dice, _die: 0 | 1 | 2 | 3): PieceKind[] { return nope(); }
export function usedDice(_p: PlayerState, _dice: Dice): boolean[] { return nope(); }
export function legalActions(_g: GameState, _seat: Seat, _die: 0 | 1 | 2 | 3): Action[] { return nope(); }
export function hasLegalAction(_g: GameState, _seat: Seat, _die: 0 | 1 | 2 | 3): boolean { return nope(); }
export function legalWillowCells(_g: GameState, _targetSeat: Seat): number[] { return nope(); }

// graph.ts
export interface Analysis {
  network: boolean[];
  groupInN(cell: number, groupIndex: number): boolean;
  stationsInN: number[];
  delivering: Color[];
  haltsInN: number;
  piecesInN: number;
  looseEnds: { cell: number; dir: Dir }[];
  cycles: number;
}
export function analyze(_map: MapDef, _board: BoardState, _opts?: { floo?: boolean }): Analysis { return nope(); }

// scoring.ts
export function scoreRound(_g: GameState, _seat: Seat): RoundScore { return nope(); }
export function finalScore(_g: GameState, _seat: Seat): FinalScore { return nope(); }

// orders.ts
export const ORDER_IDS: OrderId[] = ['twoLines', 'fourColours', 'sixStations', 'directHogwarts', 'hogwartsLoop',
  'twoBridges', 'twoTunnels', 'junctions', 'longLine', 'threeHalts', 'tidy', 'square'];
export function orderFulfilled(_id: OrderId, _map: MapDef, _board: BoardState): boolean { return nope(); }
export function orderProgress(_id: OrderId, _map: MapDef, _board: BoardState): number { return nope(); }
export function drawOrders(_rng: () => number): [OrderId, OrderId, OrderId] { return nope(); }

// game.ts
export function rollRound(_seed: number, _round: number): Dice { return nope(); }
export function newGame(_o: { seed: number; pair: MapPair; swap: boolean }): GameState { return nope(); }
export function applyIntent(_g: GameState, _seat: Seat, _intent: Intent): { ok: true; state: GameState } | { ok: false; error: IntentError } { return nope(); }
export function redactFor(_g: GameState, _seat: Seat): GameState { return nope(); }

// completions.ts
export type Completion =
  | { kind: 'pair'; color: Color; from: number; to: number }
  | { kind: 'order'; order: OrderId; from: number; to: number }
  | { kind: 'loop'; cells: number[] };
export function diffCompletions(_map: MapDef, _before: BoardState, _after: BoardState, _orders: OrderId[],
  _ordersDone: Partial<Record<OrderId, number>>): Completion[] { return nope(); }

// routes.ts
export interface RouteStep { cell: number; enter: Dir | null; exit: Dir | null; floo?: boolean }
export function routeBetween(_map: MapDef, _board: BoardState, _from: number, _to: number): RouteStep[] | null { return nope(); }
export function loopThrough(_map: MapDef, _board: BoardState, _cell: number): number[] | null { return nope(); }

// path.ts
export interface PathSeg { kind: 'line' | 'arc' | 'jump' | 'hidden-line' | 'hidden-arc'; x0: number; y0: number; x1: number; y1: number; cx?: number; cy?: number; cw?: boolean; len: number; cell: number }
export interface TrainPath { segs: PathSeg[]; length: number; stops: { at: number; cell: number }[] }
export function buildPath(_map: MapDef, _board: BoardState, _steps: RouteStep[]): TrainPath { return nope(); }
export function pointAt(_path: TrainPath, _dist: number): { x: number; y: number; angle: number; hidden: boolean } { return nope(); }

// serialize.ts
export function encodeGame(_g: GameState): string { return nope(); }
export function decodeGame(_text: string): GameState | null { return nope(); }
