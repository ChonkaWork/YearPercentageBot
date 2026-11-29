// The contract between the engine, the hub and the UI (docs/PLAN.md 4-6). Written with the plan; every workstream builds against it.
// Change it only together with PLAN.md.

export type Seat = 0 | 1;
export type Role = 'scout' | 'scribe';            // Слідопит (on the scene) | Книжник (records)
export type NodeId = string;
export type QuestionId = string;

// ---------- case content (src/content/case.json; server and engine only, never bundled into the online client) ----------

export type Fact =
  | { k: 'req'; q: QuestionId; p: string; v: string }                 // the true answer of q has property p = v (a trace)
  | { k: 'is'; q: QuestionId; o: string; p: string; v: string }       // option o of q has property p = v (a record)
  | { k: 'not'; q: QuestionId; o: string }                            // option o of q is impossible
  | { k: 'alibi'; o: string; slots: string[] }                        // suspect o is covered if «when» resolves to one of the slots
  | { k: 'claim'; id: string; o: string; slots: string[] }            // a self-reported alibi: ignored by the solver, must be refuted
  | { k: 'refute'; claim: string };

export type Lock =
  | { kind: 'code'; prompt: string; digits: number; answer: string; wrongCost: number; wrongText: string }
  | { kind: 'choice'; prompt: string; options: { id: string; text: string }[]; answer: string; wrongCost: number; wrongText: string };

export interface CaseNode {
  id: NodeId; role: Role; place: string; title: string;
  cost: number;                 // candle marks
  start: boolean;               // available from the first second
  auto?: boolean;               // opened by the engine when the game starts (the two briefing cards)
  essential: boolean;           // on the intended path (solver test: the essential nodes alone give the unique solution)
  unlocks: NodeId[];            // nodes of either role that become available when this one is opened
  lock?: Lock;
  text: string; pin: string;    // pin = the one-line summary that goes to the shared notebook
  facts: Fact[];
}
export interface CaseQuestion {
  id: QuestionId; points: number; text: string;
  options: { id: string; text: string; props?: Record<string, string> }[];
  answer: string; explain: string;
}
export interface CaseData {
  v: 1; id: string; title: string; subtitle: string;
  budget: number; startClock: string; minutesPerMark: number;
  roles: Record<Role, { name: string; tagline: string; brief: string }>;
  intro: string[];
  suspects: { id: string; name: string; blurb: string }[];
  places: { id: string; role: Role; name: string }[];
  nodes: CaseNode[];
  questions: CaseQuestion[];
  milestones: { id: string; needs: NodeId[]; hints: [string, string, string] }[];
  scoring: {
    dawnBonus: number; hintCosts: [number, number, number]; overtimePerMark: number; overtimeMax: number;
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
  roles: [Role, Role];                            // role of seat 0, role of seat 1 (always different)
  ready: [boolean, boolean];                      // brief: «Готові»
  spent: number;                                  // candle marks used (may exceed the budget)
  seq: number;                                    // counts accepted intents; orders opened nodes and pins
  available: NodeId[];                            // unlocked and not opened yet, in unlock order
  opened: { id: NodeId; seq: number; spentAfter: number }[];
  fresh: NodeId[];                                // available nodes that were unlocked by the partner and not looked at yet
  tried: Record<NodeId, string[]>;                // wrong lock values already paid for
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
  | { t: 'swap' }                                   // brief: exchange the roles (clears both ready flags)
  | { t: 'ready'; on: boolean }                     // brief
  | { t: 'open'; node: NodeId; value?: string }     // play: open my available node; `value` is required for a locked node
  | { t: 'seen'; node: NodeId }                     // play: I looked at a fresh node (clears its «нове» badge)
  | { t: 'pin'; node: NodeId; on: boolean }         // play, final: my opened node to or from the notebook
  | { t: 'mark'; suspect: string; mark: Mark }      // play, final
  | { t: 'hint' }                                   // play
  | { t: 'final'; on: boolean }                     // play: vote to go to the final
  | { t: 'answer'; q: QuestionId; option: string }  // final: sets the shared answer, clears both locks
  | { t: 'lock'; on: boolean }                      // final
  | { t: 'again'; on: boolean };                    // done

export type IntentError =
  | 'bad_phase' | 'not_yours' | 'not_available' | 'already_open' | 'need_value' | 'bad_value' | 'already_tried'
  | 'not_open' | 'no_hints' | 'incomplete' | 'unknown';

/** What applyIntent tells the acting seat besides the new state. `wrong` = a paid wrong guess on a lock. */
export type IntentOutcome = { ok: true; state: GameState; wrong?: { node: NodeId; text: string } } | { ok: false; error: IntentError };

// ---------- the redacted view one seat receives ----------

export interface NodeCard {                       // an available node of MY role
  id: NodeId; place: string; title: string; cost: number; fresh: boolean;
  lock?: { kind: 'code'; prompt: string; digits: number; tried: string[] }
       | { kind: 'choice'; prompt: string; options: { id: string; text: string }[]; tried: string[] };
}
export interface OpenCard {                       // an opened node of MY role
  id: NodeId; place: string; title: string; text: string; pin: string; pinned: boolean; seq: number;
}
export interface Result {
  score: number; stars: 0 | 1 | 2 | 3; title: string;
  lines: { q: QuestionId; text: string; chosen: string; chosenText: string; correctText: string; ok: boolean; points: number; explain: string }[];
  dawnBonus: number; hintPenalty: number; overtimePenalty: number;
  minutes: number;                                // wall clock, startedAt to finishedAt, rounded up
  epilogue: { title: string; paragraphs: string[] };
  missed: { role: Role; title: string; pin: string }[];   // every node nobody opened
}
export interface GameView {
  v: 1;
  caseId: string; title: string; subtitle: string;
  phase: Phase;
  seat: Seat; role: Role;
  roles: Record<Role, { name: string; tagline: string; brief: string }>;
  intro: string[];
  ready: [boolean, boolean];
  budget: number; spent: number; clock: string;   // clock = "HH:MM" after `spent` marks
  suspects: { id: string; name: string; blurb: string; mark: Mark }[];
  places: { id: string; name: string }[];         // my role's places, case order
  available: NodeCard[];                          // my role only
  opened: OpenCard[];                             // my role only, oldest first
  partner: { opened: number; total: number };     // counts only, never titles
  mine: { opened: number; total: number };
  gifts: number;                                  // how many partner nodes my opened nodes have unlocked (count only)
  pins: { id: NodeId; role: Role; text: string; mine: boolean }[];   // both roles: this is the one deliberate leak
  hints: { text: string; level: 1 | 2 | 3 }[];
  hintNext: { cost: number } | null;              // null = nothing left
  finalVote: [boolean, boolean];
  questions: { id: QuestionId; text: string; options: { id: string; text: string }[]; points: number }[] | null;   // null before 'final'
  answers: Record<QuestionId, string | null>;
  locked: [boolean, boolean];
  again: [boolean, boolean];
  result: Result | null;                          // only in 'done'
}
