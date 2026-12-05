// The contract of «Кубик масла» (docs/PLAN.md). Shared by the engine, the hub, the bots and the UI.
// Nothing on the table is hidden. The only secret is the future: dice come from `GameState.seed`,
// so a view is the state without the seed.

export type Seat = 0 | 1;

// ---------- content ----------

/** The four card families. What decides when a card works is whose throw it is. */
export type Kind =
  | 'supplier'   // «Постачальник»: pays its owner from the bank on anyone's throw
  | 'station'    // «Цех»: pays its owner from the bank on the owner's throw only
  | 'lure'       // «Принада»: on the opponent's throw the thrower pays the owner
  | 'special';   // «Родзинка»: one per player, a big effect on the owner's throw
export const KINDS: readonly Kind[] = ['supplier', 'station', 'lure', 'special'];

export type CardId = string;        // 'herbs', 'bakery', … (src/content/cards.ts)
export type LandmarkId = 'stove' | 'terrace' | 'recipe' | 'table' | 'star';

export type Effect =
  | { k: 'bank'; n: number }                       // n coins from the bank
  | { k: 'bankPer'; n: number; per: Kind }         // n coins from the bank for each of the owner's cards of that kind
  | { k: 'bankPerMark'; n: number }                // n coins from the bank for each upgrade the owner has built
  | { k: 'take'; n: number }                       // lure: the thrower pays the owner n coins
  | { k: 'fine'; n: number; perLure: number };     // special: the opponent pays the owner n + perLure for each lure the opponent has

export interface CardDef {
  id: CardId;
  kind: Kind;
  nums: number[];        // the sums of the dice it works on (consecutive)
  cost: number;
  effect: Effect;
  copies: number;        // how many lie in the supply at the start (starting cards are extra)
  art: string;           // key of the procedural picture (src/ui/art)
}

/** A restaurant upgrade («покращення»). Passives are implemented by id in the engine. */
export interface LandmarkDef {
  id: LandmarkId;
  cost: number;
  follow: number;        // the price when the opponent has already built this upgrade («протоптана стежка»)
  art: string;
}

export interface Rules {
  startCoins: [number, number];     // [the seat that moves first, the other seat]
  startCards: CardId[];             // every player starts with these (not taken from the supply)
  tip: number;                      // «чайові»: coins from the bank when your own throw paid you nothing
  terraceBonus: number;             // «Літня тераса»: coins from the bank on each of your own throws
  lastChance: boolean;              // the seat that moved second gets one last turn after the first seat's star (PLAN 2.7)
  logMax: number;                   // how many actions the state keeps for the log
}

export interface Content { id: string; rules: Rules; cards: CardDef[]; landmarks: LandmarkDef[] }

// ---------- state ----------

export type Phase = 'play' | 'done';
/** Where the turn stands: before the throw; a throw is on the table and may be thrown again; buying. */
export type Step = 'roll' | 'decide' | 'buy';

/** One coin movement of a throw, in the order the engine applied it. The UI replays them as coin flights. */
export interface PayEvent {
  k: 'take' | 'bank' | 'fine' | 'tip' | 'terrace';
  to: Seat;
  from: Seat | null;                // null = the bank
  card: CardId | null;              // null for 'tip' and 'terrace'
  count: number;                    // copies of the card that worked (1 for tip and terrace)
  amount: number;                   // coins that actually moved
  short: number;                    // coins that were due but the payer did not have (take, fine)
}

export type Action =
  | { seq: number; seat: Seat; act: 'roll'; dice: number[]; again: boolean; waits: boolean; events: PayEvent[]; coins: [number, number] }
  | { seq: number; seat: Seat; act: 'keep'; dice: number[]; events: PayEvent[]; coins: [number, number] }
  | { seq: number; seat: Seat; act: 'buy'; card: CardId; cost: number; extraTurn: boolean }
  | { seq: number; seat: Seat; act: 'build'; mark: LandmarkId; cost: number; extraTurn: boolean }
  | { seq: number; seat: Seat; act: 'pass'; extraTurn: boolean };
// roll: `again` = this throw replaced an earlier one (Бабусин рецепт); `waits` = the thrower may still throw again,
// nothing was paid yet and `events` is empty; `coins` = both purses after the action.
// extraTurn = the same seat throws again (a double with Столик шефа).

export interface SeatStats {
  turns: number;         // turns begun, extra ones included
  fromBank: number;      // coins from cards, tips and the terrace
  fromThem: number;      // coins taken from the opponent
  tips: number;          // of fromBank: tips
  best: number;          // the most coins one throw brought (own or the opponent's)
  spent: number;
  extraTurns: number;
  rethrows: number;
}

export interface GameState {
  v: 1;
  setId: string;                               // Content.id the game was started with
  seed: number;                                // hidden from the phones: the dice come from it
  game: number;                                // 1 for the first game in a room, +1 on every rematch
  phase: Phase;
  first: Seat;                                 // who had the first turn
  turn: Seat;
  step: Step;
  turnNo: number;                              // turns begun so far, extra ones included (1 during the first turn)
  throws: number;                              // dice throws so far; the n-th throw is rng(mix(seed, n))
  dice: number[];                              // the throw on the table, [] in step 'roll'
  rethrown: boolean;                           // this turn's throw was already replaced
  extra: boolean;                              // this turn is an extra turn (no second extra turn in a row)
  lastChance: boolean;                         // the first seat has built the star; this is the other seat's one last turn
  coins: [number, number];
  cards: [Record<CardId, number>, Record<CardId, number>];   // copies owned; absent = 0
  marks: [LandmarkId[], LandmarkId[]];         // upgrades built, in build order
  supply: Record<CardId, number>;              // copies left to buy
  last: Action | null;
  log: Action[];                               // the latest `rules.logMax` actions, oldest first
  seq: number;                                 // counts accepted intents
  winner: Seat | null;                         // null while playing, and in 'done' when it is a draw
  again: [boolean, boolean];                   // done: «Ще раз»
  stats: [SeatStats, SeatStats];
  startedAt: number;                           // epoch ms
  finishedAt: number | null;
}

export type Intent =
  | { t: 'roll'; dice: 1 | 2 }                 // step 'roll'; or step 'decide': throw again (once per turn, Бабусин рецепт)
  | { t: 'keep' }                              // step 'decide': keep the throw, get paid
  | { t: 'buy'; card: CardId }                 // step 'buy': one card from the supply
  | { t: 'build'; mark: LandmarkId }           // step 'buy': one upgrade
  | { t: 'pass' }                              // step 'buy': buy nothing
  | { t: 'again'; on: boolean };               // done: both on -> a new game

export type IntentError =
  | 'bad_phase' | 'not_your_turn' | 'bad_step' | 'no_second_die' | 'no_card' | 'sold_out' | 'one_only'
  | 'no_coins' | 'built' | 'star_last' | 'unknown';
export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

export type BotLevel = 'greedy' | 'smart';     // «Кухарчук Стьопа», «Шеф Соломія»

// ---------- what a phone receives ----------

/** Everything in GameState except `seed`, plus who is looking. */
export interface GameView extends Omit<GameState, 'seed'> {
  you: Seat;
  yourTurn: boolean;
  result: Result | null;                       // only in 'done'
}

export interface Result {
  winner: Seat | null;                         // null = a draw: two stars and equal purses
  decidedBy: 'star' | 'coins' | 'draw';        // star: only one has it; coins: both have it, the fuller purse wins
  marks: [number, number];                     // upgrades built by each
  worth: [number, number];                     // coins + what was spent on cards and upgrades still owned
  stats: [SeatStats, SeatStats];
  turns: number;                               // turnNo at the end
  minutes: number;                             // wall clock, rounded up
}
