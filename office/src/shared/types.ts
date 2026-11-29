// The contract of «Велика планірка» (docs/PLAN.md 5-7). Everything the engine, the hub and the UI share.

export type Seat = 0 | 1;
export type Floor = 1 | 2 | 3 | 4 | 5;
export type Dept = 'sales' | 'acc' | 'mgmt' | 'wh' | 'hr' | 'rec' | 'misc';
export type Keyword = 'taunt' | 'shield' | 'toxic' | 'overtime' | 'reborn' | 'cleave';
export type BranchId = 'scranton' | 'stamford' | 'utica' | 'nashua';

// ---------- content (src/content/cards.json) ----------

/** When an employee's ability fires. `aura` is passive (only `doubleFired`). */
export type Trigger = 'hire' | 'turnStart' | 'turnEnd' | 'cardBought' | 'friendSold' | 'battleStart' | 'fired' | 'friendFired' | 'hurt' | 'aura';

/** One effect. `n`, `a`, `h` are doubled on a golden employee unless the ability has a `gold` override. */
export interface Effect {
  fx:
    // recruit
    | 'coins' | 'draw' | 'freeRefresh' | 'discount' | 'coinsPerDept'
    | 'buffSelf' | 'buffLeft' | 'buffRight' | 'buffRandomOther' | 'buffAllOthers' | 'buffAll' | 'buffOthersDept' | 'buffDept' | 'buffOnePerDept'
    | 'buffTarget' | 'tempKwTarget'
    // battle
    | 'dmgRandomEnemy' | 'dmgAllEnemies' | 'dmgAll' | 'dmgStrongest' | 'weakenStrongest' | 'weakenAllEnemies' | 'silenceStrongest'
    | 'buffNeighbors' | 'cornerBuff' | 'buffRandomAlly' | 'tempBuffAll' | 'firstOvertime'
    | 'shieldRight' | 'shieldNeighbors' | 'shieldAllAllies' | 'summon'
    | 'doubleFired';
  n?: number;            // amount: coins, cards, damage, attack lost, extra «звільнення» runs
  a?: number;            // attack bonus
  h?: number;            // health bonus
  times?: number;        // repeats (dmgRandomEnemy), copies (summon)
  max?: number;          // cap (coinsPerDept)
  dept?: Dept;
  kw?: Keyword;
  token?: string;        // summon: token id
}
export interface Ability extends Effect { on: Trigger; gold?: Partial<Effect> }

export interface EmployeeDef {
  id: string; name: string; dept: Dept;
  floor: Floor;                      // tokens: 1 (only for hero damage)
  token?: true;                      // never in the pool, appears only in battle
  atk: number; hp: number; kw: Keyword[];
  ab?: Ability;
  text: string;                      // ability text, '' for none (keywords are rendered from `kw`)
  textGold: string;                  // the same for «Працівник місяця»
  flavor: string;
  icon: string;                      // what the procedural icon shows (no faces)
}

export interface CardDef {
  id: string; name: string;
  cost: number;                      // 0 = starter, never on the market
  dept: Dept | null;                 // whose «Свої» bonus it has
  kind: 'coin' | 'trick' | 'event';  // coin: resolves at once; trick: needs a target; event: fires at the start of the next планірка
  target: boolean;                   // true = stays in hand until played on an employee
  fx: Effect[];
  ally: Effect[];                    // added when the player has an employee of `dept` on the board at the moment the card is played
  text: string; allyText: string; flavor: string; icon: string;
}

export interface Rules {
  health: number; handSize: number; boardMax: number;
  staffCost: number; sellValue: number; refreshCost: number; shredCost: number;
  stipend: number[];                 // coins at the start of round r: stipend[min(r, len) - 1]
  upCost: number[];                  // upCost[f - 1] = base price of going from floor f to f + 1
  upDrop: number;                    // the price drops by this at the start of every round (not below 0)
  staffSlots: number[];              // market employee slots by floor
  cardSlots: number;
  copies: number[];                  // pool copies of each employee by its floor
  cardCopies: number;                // supply copies of each market deck card
  starter: Record<string, number>;
  pressureFrom: number;              // from this round on the loser takes +1 per round (round - pressureFrom + 1)
  maxRounds: number;                 // after this round's battle the game ends on budget
  battleCap: number;                 // attacks before a battle is called a draw
}

// ---------- state ----------

export interface Unit {
  uid: number;                       // unique in the game, stable while the employee is on the board
  id: string; gold: boolean;
  atk: number; hp: number;           // permanent values
  kw: Keyword[];                     // permanent keywords
  temp: Keyword[];                   // keywords for the next battle only
}

export interface PendingEvent { card: string; ally: boolean }

export interface PlayerState {
  branch: BranchId;
  health: number; floor: Floor; upCost: number;
  coins: number;
  deck: string[];                    // top of the deck = END of the array
  hand: string[];                    // drawn cards that wait for a target
  played: string[];                  // cards resolved this round
  discard: string[];
  board: Unit[];                     // left to right
  staff: (string | null)[];          // market: employees
  cards: (string | null)[];          // market: deck cards
  frozen: boolean;
  freeRefresh: number; discount: number; shredded: boolean;
  events: PendingEvent[];            // for the next battle, in play order
  bonus: string[] | null;            // «Премія місяця»: pick one of these employees
  bonusQueue: number;                // further bonuses waiting
  ready: boolean;
  seen: boolean;                     // has watched the last battle
  golds: number;                     // «Працівників місяця» made (stat)
}

export interface BUnitSnap { uid: number; id: string; gold: boolean; atk: number; hp: number; kw: Keyword[] }

/** The combat log. The client animates it one event after another (docs/PLAN.md 4). */
export type BattleEvent =
  | { t: 'event'; seat: Seat; card: string }                                      // a deck event card fires
  | { t: 'trigger'; uid: number; why: 'start' | 'fired' | 'hurt' | 'friendFired' | 'reborn' }
  | { t: 'attack'; uid: number; target: number; also: number[] }                  // `also`: neighbours hit by «розсилка всім»
  | { t: 'hit'; uid: number; n: number; blocked: boolean; hp: number }            // blocked = «лікарняний» took it, n = 0
  | { t: 'stat'; uid: number; atk: number; hp: number }                           // new values after a buff or a debuff
  | { t: 'kw'; uid: number; kw: Keyword[] }                                       // the new full keyword list
  | { t: 'die'; uids: number[] }
  | { t: 'summon'; seat: Seat; at: number; unit: BUnitSnap }
  | { t: 'end'; winner: Seat | null; damage: number; health: [number, number] };

export interface BattleRecord {
  round: number;
  first: Seat;                                   // who attacks first
  floors: [Floor, Floor];                        // at the moment of the battle
  events: [string[], string[]];                  // deck event cards each side brought, in order
  start: [BUnitSnap[], BUnitSnap[]];
  log: BattleEvent[];
  final: [BUnitSnap[], BUnitSnap[]];
  winner: Seat | null; damage: number;           // damage taken by the loser (0 on a draw)
  health: [number, number];                      // after the battle
}

export type Phase = 'setup' | 'recruit' | 'done';

export interface GameState {
  v: 1;
  phase: Phase;
  round: number;                     // 0 in setup
  seed: number; rs: number;          // rs: the running generator state for recruit randomness
  uid: number;                       // next unit uid
  pool: Record<string, number>;      // employee copies left
  supply: Record<string, number>;    // deck card copies left
  players: [PlayerState, PlayerState];
  start: [boolean, boolean];         // setup: «Почати»
  battle: BattleRecord | null;       // the last battle
  history: { round: number; winner: Seat | null; damage: number }[];
  winner: Seat | 'draw' | null;
  again: [boolean, boolean];
}

// ---------- intents ----------

export type Intent =
  | { t: 'branch'; id: BranchId }                       // setup: my branch (must differ from the partner's)
  | { t: 'start'; on: boolean }                         // setup
  | { t: 'buy'; slot: number }                          // recruit: hire the employee in my market slot
  | { t: 'buyCard'; slot: number }                      // recruit: buy the deck card in my market slot (goes on top of my deck)
  | { t: 'sell'; uid: number }
  | { t: 'move'; uid: number; to: number }              // reorder: the employee ends up at index `to`
  | { t: 'refresh' }
  | { t: 'freeze'; on: boolean }
  | { t: 'up' }                                         // go one floor up
  | { t: 'play'; hand: number; target: number }         // play a trick from my hand on my employee (uid)
  | { t: 'shred'; from: 'played' | 'hand'; index: number }
  | { t: 'pick'; option: number }                       // «Премія місяця»
  | { t: 'ready'; on: boolean }
  | { t: 'seen' }                                       // I have watched the battle
  | { t: 'again'; on: boolean };                        // done

export type IntentError =
  | 'bad_phase' | 'bad_slot' | 'no_coins' | 'board_full' | 'no_unit' | 'bad_target' | 'bad_card' | 'max_floor'
  | 'already_shredded' | 'pick_first' | 'no_bonus' | 'is_ready' | 'branch_taken' | 'unknown';

export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

// ---------- the redacted view one seat receives ----------

export interface MyView {
  branch: BranchId; health: number; floor: Floor;
  upCost: number | null;             // null on floor 5
  coins: number; staffCost: number;  // staffCost: what the next employee costs me now
  board: Unit[];
  hand: string[]; played: string[];
  deck: string[]; discard: string[]; // both sorted by id: I know what is in my deck, not its order
  staff: (string | null)[]; cards: (string | null)[];
  frozen: boolean; freeRefresh: number; shredded: boolean;
  events: string[];                  // my event cards queued for the next battle
  bonus: string[] | null;
  ready: boolean;
}
export interface OppView {
  branch: BranchId; health: number; ready: boolean;
  floor: Floor;                      // as of the LAST battle (1 before the first): a floor bought this round stays hidden
  board: BUnitSnap[];                // what they fielded in the LAST battle; [] before the first
}
export interface GameView {
  v: 1;
  phase: Phase; round: number; seat: Seat;
  start: [boolean, boolean];
  me: MyView; opp: OppView;
  battle: BattleRecord | null;       // the last battle while I have not sent `seen`; null otherwise
  history: { round: number; winner: Seat | null; damage: number }[];
  winner: Seat | 'draw' | null;
  again: [boolean, boolean];
}
