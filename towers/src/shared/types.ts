// The contract between the engine, the bots, the hub and the UI (docs/PLAN.md 6-7).
// Written with the plan; every workstream builds against it. Change it only together with PLAN.md.

export type Seat = 0 | 1;
/** A cell of the 5x5 mountain: x + 5 * y. x grows to the right (columns А..Д), y grows away from seat 0 (rows 1..5). */
export type Cell = number;
/** Which of a player's two witches. */
export type WitchIx = 0 | 1;

// ---------- content (src/content/powers.ts) ----------

export type PowerId = 'mitla' | 'kit' | 'zhaba' | 'tsap' | 'pavuk' | 'voron' | 'chort' | 'krit' | 'kvochka' | 'kocherha';

export interface PowerDef {
  id: PowerId;
  name: string;                 // «Мітла»
  short: string;                // one line for the chip and the pick card
  rule: string;                 // the exact rule, shown in the charm sheet
  hint: string;                 // how to play it, one sentence
  /** The strong bot's pick order: the charm's mean win rate against the other nine, in percent (docs/BALANCE.md 4). Not shown to players. */
  rating: number;
}

export interface Rules {
  size: number;                 // 5
  witches: number;              // 2 per player
  maxLevel: number;             // 3 floors, then a pumpkin
  pickOffer: number;            // charms laid out in the pick phase
  /** Seat order of the four setup placements, as indexes into [first, second]. */
  setupOrder: readonly (0 | 1)[];
}

// ---------- steps and turns ----------

export type StepKind = 'move' | 'build' | 'butt' | 'raze' | 'web';
/**
 * One step of a turn.
 * move:  witch `w` goes to cell `c` (a normal step, or the Broom's jump);
 * build: witch `w` adds a floor (or the pumpkin) on cell `c`;
 * butt:  witch `w` (Goat) butts the enemy witch standing on cell `c` one cell straight away;
 * raze:  witch `w` (Mole) takes the top floor off cell `c` instead of building;
 * web:   witch `w` (Spider) covers the cell `c` she has just built on with a web.
 */
export interface Step { k: StepKind; w: WitchIx; c: Cell }

/** A step as it happened, with everything the log and the animation need. */
export type StepDone =
  | { k: 'place'; w: WitchIx; to: Cell }
  | { k: 'move'; w: WitchIx; from: Cell; to: Cell; fromLevel: number; toLevel: number; jump: boolean }
  | { k: 'build'; w: WitchIx; at: Cell; level: number; self: boolean; far: boolean }    // level after the build: 1..3, 4 = pumpkin
  | { k: 'raze'; w: WitchIx; at: Cell; level: number }                                  // level after: 0..2
  | { k: 'web'; w: WitchIx; at: Cell }
  | { k: 'butt'; w: WitchIx; victim: WitchIx; from: Cell; to: Cell; fromLevel: number; toLevel: number };

/** One line of the turn log. `n` counts from 1 through setup and play. */
export interface TurnRecord { n: number; seat: Seat; steps: StepDone[]; win: boolean; charm: boolean }

// ---------- authoritative game state (hub memory and .rooms/<CODE>.json) ----------

export type Phase = 'pick' | 'setup' | 'play' | 'done';
export type EndReason = 'climb' | 'stuck' | 'resign';

export interface GameOptions { powers: boolean }

export interface GameState {
  v: 1;
  seed: number;                 // decides who starts (first game) and which charms are offered
  game: number;                 // 0 for the first game in the room, +1 on every rematch
  opts: GameOptions;
  phase: Phase;
  board: number[];              // 25 cells: 0..3 floors, 4 = a three-floor tower closed with a pumpkin
  witches: [[Cell, Cell], [Cell, Cell]];   // -1 = not placed yet
  powers: [PowerId | null, PowerId | null];
  offer: PowerId[];             // pick phase: charms still on the table
  first: Seat;                  // who places first and makes the first move
  turn: Seat;                   // who must act now (meaningless in 'done')
  charges: [number, number];    // how many times each seat may still use its charm 
  web: [Cell, Cell];            // per seat: the cell it covered with a web in its last turn (-1 = none); the other seat may not enter it
  turnNo: number;               // turns played in the play phase
  log: TurnRecord[];            // every setup placement and every turn of this game
  seq: number;                  // counts accepted intents
  winner: Seat | null;
  endReason: EndReason | null;
  again: [boolean, boolean];    // done: «Ще раз»
  nextPowers: boolean;          // done: the charm switch for the next game (starts as opts.powers)
  startedAt: number;            // epoch ms
  finishedAt: number | null;
}

export type Intent =
  | { t: 'pick'; power: PowerId }           // pick, my turn
  | { t: 'place'; c: Cell }                 // setup, my turn
  | { t: 'turn'; steps: Step[] }            // play, my turn: the whole turn at once, after the player confirmed it
  | { t: 'resign' }                         // play, any time
  | { t: 'again'; on: boolean }             // done
  | { t: 'mode'; powers: boolean };         // done: switch charms on or off for the next game; clears both votes

export type IntentError =
  | 'bad_phase'        // the intent does not belong to this phase
  | 'not_your_turn'
  | 'not_on_offer'     // pick: this charm is not on the table
  | 'bad_cell'         // place: outside the mountain or occupied
  | 'illegal_turn'     // turn: the steps are not one of the legal complete turns
  | 'unknown';

export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

// ---------- what a phone receives (src/engine/view.ts) ----------

export interface Result {
  winner: Seat;
  reason: EndReason;
  turns: number;                // turns played by both players together
  floors: number;               // floors built (pumpkins not counted)
  pumpkins: number;
  minutes: number;
}

/** Nothing is hidden in this game: the view is the state from one seat's side plus a few derived fields. */
export interface GameView {
  v: 1;
  game: number;
  opts: GameOptions;
  phase: Phase;
  you: Seat;
  turn: Seat;
  yourTurn: boolean;            // phase is pick, setup or play and turn === you
  first: Seat;
  board: number[];
  witches: [[Cell, Cell], [Cell, Cell]];
  powers: [PowerId | null, PowerId | null];
  offer: PowerId[];
  charges: [number, number];
  web: [Cell, Cell];
  turnNo: number;
  log: TurnRecord[];
  last: TurnRecord | null;      // the newest log entry; the UI animates from it when `seq` changes
  seq: number;
  again: [boolean, boolean];
  nextPowers: boolean;
  result: Result | null;        // null until 'done'
}

// ---------- bots (src/ai) ----------

export type BotLevel = 'greedy' | 'strong';
