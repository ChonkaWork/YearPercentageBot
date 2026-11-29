// Redaction: everything a phone may know (docs/PLAN.md 5). Built field by field, never by copying case objects.
import type { CaseData, CaseNode, GameState, GameView, NodeCard, OpenCard, Seat } from '../shared/types';
import { nextHint } from './hints';
import { resultOf } from './score';

/** "HH:MM" after `spent` marks. */
export function clockAfter(c: CaseData, spent: number): string {
  const [h, m] = c.startClock.split(':').map(Number);
  const total = (h * 60 + m + spent * c.minutesPerMark) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function card(n: CaseNode, s: GameState): NodeCard {
  const tried = s.tried[n.id] ?? [];
  const out: NodeCard = { id: n.id, place: n.place, title: n.title, cost: n.cost, fresh: s.fresh.includes(n.id) };
  const l = n.lock;
  if (l?.kind === 'code') out.lock = { kind: 'code', prompt: l.prompt, digits: l.digits, tried: [...tried] };
  if (l?.kind === 'choice') out.lock = { kind: 'choice', prompt: l.prompt, options: l.options.map((o) => ({ id: o.id, text: o.text })), tried: [...tried] };
  return out;
}

export function viewFor(c: CaseData, s: GameState, seat: Seat): GameView {
  const role = s.roles[seat];
  const byId = new Map(c.nodes.map((n) => [n.id, n]));
  const mineAll = c.nodes.filter((n) => n.role === role);
  const openedIds = new Set(s.opened.map((o) => o.id));
  const pinnedIds = new Set(s.pins.map((p) => p.id));
  const sortedOpened = [...s.opened].sort((a, b) => a.seq - b.seq || 0);
  const mineOpened: OpenCard[] = sortedOpened.flatMap((o) => {
    const n = byId.get(o.id)!;
    return n.role === role ? [{ id: n.id, place: n.place, title: n.title, text: n.text, pin: n.pin, pinned: pinnedIds.has(n.id), seq: o.seq }] : [];
  });
  const giftIds = new Set(mineAll.filter((n) => openedIds.has(n.id)).flatMap((n) => n.unlocks).filter((id) => byId.get(id)!.role !== role));
  const hint = nextHint(c, s);
  const done = s.phase === 'done';
  return {
    v: 1, caseId: s.caseId, title: c.title, subtitle: c.subtitle, phase: s.phase, seat, role,
    roles: c.roles, intro: c.intro, ready: [...s.ready],
    budget: c.budget, spent: s.spent, clock: clockAfter(c, s.spent),
    suspects: c.suspects.map((x) => ({ id: x.id, name: x.name, blurb: x.blurb, mark: s.marks[x.id] ?? 0 })),
    places: c.places.filter((p) => p.role === role).map((p) => ({ id: p.id, name: p.name })),
    available: s.available.filter((id) => byId.get(id)!.role === role).map((id) => card(byId.get(id)!, s)),
    opened: mineOpened,
    partner: { opened: s.opened.filter((o) => byId.get(o.id)!.role !== role).length, total: c.nodes.length - mineAll.length },
    mine: { opened: mineOpened.length, total: mineAll.length },
    gifts: giftIds.size,
    pins: [...s.pins].sort((a, b) => a.seq - b.seq).map((p) => {
      const n = byId.get(p.id)!;
      return { id: n.id, role: n.role, text: n.pin, mine: n.role === role };
    }),
    hints: s.hints.map((h) => ({ text: c.milestones.find((m) => m.id === h.milestone)!.hints[h.level - 1], level: h.level })),
    hintNext: hint ? { cost: hint.cost } : null,
    finalVote: [...s.finalVote],
    questions: s.phase === 'final' || done
      ? c.questions.map((q) => ({ id: q.id, text: q.text, points: q.points, options: q.options.map((o) => ({ id: o.id, text: o.text })) }))
      : null,
    answers: { ...s.answers },
    locked: [...s.locked], again: [...s.again],
    result: done ? resultOf(c, s) : null,
  } as GameView;
}
