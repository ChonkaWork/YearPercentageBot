// Engine 2 public API (PLAN-V2 4.3 and 6.1). V0 implements `pieces.ts` fully; everything else is a typed stub that
// throws until V1 replaces it. V1: replace each stub block below by `export * from './<file>'` (keep these signatures).
// Pure and deterministic; imports only `shared` and `engine/path`.
import type { TrainPath } from '../engine/path';
import type { Dir, Rot, Seat } from '../shared/types';
import type {
  Action2, Dice2, DieKind, Final2, Game2State, Intent2, IntentError2, Kind2, Layout2, LineScore, Net, NetScore,
  Placed2, PlaceId2, Player2, QuestId, SpecialKind, BoardExit,
} from '../shared/types2';

export * from './pieces';
export { pointAt } from '../engine/path';

const todo = (name: string): never => { throw new Error(`not implemented: ${name}`); };

// ---- layout.ts -------------------------------------------------------------------------------------------------
/** Rejection sampling over the ten slots (PLAN-V2 2.1); falls back to `FIXTURE_LAYOUT` after 500 tries. */
export function drawLayout(_rng: () => number): Layout2 { return todo('drawLayout'); }
export function exitAt(_layout: Layout2, _cell: number, _side: Dir): BoardExit | null { return todo('exitAt'); }
export function slotOfPlace(_layout: Layout2, _place: PlaceId2): number { return todo('slotOfPlace'); }

// ---- board.ts --------------------------------------------------------------------------------------------------
/** 49 entries, `null` for an empty cell. */
export function grid2(_pieces: Placed2[]): (Placed2 | null)[] { return todo('grid2'); }
/** Neighbour cell in direction `d`, or null off the board. */
export function neighbour2(_cell: number, _d: Dir): number | null { return todo('neighbour2'); }

// ---- legal.ts --------------------------------------------------------------------------------------------------
export type PlaceCheck = 'ok' | 'occupied' | 'mismatch' | 'no_link';
export function canPlace2(_layout: Layout2, _pieces: Placed2[], _kind: Kind2, _cell: number, _rot: Rot, _flip: boolean): PlaceCheck { return todo('canPlace2'); }
export function kindsForDie2(_dice: Dice2, _die: 0 | 1 | 2 | 3): DieKind[] { return todo('kindsForDie2'); }
/** Length 4: which dice this player has used this round. */
export function usedDice2(_p: Player2): boolean[] { return todo('usedDice2'); }
/** Distinct orientations only. */
export function legalActions2(_g: Game2State, _seat: Seat, _die: 0 | 1 | 2 | 3): Action2[] { return todo('legalActions2'); }
export function hasLegalAction2(_g: Game2State, _seat: Seat, _die: 0 | 1 | 2 | 3): boolean { return todo('hasLegalAction2'); }
/** `thisRound`: one special may still be placed this round. */
export function specialsLeft(_p: Player2): { kinds: SpecialKind[]; thisRound: boolean } { return todo('specialsLeft'); }
export function legalSpecials2(_g: Game2State, _seat: Seat): Action2[] { return todo('legalSpecials2'); }

// ---- graph.ts --------------------------------------------------------------------------------------------------
export interface Comp { exits: number[]; cells: number[] }          // slots ascending; cells ascending, each cell once
export interface Analysis2 {
  comps: Comp[];
  compOf(cell: number, group: number): number;
  networks: Comp[];                    // comps with >= 2 exits, most exits first, then lowest slot
  lit: number[];                       // lit castle cells
  loose: { cell: number; dir: Dir }[];
  cycles: number;
  exitComp: number[];                  // per slot: comp index, or -1 when nothing is attached
}
/** `only`: analyse the rail-only or road-only graph. */
export function analyze2(_layout: Layout2, _pieces: Placed2[], _opts?: { only?: Net }): Analysis2 { return todo('analyze2'); }

// ---- longest.ts ------------------------------------------------------------------------------------------------
/** Cells of the longest line of `net` in travel order; `[]` for none. Deterministic tie-break (PLAN-V2 2.6). */
export function longestLine(_pieces: Placed2[], _net: Net): number[] { return todo('longestLine'); }

// ---- quests.ts -------------------------------------------------------------------------------------------------
export const QUEST_IDS: QuestId[] = ['express', 'nightBus', 'crossTown', 'fiveStops', 'fourSides', 'heart', 'threeTransfers',
  'ring', 'tidy', 'longBoth'];
export const QUEST_GROUP: Partial<Record<QuestId, 'A' | 'B'>> = {
  express: 'A', nightBus: 'A', crossTown: 'A', fiveStops: 'B', fourSides: 'B',
};
export function questFulfilled(_id: QuestId, _layout: Layout2, _pieces: Placed2[]): boolean { return todo('questFulfilled'); }
/** In [0, 0.95] while unfulfilled, exactly 1 when fulfilled. */
export function questProgress(_id: QuestId, _layout: Layout2, _pieces: Placed2[]): number { return todo('questProgress'); }
export function drawQuests(_rng: () => number): [QuestId, QuestId, QuestId] { return todo('drawQuests'); }

// ---- scoring.ts ------------------------------------------------------------------------------------------------
export interface BoardScore { networks: NetScore[]; netPoints: number; rail: LineScore; road: LineScore;
  castle: Final2['castle']; loose: Final2['loose'] }
/** One board, no ribbons, no quests (notebook, bots). */
export function scoreBoard(_layout: Layout2, _pieces: Placed2[]): BoardScore { return todo('scoreBoard'); }
export function questPoints(_g: Game2State, _seat: Seat): Final2['quests'] { return todo('questPoints'); }
export function finalScores(_g: Game2State): [Final2, Final2] { return todo('finalScores'); }
export function decideWinner2(_f: [Final2, Final2]): Seat | 'tie' { return todo('decideWinner2'); }

// ---- game.ts ---------------------------------------------------------------------------------------------------
export function rollRound2(_seed: number, _round: number): Dice2 { return todo('rollRound2'); }
/** Overrides are for tests and debug. */
export function newGame2(_o: { seed: number; layout?: Layout2; quests?: [QuestId, QuestId, QuestId] }): Game2State { return todo('newGame2'); }
/** Never mutates its input and never throws. */
export function applyIntent2(_g: Game2State, _seat: Seat, _intent: Intent2): { ok: true; state: Game2State } | { ok: false; error: IntentError2 } { return todo('applyIntent2'); }
export function redactFor2(_g: Game2State, _seat: Seat): Game2State { return todo('redactFor2'); }

// ---- routes.ts -------------------------------------------------------------------------------------------------
export type Endpoint = { slot: number } | { cell: number };
/** enter null on the first step when it starts inside a cell; exit null on the last step when it ends inside a cell. */
export interface Step2 { cell: number; enter: Dir | null; exit: Dir | null; netIn: Net | null; netOut: Net | null; station: boolean }
export type EdgeStep2 = Step2 & { edge?: 'in' | 'out' };
/** Shortest in cells, BFS over groups; null when not connected. */
export function routeBetween2(_layout: Layout2, _pieces: Placed2[], _from: Endpoint, _to: Endpoint): EdgeStep2[] | null { return todo('routeBetween2'); }
export function lineSteps(_pieces: Placed2[], _cells: number[], _net: Net): Step2[] { return todo('lineSteps'); }
export function diameterRoute(_layout: Layout2, _pieces: Placed2[], _net: Comp): EdgeStep2[] { return todo('diameterRoute'); }
export function waveOrder(_layout: Layout2, _pieces: Placed2[], _net: Comp): { cell: number; d: number }[] { return todo('waveOrder'); }

// ---- path.ts ---------------------------------------------------------------------------------------------------
export interface VehiclePath {
  path: TrainPath;                                  // v1 type from engine/path.ts; one continuous path
  switches: { at: number; cell: number; from: Net; to: Net }[];   // distances where the vehicle changes (always at a station stop)
  startNet: Net;
  cellAt: { at: number; cell: number }[];           // distance at which each cell of the route is entered
}
export function buildPath2(_layout: Layout2, _pieces: Placed2[], _steps: EdgeStep2[]): VehiclePath { return todo('buildPath2'); }

// ---- links.ts --------------------------------------------------------------------------------------------------
export interface Link { slots: [number, number]; via: 'rail' | 'road' | 'mixed' }   // [newly joined exit, nearest exit of the network it joined]
export interface BoardEvents { links: Link[]; castleFull: boolean }
export function diffLinks(_layout: Layout2, _before: Placed2[], _after: Placed2[]): BoardEvents { return todo('diffLinks'); }

// ---- serialize.ts ----------------------------------------------------------------------------------------------
export function encodeGame2(_g: Game2State): string { return todo('encodeGame2'); }
/** Strict; null on anything malformed or inconsistent. */
export function decodeGame2(_text: string): Game2State | null { return todo('decodeGame2'); }

// ---- testkit.ts ------------------------------------------------------------------------------------------------
/** Legal uniformly random play for the current phase. */
export function randomRound2(_g: Game2State, _seat: Seat): Intent2[] { return todo('randomRound2'); }
