// The contract between the engine, the bots, the hub and the UI (docs/PLAN.md 5-7).
// Written with the plan; every workstream builds against it. Change it only together with PLAN.md.

export type Seat = 0 | 1;
export type CardId = string;                      // 'k-red', 'b-blue', ... = '<motif letter>-<colour>'
export type PatronId = string;

/** The five dyes, from the lightest to the darkest: the order a pysanka is dyed in. This is also the display order. */
export type Color = 'yellow' | 'red' | 'green' | 'blue' | 'black';
export const COLORS: readonly Color[] = ['yellow', 'red', 'green', 'blue', 'black'];
/** A token: a jar of dye or a lump of beeswax (the wild one, only from reserving). */
export type Token = Color | 'wax';
export const TOKENS: readonly Token[] = ['yellow', 'red', 'green', 'blue', 'black', 'wax'];

export type ColorCount = Record<Color, number>;
export type TokenCount = Record<Token, number>;
export type Tier = 1 | 2 | 3;

// ---------- content (src/content/cards.ts) ----------

/** The thirteen motif families. One family = one name, one tier, one cost pattern; it exists once in every colour. */
export type MotifId =
  | 'krapanka' | 'drabynka' | 'sosonka' | 'hrabelky' | 'kolosky' | 'khvyli'      // tier 1
  | 'klyntsi' | 'rizhky' | 'bezkonechnyk' | 'ruzha'                              // tier 2
  | 'sontse' | 'derevo' | 'berehynia';                                           // tier 3

export interface CardDef {
  id: CardId;
  tier: Tier;
  motif: MotifId;
  color: Color;                 // the dye this pysanka is bathed in last = the permanent discount it gives
  points: number;               // renown («слава»), 0..5
  cost: ColorCount;             // dyes to pay, before discounts; 0 for the colours it does not need
}

export interface PatronDef {
  id: PatronId;
  points: number;
  need: ColorCount;             // pysanky (discounts) of each colour a master must own; 0 = does not care
}

export interface Rules {
  bankPerColor: number;         // jars of each dye in the game
  wax: number;                  // wax tokens in the game
  rowSize: number;              // face-up cards per tier
  handLimit: number;            // tokens a player may hold at the end of a turn
  reserveLimit: number;         // cards a player may hold in reserve
  takeDifferent: number;        // «three different»
  pairMin: number;              // a pair of one colour may be taken only if at least this many are in the bank
  patronsOut: number;           // patrons drawn for a game
  target: number;               // renown that starts the last round
  tie: 'second' | 'cards';      // equal renown: the second mover wins (shipped) / fewer pysanky wins, then a draw (sim only)
  logKeep: number;              // log entries kept in the state
}

// ---------- authoritative game state (hub memory and .rooms/<CODE>.json) ----------

export type Phase = 'play' | 'done';

export interface Reserved { card: CardId; blind: boolean }     // blind = drawn from a deck: hidden from the opponent until bought

export interface PlayerState {
  tokens: TokenCount;
  cards: CardId[];              // bought, in order
  reserved: Reserved[];         // at most rules.reserveLimit
  patrons: PatronId[];          // in order of arrival
  turns: number;                // turns finished
}

/** One line of the turn log. `seq` grows by one per entry. The card of a blind reserve is null in the opponent's view. */
export type LogEntry = { seq: number; seat: Seat; turn: number } & (
  | { k: 'take'; tokens: Color[] }
  | { k: 'reserve'; card: CardId | null; tier: Tier; from: 'row' | 'deck'; slot: number | null; wax: boolean; refill: CardId | null }
  | { k: 'buy'; card: CardId; from: 'row' | 'reserve'; slot: number | null; paid: TokenCount; refill: CardId | null }
  | { k: 'discard'; tokens: Token[] }
  | { k: 'patron'; patron: PatronId }
  | { k: 'pass' }
  | { k: 'last' }               // `seat` reached the target: the round is played to its end
);

export interface GameState {
  v: 1;
  seed: number;                 // decides the decks, the patrons and (first game) who starts
  game: number;                 // 0 for the first game in the room, +1 on every rematch
  phase: Phase;
  decks: [CardId[], CardId[], CardId[]];              // face-down, index 0 is the top; decks[tier - 1]
  rows: [(CardId | null)[], (CardId | null)[], (CardId | null)[]];   // rows[tier - 1][slot]; null = the deck ran out
  bank: TokenCount;
  patrons: PatronId[];          // still at the fair
  players: [PlayerState, PlayerState];
  first: Seat;                  // who made the first move of this game
  turn: Seat;                   // who must act now (meaningless in 'done')
  pending: number;              // tokens `turn` must still give back before the turn ends (0 = a normal turn)
  lastRound: boolean;           // somebody reached the target
  log: LogEntry[];              // the newest rules.logKeep entries, oldest first
  seq: number;                  // counts log entries ever written
  again: [boolean, boolean];    // done: «Ще одну партію»
  startedAt: number;            // epoch ms
  finishedAt: number | null;
}

export type Intent =
  | { t: 'take'; colors: Color[] }                         // 1-3 different colours, or exactly two equal ones
  | { t: 'reserve'; card: CardId }                         // a face-up card
  | { t: 'draw'; tier: Tier }                              // reserve the top card of a deck, unseen
  | { t: 'buy'; card: CardId }                             // from a row or from my reserve; the engine chooses the payment
  | { t: 'discard'; tokens: Token[] }                      // exactly `pending` tokens, while pending > 0
  | { t: 'pass' }                                          // only when nothing else is legal
  | { t: 'again'; on: boolean };                           // done

export type IntentError =
  | 'bad_phase'        // the intent does not belong to this phase
  | 'not_your_turn'
  | 'discard_first'    // anything but discard while pending > 0
  | 'no_discard'       // discard while pending === 0, or a wrong number of tokens, or tokens I do not have
  | 'bad_take'         // not 1-3 different colours and not a pair
  | 'bank_empty'       // a colour of the take is not in the bank
  | 'pair_low'         // a pair of a colour with fewer than rules.pairMin left
  | 'no_card'          // the card is not face up / not in my reserve / the deck is empty
  | 'reserve_full'
  | 'cannot_pay'
  | 'can_move'         // pass while another action is legal
  | 'unknown';

export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

// ---------- derived numbers (src/engine/cost.ts) ----------

/** What buying a card would cost a player right now. */
export interface Price {
  discount: ColorCount;         // the part of the cost covered by the player's pysanky
  pay: TokenCount;              // tokens that would leave the hand (dyes first, wax for the rest)
  missing: ColorCount;          // dyes still missing after wax; all 0 when affordable
  short: number;                // sum of `missing`
  affordable: boolean;
}

export interface SeatScore {
  points: number;               // cards + patrons
  cardPoints: number;
  patronPoints: number;
  cards: number;
  patrons: number;
  tokens: number;
  turns: number;
}

export interface Result {
  scores: [SeatScore, SeatScore];
  winner: Seat | null;          // never null with the shipped rule (rules.tie = 'second'); null = a draw under 'cards'
  decidedBy: 'points' | 'second' | 'cards' | 'draw';      // shipped: 'points' or 'second' (equal renown, the second mover wins)
  titles: [number, number];     // index into UK.masterTitles for each seat (by points)
  minutes: number;
}

// ---------- what a phone receives (src/engine/view.ts) ----------

/** A reserved card as the receiver sees it: the opponent's blind cards have `card: null`. */
export interface ReservedView { card: CardId | null; tier: Tier; blind: boolean }

export interface PlayerView {
  tokens: TokenCount;
  tokenCount: number;
  cards: CardId[];
  discounts: ColorCount;        // bought cards per colour
  reserved: ReservedView[];
  patrons: PatronId[];
  points: number;
  turns: number;
}

export interface GameView {
  v: 1;
  game: number;
  phase: Phase;
  you: Seat;
  turn: Seat;
  yourTurn: boolean;            // phase === 'play' && turn === you
  pending: number;              // tokens `turn` must give back now
  first: Seat;
  lastRound: boolean;
  target: number;
  rows: [(CardId | null)[], (CardId | null)[], (CardId | null)[]];
  deckLeft: [number, number, number];
  bank: TokenCount;
  patrons: PatronId[];
  players: [PlayerView, PlayerView];
  log: LogEntry[];              // blind reserves of the other seat carry `card: null`
  seq: number;
  again: [boolean, boolean];
  result: Result | null;        // null until 'done'
}

// ---------- bots (src/ai) ----------

export type BotLevel = 'greedy' | 'strong';
