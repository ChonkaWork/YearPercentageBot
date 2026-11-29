// The contract between the engine, the bots, the hub and the UI (docs/PLAN.md 4-6).
// Written with the plan; every workstream builds against it. Change it only together with PLAN.md.

export type Seat = 0 | 1;
export type PieceId = string;
export type Rot = 0 | 1 | 2 | 3;                  // clockwise quarter turns
export type Cell = readonly [number, number];     // [x, y]; x grows to the right, y grows down

// ---------- content (src/content/pieces.ts) ----------

/** Fabric look of a patch (PLAN 9.4). Purely visual. */
export type Fabric = 'stripes' | 'dots' | 'checks' | 'stars' | 'moons' | 'webs' | 'herring' | 'plain';

export interface PieceDef {
  id: PieceId;
  name: string;                 // Ukrainian, nominative, shown on the card: «Кажан»
  acc: string;                  // accusative for the log line: «пришила Кажана»
  cells: readonly Cell[];       // base orientation, normalised so that min x = min y = 0
  cost: number;                 // skeins of moon thread
  time: number;                 // steps on the night track
  spiders: number;              // income symbols sewn on the patch (0..3)
  fabric: Fabric;
  hue: 0 | 1 | 2 | 3 | 4 | 5;   // index into the six fabric colours (tokens --fab-0..5)
}

export interface Rules {
  grid: number;                 // the quilt is grid x grid cells
  end: number;                  // last space of the track («треті півні»); players start on space 0
  bells: readonly number[];     // a bell pays when a token moves from a space < b to a space >= b
  bellBase: number;             // thread every bell pays on top of one per spider
  latky: readonly number[];     // spaces with a bonus 1x1 patch; the first token to reach or pass it takes it
  startThread: number;
  secondSeatThread: number;     // extra thread for the player who does not move first
  tieTo: 'first' | 'second';    // equal totals: the win goes to the player who moved first / second in this game
  window: number;               // how many patches after the moth are for sale
  holePenalty: number;          // points lost per empty cell at the end
  catSize: number;              // side of the fully covered square that wins the cat
  catBonus: number;
  startPiece: PieceId;          // the moth starts right after this patch
}

// ---------- authoritative game state (hub memory and .rooms/<CODE>.json) ----------

export type Phase = 'play' | 'done';

/** One patch sewn on a quilt. `x, y` is the top-left corner of the bounding box of the oriented patch. */
export interface Placed { piece: PieceId | 'latka'; rot: Rot; flip: boolean; x: number; y: number; seq: number }

export interface PlayerState {
  pos: number;                  // 0..end
  thread: number;
  spiders: number;              // total on the quilt
  rows: number[];               // `grid` bitmasks; bit x of rows[y] is set when cell (x, y) is covered
  placed: Placed[];             // in sewing order
  passes: number;
  latky: number;                // bonus patches taken
  arrivedSeq: number | null;    // seq of the action that brought the token to `end`
}

export type ActionKind = 'buy' | 'pass' | 'patch';

/** The last accepted action; the UI animates from it. */
export interface LastAction {
  seq: number; seat: Seat; kind: ActionKind;
  piece: PieceId | null;        // buy only
  from: number; to: number;     // track positions of the actor (equal for 'patch')
  paid: number;                 // buy: the cost
  earned: number;               // pass: thread for the steps
  bells: number;                // bells crossed by this move
  income: number;               // thread paid for those bells: bells * (bellBase + spiders)
  latky: number;                // bonus patches picked up by this move
  cat: boolean;                 // this action won the cat
}

export interface GameState {
  v: 1;
  seed: number;                 // decides the circle order and (first game) who starts
  game: number;                 // 0 for the first game in the room, +1 on every rematch
  phase: Phase;
  circle: PieceId[];            // patches left, clockwise, starting right after the moth; circle[0..window-1] are for sale
  players: [PlayerState, PlayerState];
  first: Seat;                  // who made the first move of this game
  turn: Seat;                   // who must act now (meaningless in 'done')
  pending: number;              // bonus patches `turn` must sew before anything else
  latky: number[];              // track spaces that still hold a bonus patch
  cat: Seat | null;
  last: LastAction | null;
  seq: number;                  // counts accepted intents
  again: [boolean, boolean];    // done: «Ще одну ковдру»
  startedAt: number;            // epoch ms
  finishedAt: number | null;
}

export type Intent =
  | { t: 'buy'; piece: PieceId; rot: Rot; flip: boolean; x: number; y: number }   // play, my turn, pending === 0
  | { t: 'pass' }                                                                   // play, my turn, pending === 0
  | { t: 'patch'; x: number; y: number }                                            // play, my turn, pending > 0
  | { t: 'again'; on: boolean };                                                    // done

export type IntentError =
  | 'bad_phase'        // the intent does not belong to this phase
  | 'not_your_turn'
  | 'patch_first'      // buy or pass while a bonus patch is waiting
  | 'no_patch'         // patch while nothing is waiting
  | 'not_for_sale'     // the piece is not one of the next `window` after the moth
  | 'no_thread'        // cannot afford
  | 'no_fit'           // out of the quilt or on top of another patch
  | 'unknown';

export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

// ---------- result ----------

export interface SeatScore {
  thread: number;
  holes: number;                // empty cells
  holePenalty: number;          // holes * rules.holePenalty (a positive number)
  cat: number;                  // rules.catBonus or 0
  total: number;                // thread + cat - holePenalty
  spiders: number; patches: number; passes: number;
}
export interface Result {
  scores: [SeatScore, SeatScore];
  winner: Seat;                 // there are no draws: equal totals go to rules.tieTo
  decidedBy: 'score' | 'tie';
  titles: [number, number];     // index into UK.quiltTitles for each seat (by total)
  minutes: number;
}

// ---------- what a phone receives (src/engine/view.ts) ----------

export interface PlayerView extends PlayerState {
  holes: number;                // empty cells right now
  score: number;                // what the result would be if the game ended now: thread + cat - holes * penalty
}

/** One of the patches for sale, judged for the player whose turn it is. */
export interface Offer {
  piece: PieceId;
  affordable: boolean;
  fits: boolean;                // some orientation fits somewhere on that player's quilt
}

export interface GameView {
  v: 1;
  game: number;
  phase: Phase;
  you: Seat;
  turn: Seat;
  yourTurn: boolean;            // phase === 'play' && turn === you
  pending: number;
  first: Seat;
  circle: PieceId[];            // the whole circle in order; nothing is hidden in this game
  offers: Offer[];              // circle[0..window-1] for `turn`
  passGain: number;             // thread (= steps) `turn` would get for passing now
  players: [PlayerView, PlayerView];
  latky: number[];
  cat: Seat | null;
  last: LastAction | null;
  again: [boolean, boolean];
  result: Result | null;        // null until 'done'
}

// ---------- bots (src/ai) ----------

export type BotLevel = 'greedy' | 'strong';
