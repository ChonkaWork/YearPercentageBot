// The pure game engine (docs/PLAN.md 2 and 6). No I/O, no randomness, no clock except the `now` argument; inputs are never mutated.
import type { CaseData, CaseNode, GameState, Intent, IntentError, IntentOutcome, Note, Seat, Side } from '../shared/types.ts';
import { flagsOf, holds } from './flags.ts';
import { nextHint } from './hints.ts';

export { flagsOf, holds };

export function newGame(c: CaseData, sides: [Side, Side] = ['past', 'present']): GameState {
  return {
    v: 1, caseId: c.id, phase: 'brief', sides: [sides[0], sides[1]], ready: [false, false], seq: 0, opened: [],
    hands: { ...c.clock.start }, synced: false, rosettes: { past: [], present: [] }, drawer: { past: false, present: false },
    stash: null, bOpen: false, labs: [], found: [], tried: [], wrongSeq: 0, pins: [],
    marks: Object.fromEntries(c.suspects.map((x) => [x.id, 0 as const])),
    hints: [], finalVote: [false, false],
    answers: Object.fromEntries(c.questions.map((q) => [q.id, null])),
    locked: [false, false], again: [false, false], startedAt: null, finishedAt: null,
  };
}

const fail = (error: IntentError): IntentOutcome => ({ ok: false, error });
export const nodeOf = (c: CaseData, id: string): CaseNode | undefined => c.nodes.find((n) => n.id === id);
const isOpened = (s: GameState, id: string): boolean => s.opened.some((o) => o.id === id);

/** Nodes of `side` that can be opened now (their condition holds and they are not opened yet), in case order. */
export function availableNodes(c: CaseData, s: GameState, side: Side): CaseNode[] {
  if (s.phase !== 'play') return [];
  const flags = flagsOf(s);
  return c.nodes.filter((n) => n.side === side && !isOpened(s, n.id) && holds(n.when, flags));
}

function start(c: CaseData, s: GameState, now: number): void {
  s.phase = 'play';
  s.startedAt = now;
  for (const n of c.nodes) if (n.auto) s.opened.push({ id: n.id, seq: s.seq });
}

const validHands = (h: unknown, m: unknown): boolean =>
  Number.isInteger(h) && Number.isInteger(m) && (h as number) >= 1 && (h as number) <= 12 && (m as number) >= 0 && (m as number) <= 55 && (m as number) % 5 === 0;

export function applyIntent(c: CaseData, state: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  const s: GameState = structuredClone(state);
  const side = s.sides[seat];
  const phase = s.phase;
  const need = (...ok: GameState['phase'][]): boolean => ok.includes(phase);
  let note: Note | undefined;

  switch (intent.t) {
    case 'swap':
      if (!need('brief')) return fail('bad_phase');
      s.sides = [s.sides[1], s.sides[0]];
      s.ready = [false, false];
      break;
    case 'ready':
      if (!need('brief')) return fail('bad_phase');
      s.ready[seat] = !!intent.on;
      s.seq += 1;
      if (s.ready[0] && s.ready[1]) start(c, s, now);
      return { ok: true, state: s };
    case 'open': {
      if (!need('play')) return fail('bad_phase');
      const n = nodeOf(c, intent.node);
      if (!n || n.side !== side) return fail('not_yours');
      if (isOpened(s, n.id)) return fail('already_open');
      if (!holds(n.when, flagsOf(s))) return fail('not_available');
      s.opened.push({ id: n.id, seq: s.seq + 1 });
      break;
    }
    case 'hands': {
      if (!need('play')) return fail('bad_phase');
      if (side !== 'past') return fail('not_yours');
      if (!validHands(intent.h, intent.m)) return fail('bad_value');
      if (s.hands.h === intent.h && s.hands.m === intent.m) return fail('same');
      s.hands = { h: intent.h, m: intent.m };
      s.synced = true;
      if (!s.bOpen && s.hands.h === c.clock.target.h && s.hands.m === c.clock.target.m) { s.bOpen = true; note = { k: 'click' }; }
      break;
    }
    case 'rosette': {
      if (!need('play')) return fail('bad_phase');
      if (!s.synced) return fail('not_available');
      if (!Number.isInteger(intent.i) || intent.i < 0 || intent.i > 3) return fail('bad_value');
      if (s.drawer[side]) return fail('already_done');
      const buf = [...s.rosettes[side], intent.i];
      if (buf.length < 4) { s.rosettes[side] = buf; break; }
      s.rosettes[side] = [];
      if (buf.every((p, k) => p === c.clock.order[k])) { s.drawer[side] = true; note = { k: 'drawer' }; }
      else { s.wrongSeq += 1; note = { k: 'seq_wrong' }; }
      break;
    }
    case 'stash': {
      if (!need('play')) return fail('bad_phase');
      if (side !== 'past') return fail('not_yours');
      if (!s.drawer.past) return fail('locked');
      if (intent.item !== null && !c.items.some((i) => i.id === intent.item)) return fail('bad_value');
      if (s.stash === intent.item) return fail('same');
      s.stash = intent.item;
      break;
    }
    case 'lab': {
      if (!need('play')) return fail('bad_phase');
      if (side !== 'present') return fail('not_yours');
      if (!s.drawer.present) return fail('locked');
      if (s.stash === null) return fail('empty');
      if (s.labs.includes(s.stash)) return fail('already_done');
      const item = c.items.find((i) => i.id === s.stash)!;
      s.labs.push(item.id);
      note = { k: 'lab_done', node: item.labNode };
      break;
    }
    case 'index': {
      if (!need('play')) return fail('bad_phase');
      if (side !== 'present') return fail('not_yours');
      if (!s.synced) return fail('not_available');
      if (typeof intent.code !== 'string' || !new RegExp(`^\\d{${c.index.digits}}$`).test(intent.code)) return fail('bad_value');
      if (s.found.includes(intent.code) || s.tried.includes(intent.code)) return fail('already_tried');
      if (intent.code in c.index.codes) { s.found.push(intent.code); note = { k: 'code_found', node: c.index.codes[intent.code] }; }
      else { s.tried.push(intent.code); note = { k: 'code_wrong', text: c.index.wrongText }; }
      break;
    }
    case 'pin': {
      if (!need('play', 'final')) return fail('bad_phase');
      const n = nodeOf(c, intent.node);
      if (!n || n.side !== side || !isOpened(s, n.id)) return fail('not_open');
      s.pins = s.pins.filter((p) => p.id !== n.id);
      if (intent.on) s.pins.push({ id: n.id, seq: s.seq + 1 });
      break;
    }
    case 'mark':
      if (!need('play', 'final')) return fail('bad_phase');
      if (!c.suspects.some((x) => x.id === intent.suspect) || ![0, 1, 2].includes(intent.mark)) return fail('unknown');
      s.marks[intent.suspect] = intent.mark;
      break;
    case 'hint': {
      if (!need('play')) return fail('bad_phase');
      const h = nextHint(c, s);
      if (!h) return fail('no_hints');
      s.hints.push({ milestone: h.milestone, level: h.level });
      break;
    }
    case 'final':
      if (!need('play')) return fail('bad_phase');
      s.finalVote[seat] = !!intent.on;
      if (s.finalVote[0] && s.finalVote[1]) {
        s.phase = 'final';
        s.answers = Object.fromEntries(c.questions.map((q) => [q.id, null]));
        s.locked = [false, false];
      }
      break;
    case 'answer': {
      if (!need('final')) return fail('bad_phase');
      const q = c.questions.find((x) => x.id === intent.q);
      if (!q || !q.options.some((o) => o.id === intent.option)) return fail('unknown');
      s.answers[q.id] = intent.option;
      s.locked = [false, false];
      break;
    }
    case 'lock':
      if (!need('final')) return fail('bad_phase');
      if (intent.on && Object.values(s.answers).some((a) => a === null)) return fail('incomplete');
      s.locked[seat] = !!intent.on;
      if (s.locked[0] && s.locked[1]) { s.phase = 'done'; s.finishedAt = now; }
      break;
    case 'again':
      if (!need('done')) return fail('bad_phase');
      s.again[seat] = !!intent.on;
      if (s.again[0] && s.again[1]) return { ok: true, state: newGame(c, [s.sides[1], s.sides[0]]) };
      s.seq += 1;
      return { ok: true, state: s };
    default:
      return fail('unknown');
  }
  s.seq += 1;
  return note ? { ok: true, state: s, note } : { ok: true, state: s };
}
