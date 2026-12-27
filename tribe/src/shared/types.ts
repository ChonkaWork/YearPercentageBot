// The contract between the engine, the bots, the hub and the UI (docs/PLAN.md 2, 6, 7).
// Every workstream builds against it. Change it only together with PLAN.md.

export type Seat = 0 | 1;

/** The five crafts, in display order: boat people, weavers, cooks, storytellers, fire keepers. */
export type Role = 'r1' | 'r2' | 'r3' | 'r4' | 'r5';
export const ROLES: readonly Role[] = ['r1', 'r2', 'r3', 'r4', 'r5'];
export type RoleCount = Record<Role, number>;

/** A card of the deck: a person `p01`..`p60` or one of the four honey cakes `l1`..`l4`. */
export type CardId = string;
/** A job `t01`..`t20`. */
export type TaskId = string;

// ---------- rules and cards (src/content/cards.ts) ----------

export interface Rules {
  rowStart: number;             // cards on the path before the first turn (4)
  rowMax: number;               // places on the path (8); the oldest leave the game
  homeMax: number;              // seats at a fire (10); the longest-seated walk back to the path
  callBase: number;             // a call brings up to callBase + (people of that craft already at the fire) (2)
  flips: number;                // extra looks at the deck per turn (1)
  openTasks: number;            // jobs lying open (3)
  logKeep: number;              // log entries kept in the state
}

export interface Task {
  id: TaskId;
  crew: RoleCount;              // who has to sit at the fire
  size: number;                 // sum of the crew (3..6)
  points: number;               // 3, 5, 7 or 10
}

// ---------- authoritative game state (hub memory and .rooms/<CODE>.json) ----------

export type Phase = 'play' | 'done';

/** One player's side. The view sends it unchanged: nothing at a fire is secret. */
export interface Camp {
  home: CardId[];               // people at the fire, the longest-seated first, the newest last
  score: number;
  done: TaskId[];               // jobs done, in order
}

/** One line of the log. `seq` grows by one per entry. Everything in the log is public. */
export type LogEntry = { seq: number; seat: Seat; turn: number } & (    // seat = whose turn it is; turn = 0 for the start, then 1..
  | { k: 'start'; cards: CardId[] }                      // the first cards of the path; seat = who moves first
  | { k: 'arrive'; card: CardId; look: boolean }         // a card walks onto the path; look = the player asked for it («Хто ще йде?»)
  | { k: 'last' }                                        // the deck has just run out: this round is the last one
  | { k: 'call'; role: Role; cards: CardId[] }           // people of one craft come to the fire, oldest first
  | { k: 'lure'; role: Role; card: CardId; cake: CardId }   // the opponent's newest person of a craft comes over for a cake
  | { k: 'pass' }
  | { k: 'task'; task: TaskId; slot: number; points: number; score: number; crew: CardId[] }   // score = after it; the crew walks back to the path
  | { k: 'back'; cards: CardId[] }                       // the fire was full: the longest-seated walk back to the path
  | { k: 'leave'; cards: CardId[] }                      // the path was full: the oldest leave the game
  | { k: 'open'; task: TaskId; slot: number }            // a new job is laid open in that slot
);

export interface GameState {
  v: 1;
  seed: number;
  rs: number;                   // generator state (src/shared/rng.ts `step`)
  game: number;                 // 0 for the first game in the room, +1 on every rematch
  phase: Phase;
  turnNo: number;               // the running turn, 1.. (odd = the first mover's)
  deck: CardId[];               // face down; cards come from the END of the array. Never sent to a phone.
  pile: TaskId[];               // the jobs that are not open yet, taken from the END. Never sent to a phone.
  row: CardId[];                // the path, the oldest first, the newest last
  tasks: (TaskId | null)[];     // the open jobs, by slot; null = the pile has run out
  gone: CardId[];               // cards out of the game: pushed off the path, and cakes that were eaten
  camps: [Camp, Camp];
  opener: Seat;                 // who made the first move of the game
  turn: Seat;                   // who must move now (meaningless when done)
  flipsLeft: number;            // extra looks left in this turn
  lastRound: boolean;           // the deck is empty: the game ends when both have had equally many turns
  log: LogEntry[];              // the newest rules.logKeep entries, oldest first
  seq: number;                  // counts log entries ever written
  again: [boolean, boolean];    // done: «Ще одну партію»
  startedAt: number;            // epoch ms
  finishedAt: number | null;
}

/** What ends a turn. `task` = the job to do in the same move, or null. */
export type TurnIntent =
  | { t: 'call'; role: Role; task: TaskId | null }          // people of one craft come from the path to my fire
  | { t: 'lure'; role: Role; task: TaskId | null }          // the oldest cake of the path brings the opponent's newest person of that craft
  | { t: 'pass'; task: TaskId | null };                     // only when there is nobody to call and nobody to lure

export type Intent =
  | { t: 'flip' }                                           // one more card walks onto the path; cannot be taken back
  | TurnIntent
  | { t: 'again'; on: boolean };                            // done

export type IntentError =
  | 'bad_phase'        // the intent does not belong to this phase
  | 'not_your_turn'
  | 'no_flips'         // the extra look of this turn is spent
  | 'deck_empty'       // nobody else is coming
  | 'no_people'        // nobody of that craft on the path
  | 'no_cake'          // no honey cake on the path
  | 'no_target'        // nobody of that craft at the opponent's fire
  | 'must_act'         // a pass while there is somebody to call or to lure
  | 'no_task'          // that job is not open
  | 'no_crew'          // the fire does not hold the crew of that job
  | 'unknown';

export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

// ---------- what a turn would do (src/engine/rules.ts `previewTurn`) ----------

/** A job the opponent could finish in their next turn with what is on the table. */
export interface Threat {
  task: TaskId;
  points: number;
  via: 'call' | 'lure' | 'ready';   // ready = they hold the whole crew already, any move will do
  role: Role | null;                // the craft they would call or lure; null when ready
}

/** Exactly what a turn does. The UI shows it before the confirm, the engine carries it out. */
export interface TurnPreview {
  come: CardId[];               // who comes to my fire, in order (called people, or the one lured person)
  cake: CardId | null;          // the cake that is eaten
  possible: TaskId[];           // jobs this move makes doable, best first (whether or not one is chosen)
  task: TaskId | null;          // the chosen job
  slot: number | null;          // its slot
  points: number;               // its points (0 without a job)
  crew: CardId[];               // the crew, walking back to the end of the path in this order
  back: CardId[];               // the longest-seated who then walk back because the fire is over its limit
  leave: CardId[];              // the oldest of the path who leave the game because the path is over its limit
  row: CardId[];                // the path after the turn
  mine: CardId[];               // my fire after the turn
  theirs: CardId[];             // the opponent's fire after the turn
  threats: Threat[];            // what the opponent could finish next, best first; without the job that will be laid open now
                                // and without the card that will arrive, because nobody knows them yet
}

// ---------- the end ----------

export interface SeatScore {
  score: number;
  tasks: TaskId[];              // jobs done, in order
  people: number;               // people left at the fire
}

export interface Result {
  scores: [SeatScore, SeatScore];
  winner: Seat;                 // never a draw
  decidedBy: 'points' | 'people' | 'second';   // equal points: more people at the fire; still equal: the one who moved second
  turns: number;                // turns played by both together
  titles: [number, number];     // index into UK.titles for each seat (by score)
  minutes: number;
}

// ---------- what a phone receives (src/engine/view.ts) ----------

/** Who is still in the deck, by craft. Anybody could count it from the open cards; the order stays on the hub. */
export interface DeckCount { people: RoleCount; cakes: number }

export interface GameView {
  v: 1;
  game: number;
  phase: Phase;
  you: Seat;
  turn: Seat;
  yourTurn: boolean;            // phase === 'play' && turn === you
  opener: Seat;
  turnNo: number;
  deckLeft: number;             // cards still in the deck
  deckTotal: number;            // cards in it when the game began (for the sun bar)
  deck: DeckCount;
  pileLeft: number;             // jobs not open yet
  row: CardId[];
  tasks: (TaskId | null)[];
  gone: CardId[];
  camps: [Camp, Camp];
  flipsLeft: number;
  lastRound: boolean;
  log: LogEntry[];
  seq: number;
  again: [boolean, boolean];
  result: Result | null;        // null until 'done'
}

// ---------- bots (src/ai) ----------

export type BotLevel = 'greedy' | 'strong';
