// The contract between the engine, the partner bot, the hub and the UI (docs/PLAN.md 2, 6, 7, 8).
// Every workstream builds against it. Change it only together with PLAN.md.

export type Seat = 0 | 1;
export const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

/** The three halls, left to right on the screen and in this order in the danger phase. */
export type Hall = 'nature' | 'antiq' | 'home';
export const HALLS: readonly Hall[] = ['nature', 'antiq', 'home'];
/** Where an exhibit can be reached: its hall, or `roam` for the mammoth of night 6, who walks. */
export type Spot = Hall | 'roam';
export const SPOTS: readonly Spot[] = ['nature', 'antiq', 'home', 'roam'];

export type Keeper = 'stefa' | 'hnat' | 'maryana' | 'tymko';
export const KEEPERS: readonly Keeper[] = ['stefa', 'hnat', 'maryana', 'tymko'];

export type NightNo = 1 | 2 | 3 | 4 | 5 | 6;
export const NIGHTS: readonly NightNo[] = [1, 2, 3, 4, 5, 6];
export type Level = 'easy' | 'normal' | 'hard';          // Екскурсія, Чергування, Ревізія
export const LEVELS: readonly Level[] = ['easy', 'normal', 'hard'];

export type CardId = string;                             // a kind of card, src/content/cards.ts
export type ExhibitId = string;                          // src/content/exhibits.ts
export type EventId = string;                            // src/content/events.ts

/** One paper card. `u` is unique within a night, `c` is its kind. */
export interface Card { u: number; c: CardId }

// ---------- content as data (src/content) ----------

/** What a card does. «me» is always the caretaker whose turn it is, also when the partner tossed the card. */
export type Effect =
  | { k: 'str'; n: number }                              // strength for exhibits, this turn
  | { k: 'coin'; n: number }                             // coins for the storeroom, this turn
  | { k: 'strPer' }                                      // +1 strength for every exhibit that is awake
  | { k: 'tidy'; n: number; where: 'pick' | 'worst' }    // disorder removed: in a hall of your choice / in the messiest hall
  | { k: 'draw'; n: number }
  | { k: 'pep'; n: number; who: 'me' | 'both' }          // night 4+
  | { k: 'gift'; what: 'str' | 'coin' | 'draw'; n: number };   // the partner starts their next turn with it (night 2+)

export interface CardDef {
  id: CardId;
  cost: number;                                          // 0 = not in the storeroom (starting cards)
  from: NightNo;                                         // the first night it may appear in
  copies: number;                                        // in the storeroom
  effects: readonly Effect[];
  or?: readonly Effect[];                                // «або»: play either `effects` or `or`
  aide?: true;                                           // stays on the table and works at the start of every turn (night 5+)
  own?: Keeper;                                          // the starting card of that caretaker
}

/** What an exhibit or a night event does in the danger phase. */
export type Act =
  | { k: 'mess'; n: number; where: Hall | 'here' | 'all' | 'tidiest' | 'awake' }   // awake = every hall whose exhibit is awake
  | { k: 'coin'; n: number }                             // this turn's coins (negative: fewer)
  | { k: 'str'; n: number }                              // this turn's strength (negative: less)
  | { k: 'drop'; n: number }                             // random cards of the hand go to the discard pile
  | { k: 'rest'; n: number; where: 'here' | 'all' }      // strength already put on exhibits is shaken off
  | { k: 'pep'; n: number; who: 'me' | 'both' };         // night 4+

export interface ExhibitDef {
  id: ExhibitId;
  hall: Hall | null;                                     // null = the walking one
  need: number;                                          // strength to bring it back, before night and level
  from: NightNo;
  acts: readonly Act[];
}
/** `calm` events are only in the first deck of the night, `late` ones only in the decks after it. */
export interface EventDef { id: EventId; from: NightNo; copies: number; calm?: true; late?: true; acts: readonly Act[] }

/** Everything a night changes. */
export interface NightDef {
  id: NightNo;
  exhibits: Record<Hall, number>;                        // how many exhibits of each hall wake up in this night
  awake: readonly Hall[];                                // halls where one is awake from the start
  roam: ExhibitId | null;                                // the walking exhibit
  need: number;                                          // added to the strength of every exhibit
  mess: number;                                          // disorder in every hall at the start
  calm: number;                                          // extra quiet events in the first deck
  loud: number;                                          // extra «Протікає дах» in every deck after it
}
export interface LevelDef { id: Level; need: number; mess: number; limit: number; calm: number; loud: number }

/** A night and a level, worked out: what the engine asks for (src/content/nights.ts `rulesOf`). */
export interface NightRules {
  night: NightNo; level: Level;
  limit: number;                                         // that much disorder in one hall and the night is lost
  mess: number;                                          // disorder at the start
  need: number;                                          // added to every exhibit
  calm: number; loud: number;                            // extra events (NightDef)
  toss: boolean; knack: boolean; pep: boolean; aides: boolean; roam: ExhibitId | null;   // the ideas of nights 2..6
}

// ---------- campaign (saved on the hub; on a phone for local games) ----------

export interface Campaign { v: 1; stars: Record<Level, number>[] }   // [night - 1][level] = best stars, 0 = not won yet

// ---------- authoritative state (hub memory and .rooms/<CODE>.json) ----------

export type Phase = 'setup' | 'intro' | 'play' | 'won' | 'lost';

export interface Awake {
  id: ExhibitId;
  need: number;                                          // strength it takes
  put: number;                                           // strength on it
  now: number;                                           // of which put in this turn (can still be taken back)
  fresh: boolean;                                        // woke up in the last danger phase and has not misbehaved yet
}
export interface HallState { mess: number; awake: Awake | null; queue: ExhibitId[]; back: ExhibitId[] }   // queue: who still sleeps, the next one LAST; never sent
export interface Roam extends Awake { hall: Hall }

export interface Player {
  who: Keeper;
  deck: Card[];                                          // drawn from the END. The order is never sent to a phone.
  hand: Card[];
  played: Card[];                                        // this turn's cards, they go to the discard pile at its end
  discard: Card[];
  aides: Card[];
  pep: number;
  gift: { coin: number; str: number; draw: number };     // what the partner's cards promised for the next turn
}

export interface SeatStats { back: number; tidied: number; bought: number; tossed: number; dozed: number }

/** Where a change came from. The UI turns it into «Кабан бешкетує: …». */
export type By =
  | { k: 'event'; id: EventId } | { k: 'exhibit'; id: ExhibitId } | { k: 'card'; c: CardId } | { k: 'knack'; who: Keeper }
  | { k: 'back'; id: ExhibitId } | { k: 'doze'; seat: Seat } | { k: 'dawn' };

/** One line of the log. `seq` grows by one per entry. Everything in the log is public. `now` = the value after the entry. */
export type LogEntry = { seq: number; seat: Seat; turn: number } & (       // seat = whose turn it is; turn = 0 before the first
  | { k: 'night'; night: NightNo; level: Level }
  | { k: 'turn'; coins: number; str: number }                              // a turn begins; the pool holds what the partner promised
  | { k: 'late' }                                                          // the night events ran out: from now on the quiet ones are out and the loud ones in
  | { k: 'dawn' }                                                          // it is getting light: 1 disorder more in every hall follows (every turn from now on)
  | { k: 'event'; id: EventId }
  | { k: 'act'; at: Spot; id: ExhibitId }                                  // an exhibit misbehaves; its consequences follow
  | { k: 'walk'; id: ExhibitId; hall: Hall }                               // the mammoth walks into that hall
  | { k: 'mess'; hall: Hall; n: number; now: number; by: By }              // n > 0 disorder, n < 0 tidied
  | { k: 'pool'; coins: number; str: number; by: By }                      // changes, not totals
  | { k: 'pep'; who: Seat; n: number; now: number; by: By }
  | { k: 'doze'; who: Seat; now: number }                                  // pep ran out: +1 disorder everywhere follows, pep is full again
  | { k: 'drop'; who: Seat; card: Card; by: By }                           // from the hand to the discard pile
  | { k: 'rest'; at: Spot; id: ExhibitId; n: number; now: number; by: By } // strength shaken off
  | { k: 'wake'; at: Hall; id: ExhibitId; need: number }
  | { k: 'aide'; card: Card }                                              // a helper on the table works; its effects follow
  | { k: 'knack'; who: Keeper }                                            // an ability works; its effect follows
  | { k: 'play'; card: Card; pick: 0 | 1 }
  | { k: 'toss'; card: Card; pick: 0 | 1 }                                 // from the hand of the seat that is NOT on turn
  | { k: 'draw'; who: Seat; cards: Card[]; shuffled: boolean }             // shuffled = the discard pile became the deck on the way
  | { k: 'gift'; to: Seat; what: 'str' | 'coin' | 'draw'; n: number }
  | { k: 'buy'; slot: number; card: Card; cost: number; next: Card | null }
  | { k: 'calm'; at: Spot; id: ExhibitId; n: number; now: number }         // strength put on an exhibit (n < 0: taken back)
  | { k: 'back'; at: Spot; id: ExhibitId; hall: Hall }                     // it is behind the glass again
  | { k: 'end' }                                                           // played cards and the rest of the hand to the discard pile
  | { k: 'lost'; hall: Hall }
  | { k: 'won'; stars: number }
);

export interface Setup {
  night: NightNo; level: Level;
  who: [Keeper, Keeper];
  ready: [boolean, boolean];                             // setup: «На зміну!»; intro: «Заступаємо»
}

export interface NightResult {
  game: number;
  won: boolean;
  night: NightNo; level: Level; who: [Keeper, Keeper];
  stars: number;                                         // 0 when lost
  best: number;                                          // best stars of this night and level before
  unlocked: NightNo | null;                              // a night that opened just now
  mess: Record<Hall, number>; limit: number;
  lostHall: Hall | null;
  back: ExhibitId[];                                     // in the order they went back
  left: number;                                          // exhibits still out or asleep when lost
  turns: number; minutes: number;
  stats: [SeatStats, SeatStats];
  tail: LogEntry[];                                      // the last danger phase when lost in one, else the last turn
}

export interface GameState {
  v: 1;
  seed: number;
  rs: number;                                            // generator state (src/shared/rng.ts `step`)
  game: number;                                          // nights started in this room
  phase: Phase;
  campaign: Campaign;
  setup: Setup;
  opener: Seat;                                          // who has the first turn of this night
  turn: Seat; turnNo: number;                            // the running turn, 1..; 0 before the first
  halls: Record<Hall, HallState>;
  roam: Roam | null;
  players: [Player, Player];
  pool: { coins: number; str: number };                  // may be below zero after a mean event
  tossed: boolean;                                       // the partner has tossed a card in this turn
  knack: boolean;                                        // the once-a-turn ability of the caretaker on turn is still there
  store: { deck: Card[]; open: (Card | null)[] };        // deck: taken from the END, never sent
  events: { deck: EventId[]; gone: EventId[]; now: EventId | null; late: boolean };   // deck: taken from the END, never sent in order
  order: ExhibitId[];                                    // exhibits in the order they went back
  stats: [SeatStats, SeatStats];
  log: LogEntry[]; seq: number;
  startedAt: number; finishedAt: number | null;
  last: NightResult | null;                              // the last finished night; stays until the next one begins
}

export type Intent =
  // setup
  | { t: 'night'; night: NightNo }
  | { t: 'level'; level: Level }
  | { t: 'keeper'; who: Keeper }
  | { t: 'ready'; on: boolean }                          // setup: «На зміну!». Both ready -> intro
  // intro
  | { t: 'start' }                                       // «Заступаємо»: this phone has closed the intro. Both -> the first danger phase
  // play, the seat on turn
  | { t: 'play'; card: number; pick: 0 | 1; hall: Hall | null }    // pick: 1 = the part after «або»; hall: for `tidy` of your choice
  | { t: 'playAll' }                                     // every card of the hand that needs no choice, left to right
  | { t: 'calm'; at: Spot }                              // as much of the strength as the exhibit still needs
  | { t: 'take'; at: Spot }                              // take back what was put on it in this turn
  | { t: 'buy'; slot: number }
  | { t: 'end' }
  // play, the seat that is NOT on turn (night 2+)
  | { t: 'toss'; card: number; pick: 0 | 1; hall: Hall | null }
  // any time in intro and play / after the night
  | { t: 'stop' }                                        // break the night off: back to setup, nothing is saved
  | { t: 'again' };                                      // won, lost: to the setup of the next night

export type IntentError =
  | 'bad_phase' | 'not_your_turn' | 'your_turn'          // your_turn: a toss is for the partner's turn
  | 'locked'                                             // that night is not open yet
  | 'taken'                                              // the partner is that caretaker
  | 'no_card' | 'need_hall' | 'no_or'                    // not in the hand / choose a hall / the card has no second half
  | 'no_plain'                                           // nothing to play without a choice
  | 'no_exhibit' | 'no_strength' | 'nothing_to_take'
  | 'no_slot' | 'no_coins'
  | 'no_toss' | 'tossed'                                 // tossing is not open in this night / already done this turn
  | 'unknown';

export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

// ---------- what a phone receives (src/engine/view.ts) ----------

export interface HallView { mess: number; awake: Awake | null; asleep: number; back: ExhibitId[] }
/** Hands are open: partners have no secrets. Only the order of a deck is hidden, from both. */
export interface PlayerView {
  who: Keeper; hand: Card[]; played: Card[]; discard: Card[]; aides: Card[]; pep: number;
  deck: CardId[];                                        // what is in it, sorted by kind
  gift: { coin: number; str: number; draw: number };
}
export interface GameView {
  v: 1;
  you: Seat;
  yourTurn: boolean;
  game: number; phase: Phase; campaign: Campaign; setup: Setup;
  opener: Seat; turn: Seat; turnNo: number;
  limit: number;
  halls: Record<Hall, HallView>;
  roam: Roam | null;
  players: [PlayerView, PlayerView];
  pool: { coins: number; str: number };
  tossed: boolean; knack: boolean;
  store: { open: (Card | null)[]; left: number };
  events: { left: EventId[]; now: EventId | null; late: boolean };   // left: which events can still come before the reshuffle, sorted
  order: ExhibitId[];
  stats: [SeatStats, SeatStats];
  log: LogEntry[]; seq: number;
  last: NightResult | null;
}

/** What an intent would do, for the hint line (src/engine/preview.ts): the very log entries the engine would write, with
 *  the cards that nobody can know left out. */
export interface Preview {
  entries: LogEntry[];                                   // `draw` entries carry no cards, `buy` no next card
  draws: number;                                         // cards that would be drawn
  pool: { coins: number; str: number };                  // after it
  back: ExhibitId | null;                                // an exhibit that would go behind the glass
  wins: boolean;                                         // … and with it the night
}

/** The next danger phase, over every event that can still come (src/engine/preview.ts `forecast`). */
export interface Forecast {
  halls: Record<Hall, { min: number; max: number }>;     // change of the disorder
  risk: number;                                          // share of the possible events that would lose the night, 0..1
  hall: Hall | null;                                     // the hall that would be lost first
}
