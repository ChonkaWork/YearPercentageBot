// The contract of «Відьмині мочарі» (docs/PLAN.md). Shared by the engine, the hub, the bots and the UI.
// Everything in the game is public except the order of the deck, so a view differs from the state only by hiding it.

export type Seat = 0 | 1;
export type TileId = string;                       // 't01' … 't40'

/** The six terrains, from the most common to the rarest. */
export type Terrain = 'bog' | 'wood' | 'moor' | 'lake' | 'grave' | 'garden';
export const TERRAINS: readonly Terrain[] = ['bog', 'wood', 'moor', 'lake', 'grave', 'garden'];
export type Rarity = 'common' | 'uncommon' | 'rare';

/** One half of a tile. `w` = will-o'-the-wisps («вогники») on it. */
export interface TileCell { t: Terrain; w: 0 | 1 | 2 }
/** A two-cell tile. `value` is unique in the set, 1..40: it sorts the row and so sets the pick order. */
export interface TileDef { id: TileId; value: number; a: TileCell; b: TileCell; rarity: Rarity }
export interface TileSet { v: 1; id: string; tiles: TileDef[] }

/** Where half `b` lies relative to half `a`: 0 east (+x), 1 south (+y), 2 west (-x), 3 north (-y). */
export type Dir = 0 | 1 | 2 | 3;
/** A spot in a land. (x, y) is the cell of half `a`; the hut is at (0, 0); y grows downwards. */
export interface Placement { x: number; y: number; dir: Dir }
export interface PlacedTile extends Placement { tile: TileId; round: number }

export interface Rules {
  size: number;          // 6: a land must fit in a size x size square (the hut included)
  rounds: number;        // 8
  rowSize: number;       // 4: two picks per player per round
  bonusCosy: number;     // 5: all 8 cells around the hut are filled
  bonusFrugal: number;   // 5: no tile was drowned
  headStart: number;     // 1: points for the seat with the first pick of round 1 (it gets the leftover tile there)
}
export interface Options { bonuses: boolean }          // default true
export type BotKind = 'toad' | 'crone';                // greedy, lookahead
export type Phase = 'setup' | 'play' | 'done';

export interface RowSlot { tile: TileId; by: Seat | null }           // row slots are sorted by tile value, ascending
export interface LastMove { seq: number; seat: Seat; tile: TileId; slot: number; placed: Placement | null }   // placed null = drowned

export interface GameState {
  v: 1;
  setId: string;                                  // TileSet.id the game was dealt from
  seed: number;
  game: number;                                   // 1 for the first game in a room, +1 on every rematch
  phase: Phase;
  options: Options;
  ready: [boolean, boolean];                      // setup
  first: Seat;                                    // who has the first pick of round 1
  deck: TileId[];                                 // tiles not yet shown, in deal order (hidden from the phones)
  round: number;                                  // 1..rules.rounds; 0 in setup
  row: RowSlot[];                                 // the current row
  nextRow: TileId[];                              // the visible next row, sorted by value; empty in the last round
  order: Seat[];                                  // who picks 1st..4th in this round
  pick: number;                                   // index into `order` of the pick that is due; 0..rowSize-1
  lands: [PlacedTile[], PlacedTile[]];            // in placement order
  drowned: [TileId[], TileId[]];
  last: LastMove | null;
  seq: number;                                    // counts accepted intents
  again: [boolean, boolean];                      // done: «Ще раз»
  startedAt: number | null;                       // epoch ms, set when phase becomes 'play'
  finishedAt: number | null;
}

export type Intent =
  | { t: 'options'; bonuses: boolean }                                  // setup: clears both ready flags
  | { t: 'ready'; on: boolean }                                         // setup: both on -> the game starts
  | { t: 'place'; tile: TileId; x: number; y: number; dir: Dir }        // play, my pick: take a free tile of the row and put it down
  | { t: 'drown'; tile: TileId }                                        // play, my pick: take a free tile that has no legal spot in my land
  | { t: 'again'; on: boolean };                                        // done: both on -> a new game in 'setup'

export type IntentError = 'bad_phase' | 'not_your_turn' | 'no_tile' | 'illegal_spot' | 'can_place' | 'unknown';
export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

// ---------- scoring ----------

export interface RegionScore {
  terrain: Terrain;
  cells: [number, number][];                      // [x, y], hut-relative
  size: number; wisps: number; points: number;    // points = size * wisps
}
export type BonusId = 'cosy' | 'frugal';
export type RevealStep =
  | { k: 'region'; seat: Seat; region: number; points: number; running: [number, number] }     // region = index into Result.regions[seat]
  | { k: 'bonus'; seat: Seat; bonus: BonusId; points: number; running: [number, number] }
  | { k: 'head'; seat: Seat; points: number; running: [number, number] };                       // the head start, always the first step
export interface Result {
  regions: [RegionScore[], RegionScore[]];        // every region of each land, zero-point ones included
  regionPoints: [number, number];
  bonuses: [{ cosy: number; frugal: number }, { cosy: number; frugal: number }];
  headStart: [number, number];                    // RULES.headStart for the seat `first`, 0 for the other
  totals: [number, number];
  steps: RevealStep[];                            // the staged reveal, in order (PLAN 2.7)
  winner: Seat | null;                            // null = a draw
  decidedBy: 'score' | 'region' | 'wisps' | 'draw';
  minutes: number;                                // wall clock, startedAt to finishedAt, rounded up
}

// ---------- what a phone receives ----------

export interface GameView {
  v: 1;
  setId: string;
  game: number;
  phase: Phase;
  seat: Seat;                                     // the receiver
  rules: Rules;
  options: Options;
  ready: [boolean, boolean];
  first: Seat;
  round: number;
  row: RowSlot[];
  nextRow: TileId[];
  order: Seat[];
  pick: number;
  turn: Seat | null;                              // whose pick is due; null outside 'play'
  lands: [PlacedTile[], PlacedTile[]];
  drowned: [TileId[], TileId[]];
  scores: [number, number];                       // live: region points only, no bonuses
  deckLeft: number;                               // tiles not shown yet (count only)
  last: LastMove | null;
  again: [boolean, boolean];
  result: Result | null;                          // only in 'done'
}
