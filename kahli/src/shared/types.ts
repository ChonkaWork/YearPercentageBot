// The contract between the engine, the bots, the hub and the UI (docs/PLAN.md 5-7).
// Written with the plan; every workstream builds against it. Change it only together with PLAN.md.

export type Seat = 0 | 1;

/** The five kinds of tile. A kind is a glaze colour AND a painted motif; the UI always shows both. Display order. */
export type Color = 'green' | 'ochre' | 'terra' | 'cobalt' | 'cream';
export const COLORS: readonly Color[] = ['green', 'ochre', 'terra', 'cobalt', 'cream'];
export type ColorCount = Record<Color, number>;

// ---------- rules (src/content/rules.ts) ----------

export interface Rules {
  perColor: number;             // tiles of each kind in the game (20)
  trays: number;                // trays on the table for two players (5)
  perTray: number;              // tiles dealt on a tray (4)
  shelves: number[];            // capacity of the five shelves, top to bottom (1, 2, 3, 4, 5)
  floor: number[];              // penalty of each shard slot, left to right (1, 1, 2, 2, 2, 3, 3), as positive numbers
  bonusRow: number;             // end of the game: per complete horizontal row of the stove (2)
  bonusCol: number;             // per complete vertical column (7)
  bonusColor: number;           // per kind with all five tiles on the stove (10)
  layout: Color[][];            // the painted stove: layout[row][col] = the kind that belongs there (a Latin square)
  logKeep: number;              // log entries kept in the state
}

// ---------- authoritative game state (hub memory and .rooms/<CODE>.json) ----------

/** draft = players take tiles in turn; wall = the stove is being tiled (only waits for input in the free variant); done. */
export type Phase = 'draft' | 'wall' | 'done';

/** A shelf: all its tiles are of one kind. `n` of `rules.shelves[i]` places are taken. */
export interface Shelf { color: Color | null; n: number }
/** What lies in a shard slot: a broken tile or the rooster (the first-move marker). */
export type FloorItem = Color | 'rooster';

/** One player's board. The view sends it unchanged: nothing on a board is secret. */
export interface Board {
  shelves: Shelf[];             // 5; shelves[i] holds up to rules.shelves[i]
  wall: (Color | null)[][];     // 5x5, wall[row][col]
  floor: FloorItem[];           // shards, left to right; at most rules.floor.length
  score: number;                // never below 0; includes the end bonuses once the game is done
  gained: number;               // sum of the points of every tile set into the stove
  lost: number;                 // sum of the points actually taken away for shards
}

export type Source = number | 'center';   // a tray index 0..trays-1, or the middle of the table
export type Target = number | 'floor';    // a shelf index 0..4, or straight to the shards

/** One line of the log. `seq` grows by one per entry. Everything in the log is public. */
export type LogEntry = { seq: number; seat: Seat; round: number } & (
  | { k: 'round'; refilled: boolean }                    // a round starts, `seat` moves first; refilled = the box was poured into the bag
  | { k: 'pick'; from: Source; color: Color; n: number; to: Target;
      placed: number;                                    // tiles that went onto the shelf
      broke: number;                                     // tiles that went to the shard slots
      spilled: number;                                   // tiles that found no shard slot and went to the box (no penalty)
      rooster: boolean;                                  // the rooster came along (first pick from the middle this round)
      pushed: Color[] }                                  // tiles pushed from the tray to the middle
  | { k: 'tile'; row: number; col: number; color: Color; h: number; v: number; points: number; score: number; auto: boolean }
      // a full shelf sets one tile: h / v = the length of the horizontal / vertical run it joins (1 = alone on that axis);
      // points = 1 if h === 1 && v === 1, otherwise (h > 1 ? h : 0) + (v > 1 ? v : 0); score = after it; auto = no choice was needed
  | { k: 'dump'; row: number; color: Color; n: number; broke: number; spilled: number }   // free variant: no column was legal, the shelf fell to the shards
  | { k: 'floor'; tiles: number; rooster: boolean; penalty: number; lost: number; score: number }   // lost = min(penalty, score before)
  | { k: 'stuck' }                                       // free variant: no row of either stove can be completed any more; the game ends now
  | { k: 'last' }                                        // `seat` completed a horizontal row: this is the last round
  | { k: 'bonus'; rows: number; cols: number; colors: number; points: number; score: number }
);

export interface GameState {
  v: 1;
  seed: number;
  rs: number;                   // generator state (src/shared/rng.ts `step`)
  game: number;                 // 0 for the first game in the room, +1 on every rematch
  free: boolean;                // the free-stove variant: no painted layout, the player chooses the column
  phase: Phase;
  round: number;                // 1..
  bag: Color[];                 // face-down supply; tiles are drawn from the END of the array. Never sent to a phone in order.
  box: ColorCount;              // used tiles; poured back into the bag when the bag runs out
  trays: Color[][];             // trays[i] = 0..perTray tiles, sorted in COLORS order
  center: ColorCount;           // the middle of the table
  rooster: 'center' | Seat;     // where the first-move marker is
  players: [Board, Board];
  opener: Seat;                 // who made the first move of the game
  first: Seat;                  // who moves first in this round
  turn: Seat;                   // draft: who must pick now (meaningless otherwise)
  lastRound: boolean;           // a horizontal row is complete: the game ends when this round is scored
  log: LogEntry[];              // the newest rules.logKeep entries, oldest first
  seq: number;                  // counts log entries ever written
  again: [boolean, boolean];    // done: «Ще одну партію»
  startedAt: number;            // epoch ms
  finishedAt: number | null;
}

export type Intent =
  | { t: 'pick'; from: Source; color: Color; to: Target }   // draft: all tiles of one kind from one place onto one shelf (or to the shards)
  | { t: 'place'; row: number; col: number }                // wall phase of the free variant: the column for my topmost full shelf
  | { t: 'again'; on: boolean };                            // done

export type IntentError =
  | 'bad_phase'        // the intent does not belong to this phase
  | 'not_your_turn'
  | 'no_source'        // no such tray
  | 'no_tiles'         // that place has no tile of that kind
  | 'bad_target'       // no such shelf
  | 'shelf_full'       // the shelf has no free place
  | 'shelf_color'      // the shelf already holds another kind
  | 'row_has'          // that row of the stove already has this kind
  | 'no_place'         // nothing of mine waits for a column, or it is another row
  | 'bad_col'          // the cell is taken or the column already has this kind
  | 'unknown';

export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

// ---------- derived numbers (src/engine/rules.ts) ----------

/** What a pick would do, before it is confirmed. The UI shows exactly this; the engine does exactly this. */
export interface PickPreview {
  n: number;                    // tiles taken
  placed: number;               // onto the shelf
  broke: number;                // into shard slots
  spilled: number;              // past the last shard slot, into the box, free of charge
  rooster: boolean;             // the rooster comes along
  roosterBroke: boolean;        // ...and takes a shard slot (false when all slots were already taken)
  completes: boolean;           // the shelf becomes full
  penaltyBefore: number;        // shard penalty of this board before the pick (a positive number)
  penaltyAfter: number;         // and after it
}

/** How a tile scores at wall[row][col] (the cell itself counts whether or not it is set yet). */
export interface TileScore { h: number; v: number; points: number }

export interface Bonus { rows: number; cols: number; colors: number; points: number }

export interface SeatScore {
  score: number;                // final
  gained: number;               // from tiles set into the stove
  lost: number;                 // taken away for shards
  bonus: Bonus;
  tiles: number;                // tiles on the stove
}

export interface Result {
  scores: [SeatScore, SeatScore];
  winner: Seat | null;          // null = a shared win
  decidedBy: 'points' | 'rows' | 'draw';   // equal points: more complete horizontal rows; still equal: both win
  rounds: number;
  titles: [number, number];     // index into UK.masterTitles for each seat (by score)
  minutes: number;
}

// ---------- what a phone receives (src/engine/view.ts) ----------

/** A full shelf that waits for its owner to choose a column (free variant only). */
export interface PlaceRequest { row: number; color: Color; cols: number[] }

export interface GameView {
  v: 1;
  game: number;
  free: boolean;
  phase: Phase;
  round: number;
  you: Seat;
  turn: Seat;
  yourTurn: boolean;            // phase === 'draft' && turn === you
  first: Seat;
  opener: Seat;
  lastRound: boolean;
  trays: Color[][];
  center: ColorCount;
  rooster: 'center' | Seat;
  bag: ColorCount;              // what is still in the bag, by kind (anyone could count it); the order stays on the hub
  bagLeft: number;
  box: ColorCount;
  players: [Board, Board];
  toPlace: [PlaceRequest | null, PlaceRequest | null];   // phase 'wall': what each seat must choose now
  log: LogEntry[];
  seq: number;
  again: [boolean, boolean];
  result: Result | null;        // null until 'done'
}

// ---------- bots (src/ai) ----------

export type BotLevel = 'greedy' | 'strong';
