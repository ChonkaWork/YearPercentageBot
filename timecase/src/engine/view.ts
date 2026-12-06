// Redaction: everything a phone may know (docs/PLAN.md 7). Built field by field, never by copying case objects.
import type { CaseData, CaseDoc, CaseDocBlock, CaseNode, DocBlock, DocView, GameState, GameView, OpenNode, Seat, Side } from '../shared/types.ts';
import { availableNodes } from './engine.ts';
import { flagsOf, holds } from './flags.ts';
import { nextHint } from './hints.ts';
import { nextLabCost, penalties, resultOf } from './score.ts';

function resolveBlocks(bs: CaseDocBlock[], flags: Set<string>): DocBlock[] {
  const out: DocBlock[] = [];
  for (const b of bs) {
    if (!holds(b.when, flags)) continue;
    const { when: _when, ...rest } = b;
    void _when;
    if (rest.k === 'cols') out.push({ k: 'cols', cols: rest.cols.map((col) => resolveBlocks(col, flags)) });
    else out.push(structuredClone(rest) as DocBlock);
  }
  return out;
}

/** The document as it is now: blocks whose `when` fails are dropped, every `when` is stripped. */
export function resolveDoc(doc: CaseDoc, flags: Set<string>): DocView {
  return { paper: doc.paper, blocks: resolveBlocks(doc.blocks, flags) };
}

/** A short deterministic hash (FNV-1a) of what the player reads; changes when history changed the document. */
export function revOf(text: string, doc: DocView | null): string {
  const str = `${text}\u0000${doc ? JSON.stringify(doc) : ''}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

function openNode(n: CaseNode, seq: number, pinned: boolean, flags: Set<string>): OpenNode {
  const doc = n.doc ? resolveDoc(n.doc, flags) : null;
  return { id: n.id, kind: n.kind, at: n.at, title: n.title, text: n.text, doc, pin: n.pin, pinned, seq, rev: revOf(n.text, doc) };
}

export function viewFor(c: CaseData, s: GameState, seat: Seat): GameView {
  const side: Side = s.sides[seat];
  const other: Side = side === 'past' ? 'present' : 'past';
  const flags = flagsOf(s);
  const byId = new Map(c.nodes.map((n) => [n.id, n]));
  const pinned = new Set(s.pins.map((p) => p.id));
  const mine = [...s.opened].sort((a, b) => a.seq - b.seq).flatMap((o) => {
    const n = byId.get(o.id)!;
    return n.side === side ? [openNode(n, o.seq, pinned.has(n.id), flags)] : [];
  });
  const sideTotal = (x: Side): number => c.nodes.filter((n) => n.side === x).length;
  const k = c.clock;
  const hint = s.phase === 'play' ? nextHint(c, s) : null;
  const done = s.phase === 'done';
  const myDrawer = s.drawer[side];
  const present = side === 'present';
  const item = myDrawer && s.stash ? c.items.find((i) => i.id === s.stash) : undefined;
  const pen = penalties(c, s);
  const trayOpen = !present && s.opened.some((o) => o.id === 'p_tray');
  return {
    v: 1, caseId: s.caseId, title: c.title, subtitle: c.subtitle, phase: s.phase, seat, side,
    sides: { past: { ...c.sides.past }, present: { ...c.sides.present } },
    intro: [...c.intro], ready: [s.ready[0], s.ready[1]], synced: s.synced,
    suspects: c.suspects.map((x) => ({ id: x.id, name: x.name, blurb: x.blurb, mark: s.marks[x.id] ?? 0 })),
    spots: c.spots.filter((x) => x.side === side).map((x) => ({ id: x.id, name: x.name })),
    available: availableNodes(c, s, side).map((n) => ({ id: n.id, kind: n.kind, at: n.at, title: n.title })),
    opened: mine,
    mine: { opened: mine.length, total: sideTotal(side) },
    partner: { opened: s.opened.filter((o) => byId.get(o.id)!.side === other).length, total: sideTotal(other) },
    clock: {
      side, hands: { h: s.hands.h, m: s.hands.m }, canSetHands: !present && s.phase === 'play',
      signs: k.signs.map((sg, i) => (present && !k.legiblePresent.includes(i + 1) ? null : sg)),
      rosettes: k.rosettes.map((r) => (present ? null : r)),
      pressed: s.rosettes[side].length,
      drawer: myDrawer ? 'unlocked' : 'locked',
      drawerItem: item ? { id: item.id, name: item.name } : null,
      keyInDrawer: !present && myDrawer && !s.opened.some((o) => o.id === 'p_drawer'),
      backDoor: present ? 'key' : 'locked',
      bFlap: present && s.bOpen ? 'open' : 'shut',
      inscriptions: { maker: k.inscriptions[side].maker, under: [...k.inscriptions[side].under], plate: [...k.inscriptions[side].plate] },
    },
    tray: trayOpen ? c.items.map((i) => ({ id: i.id, name: i.name, stashed: s.stash === i.id })) : null,
    canStash: !present && s.drawer.past && s.phase === 'play',
    lab: present ? { canSend: s.phase === 'play' && s.drawer.present && s.stash !== null && !s.labs.includes(s.stash), done: [...s.labs], nextCost: nextLabCost(c, s) } : null,
    index: present && s.synced ? { prompt: c.index.prompt, digits: c.index.digits, tried: [...s.tried], found: [...s.found] } : null,
    penalties: { wrong: pen.wrong, lab: pen.lab, hints: pen.hints },
    pins: [...s.pins].sort((a, b) => a.seq - b.seq).map((p) => {
      const n = byId.get(p.id)!;
      return { id: n.id, side: n.side, text: n.pin, mine: n.side === side };
    }),
    hints: s.hints.map((h) => ({ text: c.milestones.find((m) => m.id === h.milestone)!.hints[h.level - 1], level: h.level })),
    hintNext: hint ? { cost: hint.cost } : null,
    finalVote: [s.finalVote[0], s.finalVote[1]],
    questions: s.phase === 'final' || done
      ? c.questions.map((q) => ({ id: q.id, text: q.text, points: q.points, options: q.options.map((o) => ({ id: o.id, text: o.text })) }))
      : null,
    answers: { ...s.answers },
    locked: [s.locked[0], s.locked[1]], again: [s.again[0], s.again[1]],
    result: done ? resultOf(c, s) : null,
  };
}
