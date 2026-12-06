// The contract between the engine, the hub and the UI (docs/PLAN.md 6-8). Written with the plan; every workstream builds against it.
// Change it only together with PLAN.md.

export type Seat = 0 | 1;
export type Side = 'past' | 'present';            // «Ніч 1936» (the office, the night of the death) | «Архів 2026» (the museum)
export type NodeId = string;
export type QuestionId = string;
export type ItemId = string;                      // a bottle from the tray: 'heart' | 'valer' | 'mint'
export type SignId = 'key' | 'moon' | 'fish' | 'star' | 'bell' | 'cup' | 'bird' | 'eye' | 'sun' | 'leaf' | 'cross' | 'snake';
export type RosetteId = 'poppy' | 'acorn' | 'daisy' | 'clover';
export interface Hands { h: number; m: number }   // h 1..12, m 0..55 in steps of 5

// ---------- conditions over the world (docs/PLAN.md 6.2) ----------

/**
 * A flag is a string: 'sync' | 'drawer.past' | 'drawer.present' | 'b' | 'stash:<item>' | 'lab:<item>' | 'idx:<code>' | 'node:<id>'.
 * A condition holds when every `all` flag is set, at least one `any` flag is set (if `any` is given) and no `none` flag is set.
 */
export interface Cond { all?: string[]; any?: string[]; none?: string[] }

// ---------- documents (docs/PLAN.md 4) ----------

/** Whose hand or which press: decides the font. print = old newspaper serif, type = typewriter, loz/doc/clerk = three handwritings, pencil = grey handwriting. */
export type Ink = 'print' | 'type' | 'loz' | 'doc' | 'clerk' | 'pencil';
export type Paper = 'letter' | 'ledger' | 'news' | 'form' | 'map' | 'blueprint' | 'leaf' | 'slip' | 'frame' | 'label';
export type ArtId = 'clockplan' | 'choir' | 'portrait' | 'townmap' | 'bottle';

export type DocBlock =
  | { k: 'h'; text: string; ink?: Ink; size?: 1 | 2 | 3; align?: 'left' | 'center' | 'right' }
  | { k: 'p'; text: string; ink?: Ink; tiny?: boolean; align?: 'left' | 'center' | 'right' }     // tiny = readable only when zoomed in
  | { k: 'row'; cells: string[]; widths: number[]; ink?: Ink; tiny?: boolean; head?: boolean }   // one table row; widths in percent
  | { k: 'rule' }
  | { k: 'gap'; h: number }                                                                     // logical px of the 1440-wide page
  | { k: 'stamp'; text: string; color: 'red' | 'blue' | 'violet'; tilt: number }
  | { k: 'signs'; groups: SignId[][] }                                                          // dial signs drawn as glyphs, a gap between groups
  | { k: 'art'; art: ArtId; labels: Record<string, string> }                                    // an illustration; every string in it comes from `labels`
  | { k: 'cols'; cols: DocBlock[][] };                                                          // newspaper columns

/** A block in case.json may be conditional: it is part of the document only while `when` holds (history can change). */
export type CaseDocBlock = (Exclude<DocBlock, { k: 'cols' }> | { k: 'cols'; cols: CaseDocBlock[][] }) & { when?: Cond };

export interface CaseDoc { paper: Paper; blocks: CaseDocBlock[] }
export interface DocView { paper: Paper; blocks: DocBlock[] }       // conditions already resolved by the hub

// ---------- case content (src/content/case.json; hub and engine only, never bundled into the online client) ----------

export type Fact =
  | { k: 'req'; q: QuestionId; p: string; v: string }                 // the true answer of q has property p = v (a trace)
  | { k: 'is'; q: QuestionId; o: string; p: string; v: string }       // option o of q has property p = v (a record)
  | { k: 'not'; q: QuestionId; o: string }                            // option o of q is impossible
  | { k: 'alibi'; o: string; slots: string[] }                        // suspect o is covered if «when» resolves to one of the slots
  | { k: 'claim'; id: string; o: string; slots: string[] }            // a self-reported alibi: ignored by the solver, must be refuted
  | { k: 'refute'; claim: string };

export interface CaseNode {
  id: NodeId; side: Side;
  kind: 'card' | 'doc';         // card = a short text; doc = a document for the viewer
  at: string;                   // where it is found: 'spot:<id>' (a hotspot of the 2D scene) or 'part:<id>' (a part of the clock)
  title: string;
  auto?: boolean;               // opened by the engine when the game starts (the two briefing cards)
  when?: Cond;                  // available while this holds; absent = from the first second
  essential: boolean;           // on the intended path (the solver test: essential nodes alone give the unique solution)
  text: string;                 // card: the whole text (30-75 words); doc: one caption line
  doc?: CaseDoc;                // kind 'doc' only
  pin: string;                  // the one-line summary for the shared notebook
  facts: Fact[];
}
export interface CaseQuestion {
  id: QuestionId; points: number; text: string;
  options: { id: string; text: string; props?: Record<string, string> }[];
  answer: string; explain: string;
}
/** A puzzle gate: what the engine checks, and which side holds the knowledge (checked by scripts/check-case.mjs). */
export interface CaseGate { id: string; title: string; actor: Side | 'both'; knowledge: { side: Side; node: NodeId; needle: string }[] }

export interface CaseData {
  v: 1; id: string; title: string; subtitle: string;
  sides: Record<Side, { name: string; tagline: string; brief: string; year: number; scene: string }>;
  intro: string[];
  suspects: { id: string; name: string; blurb: string }[];
  spots: { id: string; side: Side; name: string }[];                 // hotspots of the two scenes, in drawing order
  clock: {
    start: Hands;                         // where the clock stopped: 9:45
    target: Hands;                        // «година О. Л.»: 4:10
    signs: SignId[];                      // the sign at hour 1..12 (index 0 = hour 1)
    signNames: Record<SignId, string>;    // for CASE.md and hints only; never sent to a phone
    legiblePresent: number[];             // hours whose sign survived in 2026
    rosettes: RosetteId[];                // left to right
    rosetteNames: Record<RosetteId, string>;
    order: number[];                      // positions (0-based, left to right) in pressing order
    inscriptions: Record<Side, { maker: string; under: string[]; plate: string[] }>;
  };
  items: { id: ItemId; name: string; labNode: NodeId }[];             // what fits into drawer A
  index: { prompt: string; wrongText: string; digits: number; codes: Record<string, NodeId> };   // the museum card index
  gates: CaseGate[];
  nodes: CaseNode[];
  questions: CaseQuestion[];
  milestones: { id: string; done: Cond | null; hints: [string, string, string] }[];             // done = null: never done (the final)
  scoring: {
    hintCosts: [number, number, number];
    wrongCost: number; wrongMax: number;          // per wrong index code or wrong rosette sequence
    labCost: number; labMax: number;              // per analysis after the first
    stars: { min: number; stars: 0 | 1 | 2 | 3; title: string }[];
  };
  epilogue: { title: string; paragraphs: string[] };
}

// ---------- authoritative game state (hub memory and .rooms/<CODE>.json) ----------

export type Phase = 'brief' | 'play' | 'final' | 'done';
export type Mark = 0 | 1 | 2;                     // suspect mark in the notebook: none | підозра | поза підозрою

export interface GameState {
  v: 1;
  caseId: string;
  phase: Phase;
  sides: [Side, Side];                            // side of seat 0, side of seat 1 (always different)
  ready: [boolean, boolean];                      // brief: «Готові»
  seq: number;                                    // counts accepted intents; orders opened nodes and pins
  opened: { id: NodeId; seq: number }[];          // nodes of both sides, oldest first
  hands: Hands;                                   // the clock, as the past left it
  synced: boolean;                                // the hands have been moved at least once
  rosettes: Record<Side, number[]>;               // rosettes pressed so far in the current attempt (0..3 entries)
  drawer: Record<Side, boolean>;                  // drawer A unlocked on that side's clock
  stash: ItemId | null;                           // what lies in drawer A (put there in 1936, found in 2026)
  bOpen: boolean;                                 // compartment B: latched open the first time the hands show the target
  labs: ItemId[];                                 // items analysed, in order
  found: string[];                                // index codes that gave a card, in order
  tried: string[];                                // index codes that gave nothing (each paid once)
  wrongSeq: number;                               // wrong rosette sequences, both sides together
  pins: { id: NodeId; seq: number }[];
  marks: Record<string, Mark>;
  hints: { milestone: string; level: 1 | 2 | 3 }[];   // every hint shown, in order
  finalVote: [boolean, boolean];                  // play: «Ми готові відповідати»
  answers: Record<QuestionId, string | null>;
  locked: [boolean, boolean];                     // final: «Підтверджую»
  again: [boolean, boolean];                      // done: «Зіграти ще раз»
  startedAt: number | null;                       // epoch ms, set when phase becomes 'play'
  finishedAt: number | null;
}

export type Intent =
  | { t: 'swap' }                                   // brief: exchange the sides (clears both ready flags)
  | { t: 'ready'; on: boolean }                     // brief
  | { t: 'open'; node: NodeId }                     // play: look at an available node of my side for the first time
  | { t: 'hands'; h: number; m: number }            // play, past only: set the clock
  | { t: 'rosette'; i: number }                     // play: press rosette 0..3 on my clock
  | { t: 'stash'; item: ItemId | null }             // play, past only: put a bottle into drawer A, or take it out (null)
  | { t: 'lab' }                                    // play, present only: send what lies in my drawer A to the laboratory
  | { t: 'index'; code: string }                    // play, present only: ask the card index for a number
  | { t: 'pin'; node: NodeId; on: boolean }         // play, final: my opened node to or from the notebook
  | { t: 'mark'; suspect: string; mark: Mark }      // play, final
  | { t: 'hint' }                                   // play
  | { t: 'final'; on: boolean }                     // play: vote to go to the final
  | { t: 'answer'; q: QuestionId; option: string }  // final: sets the shared answer, clears both locks
  | { t: 'lock'; on: boolean }                      // final
  | { t: 'again'; on: boolean };                    // done

export type IntentError =
  | 'bad_phase' | 'not_yours' | 'not_available' | 'already_open' | 'bad_value' | 'same' | 'already_tried'
  | 'locked' | 'empty' | 'already_done' | 'not_open' | 'no_hints' | 'incomplete' | 'unknown';

/** What the acting seat is told besides the new state (the hub sends it as a `note` frame right before the state frame). */
export type Note =
  | { k: 'seq_wrong' }                              // four rosettes pressed in a wrong order: the attempt is reset and paid for
  | { k: 'drawer' }                                 // the fourth rosette was right: drawer A is unlocked
  | { k: 'click' }                                  // the hands reached the target: something clicked behind the pendulum
  | { k: 'code_wrong'; text: string }               // the index has no such card (paid for)
  | { k: 'code_found'; node: NodeId }               // the index gave a card
  | { k: 'lab_done'; node: NodeId };                // the laboratory answered

export type IntentOutcome = { ok: true; state: GameState; note?: Note } | { ok: false; error: IntentError };

// ---------- the redacted view one seat receives ----------

export interface NodeStub {                       // an available, not yet opened node of MY side
  id: NodeId; kind: 'card' | 'doc'; at: string; title: string;
}
export interface OpenNode {                       // an opened node of MY side
  id: NodeId; kind: 'card' | 'doc'; at: string; title: string;
  text: string; doc: DocView | null;
  pin: string; pinned: boolean; seq: number;
  rev: string;                                    // a short hash of text + doc: changes when history changed the document
}
/** My clock as it is in my time. Nothing here tells what the other side sees. */
export interface ClockView {
  side: Side;
  hands: Hands;                                   // the same value for both sides: this is the signal across time
  canSetHands: boolean;                           // past only
  signs: (SignId | null)[];                       // 12 entries, hour 1..12; null = worn off (present)
  rosettes: (RosetteId | null)[];                 // 4 entries, left to right; null = worn smooth (present)
  pressed: number;                                // rosettes pressed in the current attempt, 0..3
  drawer: 'locked' | 'unlocked';
  drawerItem: { id: ItemId; name: string } | null;   // only when my drawer is unlocked
  keyInDrawer: boolean;                           // past: the Venena key lies there until p_drawer is opened
  backDoor: 'locked' | 'key';                     // past: locked for good; present: opens with the museum key
  bFlap: 'shut' | 'open';                         // present: compartment B; past: always 'shut' (cannot be seen)
  inscriptions: { maker: string; under: string[]; plate: string[] };   // texture strings of my clock
}
export interface Result {
  score: number; stars: 0 | 1 | 2 | 3; title: string;
  lines: { q: QuestionId; text: string; chosen: string; chosenText: string; correctText: string; ok: boolean; points: number; explain: string }[];
  hintPenalty: number; wrongPenalty: number; labPenalty: number;
  minutes: number;                                // wall clock, startedAt to finishedAt, rounded up
  epilogue: { title: string; paragraphs: string[] };
  missed: { side: Side; title: string; pin: string }[];   // every node nobody opened
}
export interface GameView {
  v: 1;
  caseId: string; title: string; subtitle: string;
  phase: Phase;
  seat: Seat; side: Side;
  sides: Record<Side, { name: string; tagline: string; brief: string; year: number; scene: string }>;
  intro: string[];
  ready: [boolean, boolean];
  synced: boolean;
  suspects: { id: string; name: string; blurb: string; mark: Mark }[];
  spots: { id: string; name: string }[];          // my scene's hotspots
  available: NodeStub[];                          // my side only, case order
  opened: OpenNode[];                             // my side only, oldest first
  mine: { opened: number; total: number };
  partner: { opened: number; total: number };     // counts only, never titles
  clock: ClockView;
  tray: { id: ItemId; name: string; stashed: boolean }[] | null;      // past only: the three bottles
  canStash: boolean;                              // past, drawer unlocked
  lab: { canSend: boolean; done: ItemId[]; nextCost: number } | null; // present only
  index: { prompt: string; digits: number; tried: string[]; found: string[] } | null;   // present only, after sync
  penalties: { wrong: number; lab: number; hints: number };           // score points lost so far
  pins: { id: NodeId; side: Side; text: string; mine: boolean }[];    // both sides: the one deliberate leak
  hints: { text: string; level: 1 | 2 | 3 }[];
  hintNext: { cost: number } | null;              // null = nothing left
  finalVote: [boolean, boolean];
  questions: { id: QuestionId; text: string; options: { id: string; text: string }[]; points: number }[] | null;   // null before 'final'
  answers: Record<QuestionId, string | null>;
  locked: [boolean, boolean];
  again: [boolean, boolean];
  result: Result | null;                          // only in 'done'
}
