// The pure game engine (docs/PLAN.md 4). No I/O, no randomness; inputs are never mutated.
import type { CaseData, CaseNode, GameState, Intent, IntentError, IntentOutcome, Role, Seat } from '../shared/types';
import { nextHint } from './hints';

export function newGame(c: CaseData, roles: [Role, Role] = ['scout', 'scribe']): GameState {
  return {
    v: 1, caseId: c.id, phase: 'brief', roles: [roles[0], roles[1]],
    ready: [false, false], spent: 0, seq: 0, available: [], opened: [], fresh: [], tried: {}, pins: [],
    marks: Object.fromEntries(c.suspects.map((x) => [x.id, 0])),
    hints: [], finalVote: [false, false],
    answers: Object.fromEntries(c.questions.map((q) => [q.id, null])),
    locked: [false, false], again: [false, false], startedAt: null, finishedAt: null,
  };
}

const fail = (error: IntentError): IntentOutcome => ({ ok: false, error });
const node = (c: CaseData, id: string): CaseNode | undefined => c.nodes.find((n) => n.id === id);

/** Opens `n` on the (already cloned) state: pays, moves to opened, unlocks the followers. */
function openNode(c: CaseData, s: GameState, n: CaseNode): void {
  s.spent += n.cost;
  s.available = s.available.filter((id) => id !== n.id);
  s.fresh = s.fresh.filter((id) => id !== n.id);
  s.opened.push({ id: n.id, seq: s.seq, spentAfter: s.spent });
  for (const id of n.unlocks) {
    if (s.available.includes(id) || s.opened.some((o) => o.id === id)) continue;
    s.available.push(id);
    if (node(c, id)?.role !== n.role) s.fresh.push(id);
  }
}

function startGame(c: CaseData, s: GameState, now: number): void {
  s.phase = 'play';
  s.startedAt = now;
  for (const n of c.nodes) if (n.auto) openNode(c, s, n);
  for (const n of c.nodes) {
    if (n.start && !s.available.includes(n.id) && !s.opened.some((o) => o.id === n.id)) s.available.push(n.id);
  }
}

/** Lock rules (2.3). Returns an error, or sets `wrong` and returns 'wrong' when a paid wrong guess was made, or null when the value is right. */
function checkLock(n: CaseNode, s: GameState, value: string | undefined): IntentError | 'wrong' | null {
  const lock = n.lock;
  if (!lock) return null;
  if (value === undefined || value === '') return 'need_value';
  if (lock.kind === 'code' ? !new RegExp(`^\\d{${lock.digits}}$`).test(value) : !lock.options.some((o) => o.id === value)) return 'bad_value';
  if ((s.tried[n.id] ?? []).includes(value)) return 'already_tried';
  if (value === lock.answer) return null;
  s.spent += lock.wrongCost;
  s.tried[n.id] = [...(s.tried[n.id] ?? []), value];
  return 'wrong';
}

export function applyIntent(c: CaseData, state: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  const s: GameState = structuredClone(state);
  const me = s.roles[seat];
  let wrong: { node: string; text: string } | undefined;
  const phase = s.phase;
  const need = (...ok: GameState['phase'][]) => ok.includes(phase);

  switch (intent.t) {
    case 'swap':
      if (!need('brief')) return fail('bad_phase');
      s.roles = [s.roles[1], s.roles[0]];
      s.ready = [false, false];
      break;
    case 'ready':
      if (!need('brief')) return fail('bad_phase');
      s.ready[seat] = intent.on;
      s.seq += 1;
      if (s.ready[0] && s.ready[1]) startGame(c, s, now);
      return { ok: true, state: s };
    case 'open': {
      if (!need('play')) return fail('bad_phase');
      const n = node(c, intent.node);
      if (!n || n.role !== me) return fail('not_yours');
      if (s.opened.some((o) => o.id === n.id)) return fail('already_open');
      if (!s.available.includes(n.id)) return fail('not_available');
      const r = checkLock(n, s, intent.value);
      if (r === 'wrong') {
        s.seq += 1;
        wrong = { node: n.id, text: n.lock!.wrongText };
        return { ok: true, state: s, wrong };
      }
      if (r) return fail(r);
      s.seq += 1;
      openNode(c, s, n);
      return { ok: true, state: s };
    }
    case 'seen':
      if (!need('play')) return fail('bad_phase');
      s.fresh = s.fresh.filter((id) => id !== intent.node);
      break;
    case 'pin': {
      if (!need('play', 'final')) return fail('bad_phase');
      const n = node(c, intent.node);
      if (!n || n.role !== me || !s.opened.some((o) => o.id === n.id)) return fail('not_open');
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
      s.finalVote[seat] = intent.on;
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
      s.locked[seat] = intent.on;
      if (s.locked[0] && s.locked[1]) { s.phase = 'done'; s.finishedAt = now; }
      break;
    case 'again':
      if (!need('done')) return fail('bad_phase');
      s.again[seat] = intent.on;
      s.seq += 1;
      if (s.again[0] && s.again[1]) return { ok: true, state: newGame(c, [s.roles[1], s.roles[0]]) };
      return { ok: true, state: s };
    default:
      return fail('unknown');
  }
  s.seq += 1;
  return { ok: true, state: s };
}
