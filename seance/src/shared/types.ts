// The contract between the engine, the bots, the hub and the UI (docs/PLAN.md 5-7).
// Written with the plan; every workstream builds against it. Change it only together with PLAN.md.

export type Seat = 0 | 1;
/** Мовчун (the ghost) composes dreams; Сновида (the medium) guesses. The roles swap on every rematch. */
export type Role = 'ghost' | 'medium';

// ---------- the three kinds of fragment (src/content/features.ts) ----------

/** «Що»: the thing a dream is made of. 24 motifs. */
export type MotifId =
  | 'moon' | 'star' | 'cloud' | 'bird' | 'moth' | 'fish' | 'wave' | 'boat'
  | 'umbrella' | 'lighthouse' | 'key' | 'door' | 'window' | 'stairs' | 'cup' | 'candle'
  | 'clock' | 'mirror' | 'envelope' | 'eye' | 'hand' | 'cat' | 'tree' | 'snail';
/** «Барва»: the colour of a dream. 8 palettes; the first seven form a ring, `ash` stands apart. */
export type PaletteId = 'ember' | 'honey' | 'moss' | 'sea' | 'ink' | 'lilac' | 'rose' | 'ash';
/** «Лад»: how the things are arranged. 8 manners. */
export type MannerId = 'solo' | 'giant' | 'swarm' | 'row' | 'ring' | 'fall' | 'mirror' | 'tower';

export type MotifTag = 'sky' | 'water' | 'home' | 'alive' | 'light' | 'road' | 'secret' | 'wing' | 'round' | 'long' | 'sharp' | 'curl';
export type MannerTag = 'one' | 'two' | 'many' | 'calm' | 'big' | 'order' | 'chaos' | 'flat' | 'tall' | 'round';

/** A dream («сон»): what Мовчун sends. Exactly one fragment of each kind. `seed` only moves the brush, it carries no meaning. */
export interface VisionSpec { motif: MotifId; palette: PaletteId; manner: MannerId; seed: number }
/** A memory («спогад»): what Сновида chooses among. Five features. */
export interface MemorySpec {
  main: MotifId;                // the big thing, arranged in `manner`, painted in `palette`
  side: MotifId;                // one small thing standing on the ground, painted in `accent`
  palette: PaletteId;           // sky and main thing
  accent: PaletteId;            // ground and side thing; never equal to `palette`
  manner: MannerId;
  seed: number;
}
/** 'v-<motif>-<palette>-<manner>-<seed base36>'. The card is a pure function of its id. */
export type VisionId = string;
/** 'm-<main>-<side>-<palette>-<accent>-<manner>-<seed base36>'. */
export type MemoryId = string;

/** «Малюнки» (compose: the ghost builds a dream from fragments) or «Гравюри» (art: the ghost sends an old engraving, tinted). */
export type Deck = 'compose' | 'art';
/** An engraving of the deck: 'e001' .. (src/content/engravings.json). */
export type ArtId = string;
/** 'a-<art id>-<palette>': an engraving tinted with a palette. The picture is public-domain art, the tint is the colour feature. */

/** The fragments Мовчун holds. No duplicates inside a row. In the art deck `motifs` and `manners` are empty and `art` holds the engravings. */
export interface Hand { motifs: MotifId[]; palettes: PaletteId[]; manners: MannerId[]; art?: ArtId[] }

export interface Rules {
  memories: number;             // memories to find in a game
  spread: number;               // memory cards on the table for each of them
  candle: number;               // dreams the candle lasts for (one dream = one notch)
  handMotifs: number; handPalettes: number; handManners: number;
  handArt: number;              // art deck: engravings in the ghost's hand
  artTries: number;             // art deck: hands sampled by the dealer
  drafts: number;               // «Протяг»: free redraws of the whole hand, per game
  spreadPalettes: number;       // how many palettes / manners / motifs one spread is built from
  spreadManners: number;
  spreadMotifs: number;
  dealTries: number;            // hands sampled before the best one is taken
  goodMargin: number;           // a hand must hold a dream at least this much closer to the target than to any other card...
  trivialMargin: number;        // ...and no dream closer than this
  goodCount: number;            // at least this many dreams of the hand must reach goodMargin
  stars3: number;               // notches left for three stars
  stars2: number;               // notches left for two stars (a win with fewer is one star)
  logKeep: number;
}

// ---------- authoritative game state (hub memory and .rooms/<CODE>.json) ----------

export type Phase = 'dream' | 'guess' | 'done';
export type Outcome = 'won' | 'lost';

/** One memory to find: its spread and everything that happened around it. */
export interface Round {
  cards: MemoryId[];            // rules.spread cards, in table order (the same order for both seats)
  target: number;               // index into `cards`. SECRET from the medium until the round is over
  visions: VisionId[];          // dreams sent for this memory, oldest first
  out: number[];                // wrong picks, in order: those cards lie face down
  found: boolean;
}

/** What happened, for the reveals. `seq` grows by one per event. */
export type GameEvent = { seq: number; round: number } & (
  | { k: 'spread' }                                        // a new memory: new cards on the table
  | { k: 'vision'; vision: VisionId; candle: number }      // candle = notches left after it
  | { k: 'pick'; card: number; hit: boolean }
  | { k: 'draft'; left: number }
  | { k: 'end'; outcome: Outcome }
);

export interface GameState {
  v: 1;
  /** Absent = 'compose' (saves and rooms from before the art deck). */
  deck?: Deck;
  seed: number;
  game: number;                 // 0 for the first game in the room, +1 on every rematch
  phase: Phase;
  ghost: Seat;                  // who is Мовчун in this game
  rounds: Round[];              // finished ones and, last, the current one
  hand: Hand;                   // SECRET from the medium (it is dealt with the target in mind)
  candle: number;               // notches left
  drafts: number;               // drafts left
  eye: number | null;           // the card the medium is looking at (guess phase), shown to the ghost
  draws: number;                // counts random draws: the n-th draw uses rng(mix(seed, game, n))
  outcome: Outcome | null;
  events: GameEvent[];          // the newest rules.logKeep, oldest first
  seq: number;
  again: [boolean, boolean];
  startedAt: number;            // epoch ms
  finishedAt: number | null;
}

export type Intent =
  | { t: 'send'; motif: MotifId; palette: PaletteId; manner: MannerId }   // ghost, phase 'dream': all three from the hand
  | { t: 'sendArt'; art: ArtId; palette: PaletteId }                     // ghost, phase 'dream', art deck: an engraving and a tint from the hand
  | { t: 'draft' }                                                        // ghost, phase 'dream', drafts > 0
  | { t: 'eye'; card: number | null }                                     // medium, phase 'guess': «придивляюся до цієї»
  | { t: 'pick'; card: number }                                           // medium, phase 'guess'
  | { t: 'again'; on: boolean };                                          // both, phase 'done'

export type IntentError =
  | 'bad_phase'        // the intent does not belong to this phase
  | 'not_your_role'    // a ghost intent from the medium or the other way round
  | 'not_in_hand'      // a fragment of `send` is not in the hand
  | 'no_drafts'
  | 'no_card'          // `pick`/`eye` of an index that is not on the table or lies face down
  | 'unknown';

export type IntentOutcome = { ok: true; state: GameState } | { ok: false; error: IntentError };

export interface RoundRecap { visions: number; wrong: number; found: boolean }
export interface Result {
  outcome: Outcome;
  found: number;                // memories found
  candleLeft: number;
  stars: 0 | 1 | 2 | 3;         // 0 = the candle went out
  visions: number;              // dreams sent in the whole game
  firstTry: number;             // memories found with the very first dream
  rounds: RoundRecap[];
  words: number;                // index into UK.lastWords[stars]: what Мовчун finally says
  minutes: number;
}

// ---------- what a phone receives (src/engine/view.ts) ----------

export interface RoundView {
  cards: MemoryId[];
  visions: VisionId[];
  out: number[];
  found: boolean;
  /** The ghost: always. The medium: only when the round is found or the game is done; otherwise null. */
  target: number | null;
}

export interface GameView {
  v: 1;
  deck: Deck;
  game: number;
  phase: Phase;
  you: Seat;
  role: Role;                   // your role in this game
  ghost: Seat;
  yourTurn: boolean;            // dream: the ghost; guess: the medium; done: false
  candle: number; candleMax: number;
  drafts: number;
  memories: number;             // rules.memories
  round: number;                // index of the current round
  rounds: RoundView[];
  hand: Hand | null;            // the ghost only
  nextSeed: number | null;      // the ghost only, phase 'dream': the seed the next dream will get, so the preview is the real card
  eye: number | null;
  events: GameEvent[];
  seq: number;
  again: [boolean, boolean];
  result: Result | null;        // null until 'done'
}

// ---------- the solo ghost (src/ai/ghostBot.ts) ----------
export type BotLevel = 'kind' | 'sly';   // «уважний» gives the clearest dream it has; «химерний» sometimes prefers a stranger one
