/**
 * Core type definitions for the ASHEN VEIL rules engine.
 * The engine is pure TypeScript: no React, no DOM, no globals.
 */
import type {
  IntentIconId,
  MotifId,
  PaletteId,
  PortraitId,
  RelicIconId,
  SceneId,
  StatusIconId,
  BackdropId,
} from '../content/artIds';

export type HeroId = 'knight' | 'witch' | 'gravebound';
export const HERO_IDS: readonly HeroId[] = ['knight', 'witch', 'gravebound'];

export type VialRarity = 'common' | 'uncommon' | 'rare';
export type VialShape = 'round' | 'tall' | 'flask' | 'jar';
export interface VialDef {
  id: string;
  name: string;
  rarity: VialRarity;
  art: { shape: VialShape; palette: PaletteId };
  description: string;
  flavor: string;
  target: 'enemy' | 'none';
  /** Combat use; resolved with origin 'trigger'. */
  effects: Effect[];
  /** If set, the vial is also usable outside combat. */
  outOfCombat?: RunEffect[];
}
export interface ShopItemVial {
  vial: string;
  price: number;
  sold: boolean;
}

export type CardType = 'attack' | 'skill' | 'power' | 'curse' | 'status';
export type CardRarity = 'starter' | 'common' | 'uncommon' | 'rare' | 'special';
export type CardPool = HeroId | 'neutral' | 'curse' | 'status';

/** Every status / power / boss mechanic id. Shares ids with its icon. */
export type StatusId = StatusIconId;

// ---------------------------------------------------------------------------
// Values, targets, conditions
// ---------------------------------------------------------------------------

export type ScalarId =
  | 'selfBlock'
  | 'selfRiposte'
  | 'targetPoison'
  | 'targetBurn'
  | 'missingHp'
  | 'hpLostThisTurn'
  | 'exhaustPileSize'
  | 'x'
  | 'chosenCost'
  | 'handSize'
  | 'livingMinions'
  | 'attacksThisTurn';

/** A number, or a number derived from combat state at resolution time. */
export type Value =
  | number
  | {
      scalar: ScalarId;
      /** Flat amount added before scaling. */
      base?: number;
      /** Multiplier applied to the scalar (default 1). */
      mult?: number;
      /** Divisor applied to the scalar, rounded down (default 1). */
      div?: number;
      /** Upper bound for the scaled part. */
      max?: number;
    };

/**
 * Target selectors are relative to the source of the effect.
 * For the player, opponents are enemies; for an enemy, the opponent is the player.
 */
export type TargetSel = 'target' | 'self' | 'allOpponents' | 'randomOpponent' | 'allAllies' | 'otherAllies';

export type Condition =
  | { kind: 'targetHas'; status: StatusId; min?: number }
  | { kind: 'selfHas'; status: StatusId; min?: number }
  | { kind: 'targetDead' }
  | { kind: 'killedAny' }
  | { kind: 'selfHpBelow'; percent: number }
  | { kind: 'targetIntendsAttack' }
  | { kind: 'powerActive' }
  | { kind: 'selfBlockAtLeast'; amount: number }
  | { kind: 'anyOpponentHas'; status: StatusId };

// ---------------------------------------------------------------------------
// Effects (shared by cards, enemy moves, statuses and relics)
// ---------------------------------------------------------------------------

export type ChoiceAction = 'exhaust' | 'discard' | 'upgrade' | 'retrieve';

export type Effect =
  | {
      kind: 'damage';
      amount: Value;
      hits?: Value;
      target?: TargetSel;
      /** Extra damage folded into each hit when the condition holds. */
      bonus?: { if: Condition; amount: Value };
    }
  | { kind: 'block'; amount: Value; target?: TargetSel; bonus?: { if: Condition; amount: Value } }
  | { kind: 'status'; status: StatusId; amount: Value; target?: TargetSel }
  | { kind: 'removeStatus'; status: StatusId; target?: TargetSel }
  | { kind: 'cleanse'; target?: TargetSel }
  | { kind: 'stripBlock'; target?: TargetSel }
  | { kind: 'multiplyStatus'; status: StatusId; factor: number; target?: TargetSel }
  | { kind: 'multiplyBlock'; factor: number }
  | { kind: 'draw'; amount: Value }
  | { kind: 'energy'; amount: Value }
  | { kind: 'heal'; amount: Value; target?: TargetSel }
  | { kind: 'loseHp'; amount: Value; target?: TargetSel }
  | { kind: 'maxHp'; amount: Value }
  | { kind: 'addCard'; card: string; count: number; to: 'hand' | 'draw' | 'discard'; upgraded?: boolean }
  | {
      kind: 'choose';
      action: ChoiceAction;
      count: number;
      /** Effects resolved once per chosen card (scalar `chosenCost` refers to it). */
      perCard?: Effect[];
      /** For `retrieve`: the retrieved card costs 0 this turn. */
      costZero?: boolean;
    }
  | { kind: 'exhaustHand'; filter: 'nonAttack' | 'all'; perCard?: Effect[] }
  | { kind: 'upgradeHand' }
  | { kind: 'freeRandomCard' }
  | { kind: 'if'; cond: Condition; then: Effect[]; else?: Effect[] }
  | { kind: 'summon'; enemy: string; count: number; max: number }
  | { kind: 'devourAlly'; then: Effect[] }
  | { kind: 'setFlag'; flag: string; value: number };

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

export interface CardSpec {
  cost: number | 'X';
  target: 'enemy' | 'none';
  effects: Effect[];
  exhaust?: boolean;
  ethereal?: boolean;
  innate?: boolean;
  retain?: boolean;
  unplayable?: boolean;
  /** Effects applied to the player at end of turn while this card is in hand (curses / status cards). */
  inHandEndOfTurn?: Effect[];
}

export interface CardArtSpec {
  motif: MotifId;
  secondary?: MotifId;
  palette: PaletteId;
  scene: SceneId;
}

export interface CardDef {
  id: string;
  name: string;
  pool: CardPool;
  type: CardType;
  rarity: CardRarity;
  art: CardArtSpec;
  flavor?: string;
  base: CardSpec;
  /** null = cannot be upgraded. */
  upgraded: CardSpec | null;
  /** Locked until a profile milestone. */
  unlock?: UnlockReq;
}

export interface CardInstance {
  uid: string;
  id: string;
  upgraded: boolean;
}

export interface CombatCard extends CardInstance {
  /** Cost override until end of turn. */
  costThisTurn?: number;
}

// ---------------------------------------------------------------------------
// Statuses
// ---------------------------------------------------------------------------

export type StatusMap = Partial<Record<StatusId, number>>;

export type StatusKind = 'buff' | 'debuff' | 'power' | 'mechanic';

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------

export type IntentKind = IntentIconId;
export type EnemyKind = 'normal' | 'elite' | 'boss' | 'minion';

export interface EnemyMove {
  id: string;
  name: string;
  intent: IntentKind;
  effects: Effect[];
}

export interface EnemyAIContext {
  /** Number of moves this enemy has already chosen (0 on the first choice). */
  moveCount: number;
  history: readonly string[];
  hp: number;
  maxHp: number;
  flags: Readonly<Record<string, number>>;
  statuses: Readonly<StatusMap>;
  livingAllies: number;
  livingMinions: number;
  rng: () => number;
}

export interface EnemyDef {
  id: string;
  name: string;
  title?: string;
  lore: string;
  portrait: PortraitId;
  kind: EnemyKind;
  hp: [number, number];
  size: 'small' | 'medium' | 'large' | 'huge';
  startStatuses?: StatusMap;
  /** Plain-language explanations of special rules shown on inspection. */
  passives?: string[];
  moves: Record<string, EnemyMove>;
  ai: (ctx: EnemyAIContext) => string;
  /** When HP first drops to or below half, immediately switch intent to this move. */
  onHalfHp?: { move: string; banner?: string };
  onDeath?: Effect[];
}

export interface EncounterDef {
  id: string;
  name: string;
  enemies: string[];
  pool: EncounterPool;
  /** Multiplier on rolled enemy HP (used when early enemies reappear later). */
  hpScale?: number;
}

export type EncounterPool = 'easy' | 'normal1' | 'normal2' | 'elite1' | 'elite2' | 'warden' | 'final' | 'event';

// ---------------------------------------------------------------------------
// Combat state
// ---------------------------------------------------------------------------

export interface Combatant {
  uid: string;
  hp: number;
  maxHp: number;
  block: number;
  statuses: StatusMap;
}

export interface PlayerState extends Combatant {
  side: 'player';
  heroId: HeroId;
  energy: number;
  baseEnergy: number;
}

export interface EnemyState extends Combatant {
  side: 'enemy';
  defId: string;
  name: string;
  alive: boolean;
  isMinion: boolean;
  intent: string | null;
  history: string[];
  moveCount: number;
  flags: Record<string, number>;
  /** Damage taken during the current player turn (for Shroud). */
  damageTakenThisTurn: number;
  /** Summoned during this enemy phase; does not act until next round. */
  justSpawned: boolean;
}

export type Entity = PlayerState | EnemyState;

export type CombatPhase = 'player' | 'enemy' | 'victory' | 'defeat';
export type CombatKind = 'normal' | 'elite' | 'boss';

export interface CombatCounters {
  cardsPlayedThisTurn: number;
  attacksThisTurn: number;
  skillsThisTurn: number;
  hpLostThisTurn: number;
  hpLostThisCombat: number;
  powersPlayed: number;
  exhaustedThisTurn: number;
  kills: number;
  damageDealt: number;
  damageTaken: number;
  maxHit: number;
  cardsPlayed: number;
}

/** Serializable snapshot of an in-flight effect context (used to resume after a choice). */
export interface FrozenCtx {
  sourceUid: string;
  targetUid: string | null;
  x: number;
  cardUid: string | null;
  killedAny: boolean;
  lastTargetDead: boolean;
  origin: EffectOrigin;
}

export type EffectOrigin = 'card' | 'enemyMove' | 'trigger';

export interface PendingChoice {
  action: ChoiceAction;
  count: number;
  perCard?: Effect[];
  costZero?: boolean;
  prompt: string;
  /** Candidate card uids. */
  options: string[];
  remaining: Effect[];
  ctx: FrozenCtx;
}

export type FxEvent =
  | { id: number; kind: 'damage'; target: string; amount: number; blocked: number; attack: boolean; source?: string }
  | { id: number; kind: 'hpLoss'; target: string; amount: number; cause: 'poison' | 'burn' | 'self' | 'other' }
  | { id: number; kind: 'block'; target: string; amount: number }
  | { id: number; kind: 'heal'; target: string; amount: number }
  | { id: number; kind: 'status'; target: string; status: StatusId; delta: number }
  | { id: number; kind: 'death'; target: string }
  | { id: number; kind: 'revive'; target: string }
  | { id: number; kind: 'summon'; target: string }
  | { id: number; kind: 'card'; card: string; uid: string; target?: string }
  | { id: number; kind: 'enemyAct'; source: string; move: string; intent: IntentKind }
  | { id: number; kind: 'relic'; relic: string }
  | { id: number; kind: 'energy'; amount: number }
  | { id: number; kind: 'draw'; count: number }
  | { id: number; kind: 'exhaust'; uid: string; card: string }
  | { id: number; kind: 'shuffle' }
  | { id: number; kind: 'turn'; side: 'player' | 'enemy'; turn: number }
  | { id: number; kind: 'banner'; text: string; sub?: string; style: 'boss' | 'phase' }
  | { id: number; kind: 'intentChange'; target: string };

export type FxEventInput = FxEvent extends infer E ? (E extends { id: number } ? Omit<E, 'id'> : never) : never;

export type LogTone = 'player' | 'enemy' | 'system' | 'good' | 'bad';
export interface LogEntry {
  id: number;
  text: string;
  tone: LogTone;
}

export interface CombatState {
  rng: number;
  uidSeq: number;
  turn: number;
  phase: CombatPhase;
  kind: CombatKind;
  encounterId: string;
  backdrop: BackdropId;
  player: PlayerState;
  enemies: EnemyState[];
  draw: CombatCard[];
  hand: CombatCard[];
  discard: CombatCard[];
  exhaust: CombatCard[];
  /** Card currently being resolved (waiting on a choice). */
  resolving: CombatCard | null;
  pending: PendingChoice | null;
  relics: string[];
  /** Per-combat relic counters and run-level relic flags (synced back to the run). */
  relicState: Record<string, number>;
  counters: CombatCounters;
  /** Debuffs applied by enemies during their phase skip the next end-of-round decay. */
  skipDecay: Record<string, StatusId[]>;
  enemyCursor: number;
  log: LogEntry[];
  logSeq: number;
  fx: FxEvent[];
  fxSeq: number;
}

// ---------------------------------------------------------------------------
// Relics
// ---------------------------------------------------------------------------

export type RelicRarity = 'starter' | 'common' | 'uncommon' | 'rare' | 'boss' | 'event';

export interface RelicCombatRules {
  onCombatStart?: Effect[];
  onTurnStart?: Effect[];
  everyNthTurn?: { n: number; effects: Effect[] };
  onEnemyDeath?: Effect[];
  onLoseHpFromCard?: Effect[];
  onPowerPlayed?: Effect[];
  firstTurnEnergy?: number;
  firstTurnDraw?: number;
  energyPerTurn?: number;
  drawPerTurn?: number;
  /** Block kept at the start of your turn (instead of losing all of it). */
  retainBlock?: number;
  /** Flat % bonus to attack damage dealt by the player. */
  attackDamagePercent?: number;
  /** % bonus to attack damage while below half HP. */
  attackDamagePercentBelowHalf?: number;
  /** Extra stacks whenever the player applies this status. */
  statusBonus?: Partial<Record<StatusId, number>>;
}

export interface RelicRunRules {
  onPickup?: RunEffect[];
  afterCombat?: RunEffect[];
  afterEliteCombat?: RunEffect[];
  afterCombatBelowHalf?: RunEffect[];
  goldBonus?: number;
  restHealBonus?: number;
  noRestHeal?: boolean;
  /** Once per run, survive lethal damage and heal to this % of max HP. */
  deathSavePercent?: number;
}

export interface RelicDef {
  id: string;
  name: string;
  rarity: RelicRarity;
  hero?: HeroId;
  icon: RelicIconId;
  description: string;
  flavor: string;
  combat?: RelicCombatRules;
  run?: RelicRunRules;
  unlock?: UnlockReq;
}

// ---------------------------------------------------------------------------
// Run-level effects, events, map, rewards
// ---------------------------------------------------------------------------

export type DeckActionKind = 'upgrade' | 'remove' | 'transform' | 'duplicate';

export type RunEffect =
  | { kind: 'gold'; amount: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'healPercent'; percent: number }
  | { kind: 'loseHp'; amount: number }
  | { kind: 'maxHp'; amount: number }
  | { kind: 'addCard'; card: string; upgraded?: boolean }
  | { kind: 'addRandomCard'; rarity: 'common' | 'uncommon' | 'rare'; pool: 'hero' | 'neutral'; upgraded?: boolean }
  | { kind: 'cardChoice'; rarity: 'uncommon' | 'rare' | 'any'; count: number }
  | { kind: 'addCurse'; card?: string }
  | { kind: 'relic'; relic?: string; rarity?: 'common' | 'uncommon' | 'rare' }
  | { kind: 'vial'; vial?: string; rarity?: VialRarity }
  | { kind: 'upgradeRandom'; count: number }
  | { kind: 'deckAction'; action: DeckActionKind; count: number }
  | { kind: 'removeCurses' }
  | { kind: 'combat'; encounter: string; relic?: string }
  | { kind: 'chance'; percent: number; success: RunEffect[]; failure: RunEffect[]; successText: string; failureText: string };

export interface EventChoiceReq {
  gold?: number;
  hpAbove?: number;
  maxHpAbove?: number;
  hasCurse?: boolean;
  hasUpgradable?: boolean;
  hasRemovable?: boolean;
  /** Needs a free vial belt slot. */
  beltSpace?: boolean;
}

export interface EventChoice {
  label: string;
  /** Consequence summary shown to the player. */
  detail: string;
  requires?: EventChoiceReq;
  effects: RunEffect[];
  result: string;
}

export interface EventDef {
  id: string;
  title: string;
  art: CardArtSpec;
  text: string;
  choices: EventChoice[];
  /** 1 = Act I only, 2 = Act II only, undefined = both. */
  act?: 1 | 2;
}

export type NodeType = 'combat' | 'elite' | 'event' | 'shop' | 'rest' | 'treasure' | 'boss';

export interface MapNode {
  id: string;
  row: number;
  col: number;
  /** Jittered layout position, normalized 0..1. */
  x: number;
  y: number;
  type: NodeType;
  next: string[];
}

export interface MapData {
  rows: number;
  cols: number;
  nodes: Record<string, MapNode>;
  /** Row index of the act I warden boss. */
  wardenRow: number;
  finalRow: number;
}

export interface RewardState {
  source: 'normal' | 'elite' | 'boss' | 'event' | 'treasure';
  gold: number;
  goldClaimed: boolean;
  cards: CardInstance[] | null;
  cardResolved: boolean;
  relic: string | null;
  relicClaimed: boolean;
  bossRelics: string[] | null;
  bossRelicClaimed: boolean;
  vial: string | null;
  vialClaimed: boolean;
  /** Informational lines (e.g. relic heals) shown on the reward screen. */
  notes: string[];
}

export interface ShopItemCard {
  card: CardInstance;
  price: number;
  sold: boolean;
  onSale: boolean;
}
export interface ShopItemRelic {
  relic: string;
  price: number;
  sold: boolean;
}
export interface ShopState {
  cards: ShopItemCard[];
  relics: ShopItemRelic[];
  vials: ShopItemVial[];
  removalPrice: number;
  removalUsed: boolean;
}

export interface EventState {
  id: string;
  phase: 'choose' | 'result';
  result: string[];
  pendingCombat: { encounter: string; relic?: string } | null;
  cardChoice: CardInstance[] | null;
}

export interface TreasureState {
  opened: boolean;
  relic: string | null;
  gold: number;
}

export interface DeckAction {
  action: DeckActionKind;
  count: number;
  source: 'rest' | 'shop' | 'event';
  cancellable: boolean;
}

export type RoomKind = 'map' | 'combat' | 'reward' | 'shop' | 'rest' | 'event' | 'treasure' | 'victory' | 'defeat';

export interface RunStats {
  floorsCleared: number;
  enemiesKilled: number;
  elitesKilled: number;
  bossesKilled: number;
  damageDealt: number;
  damageTaken: number;
  maxHit: number;
  cardsPlayed: number;
  goldEarned: number;
  goldSpent: number;
  cardsAdded: number;
  cardsRemoved: number;
  cardsUpgraded: number;
  turns: number;
  healed: number;
  vialsUsed: number;
}

export interface RunState {
  version: number;
  seed: string;
  heroId: HeroId;
  hp: number;
  maxHp: number;
  gold: number;
  deck: CardInstance[];
  relics: string[];
  /** Dread level this run was started at (0 = baseline). */
  dread: number;
  /** Vial ids on the belt. */
  vials: string[];
  vialSlots: number;
  /** Grows when a combat drops no vial, making the next drop likelier. */
  vialPity: number;
  /** Run-level relic flags (e.g. phylactery used). */
  relicFlags: Record<string, number>;
  map: MapData;
  currentNodeId: string | null;
  visited: string[];
  bosses: { warden: string; final: string };
  rng: number;
  uidSeq: number;
  room: RoomKind;
  combat: CombatState | null;
  reward: RewardState | null;
  shop: ShopState | null;
  event: EventState | null;
  treasure: TreasureState | null;
  restUsed: boolean;
  deckAction: DeckAction | null;
  /** Recently fought encounters, to avoid repeats. */
  recentEncounters: string[];
  combatsInAct: number;
  removalCost: number;
  /** Rare card chance offset (grows when rares are not offered). */
  rareOffset: number;
  stats: RunStats;
  /** Cards/relics shown to the player this run (for collection discovery). */
  seenCards: string[];
  seenRelics: string[];
  startedAt: number;
  /** Final result text for victory/defeat screens. */
  outcome: { victory: boolean; killedBy?: string } | null;
  seenEvents: string[];
  bossesDefeated: string[];
  /** Profile milestones captured at run start (for unlock-gated content). */
  unlocks: UnlockReq[];
  /** Relic awarded by the current event combat, if any. */
  combatRelicOverride: string | null;
}

// ---------------------------------------------------------------------------
// Profile / unlocks
// ---------------------------------------------------------------------------

export type UnlockReq = 'wardenKill' | 'firstWin';

export interface RunSummary {
  heroId: HeroId;
  victory: boolean;
  floor: number;
  killedBy?: string;
  date: number;
  seed: string;
  dread?: number;
  durationMs?: number;
  relics?: string[];
  /** Card ids, with a `+` suffix when upgraded. */
  deck?: string[];
  stats?: RunStats;
}

export interface Profile {
  version: number;
  unlockedHeroes: HeroId[];
  discoveredCards: string[];
  discoveredRelics: string[];
  runs: number;
  wins: number;
  losses: number;
  bestFloor: number;
  wardenKills: number;
  bossKills: Record<string, number>;
  heroWins: Partial<Record<HeroId, number>>;
  history: RunSummary[];
  maxDread: Partial<Record<HeroId, number>>;
  seenHints: string[];
}
