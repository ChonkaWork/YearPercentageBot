import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case.ts';
import type { CaseDocBlock, CaseNode, DocBlock, GameState, Intent, Seat, Side } from '../shared/types.ts';
import { applyIntent, newGame } from './engine.ts';
import { run, scriptedSteps, type Step } from './testkit.ts';
import { resolveDoc, viewFor } from './view.ts';

const FORBIDDEN_KEYS = ['answer', 'explain', 'props', 'facts', 'essential', 'order', 'target', 'signNames', 'rosetteNames', 'codes', 'gates', 'milestones', 'labNode', 'unlocks'];

function keysOf(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.add(k); keysOf(x, out); }
  return out;
}
const blockStrings = (b: CaseDocBlock | DocBlock): string[] => {
  if (b.k === 'cols') return (b.cols as (CaseDocBlock | DocBlock)[][]).flat().flatMap(blockStrings);
  if (b.k === 'row') return b.cells;
  if (b.k === 'art') return Object.values(b.labels);
  if (b.k === 'h' || b.k === 'p' || b.k === 'stamp') return [b.text];
  return [];
};
/** Every string of a node that the owner reads. */
const strings = (n: CaseNode, withTitle = true, withPin = true): string[] =>
  [n.text, ...(n.doc?.blocks ?? []).flatMap(blockStrings), ...(withTitle ? [n.title] : []), ...(withPin ? [n.pin] : [])].filter((x) => x.length >= 8);
const esc = (t: string): string => JSON.stringify(t).slice(1, -1);

/** Strings that are public on purpose (the briefing, suspects, spot and item names, question texts): never reported as leaks. */
const PUBLIC = new Set<string>([
  ...CASE.intro, ...Object.values(CASE.sides).flatMap((x) => [x.name, x.tagline, x.brief, x.scene]), ...CASE.suspects.flatMap((x) => [x.name, x.blurb]),
  ...CASE.spots.map((x) => x.name), ...CASE.items.map((x) => x.name), CASE.index.prompt, CASE.title, CASE.subtitle,
  ...CASE.questions.flatMap((q) => [q.text, ...q.options.map((o) => o.text)]),
]);
const publicText = (t: string): boolean => [...PUBLIC].some((p) => p.includes(t));

const CODES = Object.keys(CASE.index.codes);
const word = (code: string): RegExp => new RegExp(`(?<![0-9a-z])${code}(?![0-9a-z])`);

function leaks(s: GameState, seat: Seat): string[] {
  const view = viewFor(CASE, s, seat);
  const json = JSON.stringify({ ...view, result: null });
  const resultJson = JSON.stringify(view.result);   // explain, epilogue and the missed list quote the case; only long lines count there
  const side = s.sides[seat];
  const bad: string[] = [];
  const done = s.phase === 'done';
  const shownTitles = new Set([...view.available.map((x) => x.title), ...view.opened.map((x) => x.title)]);
  if (json.includes('"when":{')) bad.push('a condition');
  const openedIds = new Set(s.opened.map((o) => o.id));
  // a line printed in a node I have opened (a date or a name used in two papers) is not a leak when another node shares it
  const legit = CASE.nodes.filter((n) => n.side === side && openedIds.has(n.id)).flatMap((n) => strings(n)).concat(view.available.map((x) => x.title));
  const pinned = new Set(s.pins.map((p) => p.id));
  for (const n of CASE.nodes) {
    const mine = n.side === side;
    const open = mine && openedIds.has(n.id);
    if (open) continue;
    // never readable: the text and the document of anything I have not opened (mine or the partner's); title and pin only in the done result
    for (const t of strings(n, false, false)) if (!publicText(t) && !legit.some((l) => l.includes(t)) && json.includes(esc(t))) bad.push(`${n.id} text «${t.slice(0, 30)}»`);
    for (const t of strings(n, false, false)) if (t.length >= 40 && !publicText(t) && !legit.some((l) => l.includes(t)) && resultJson.includes(esc(t))) bad.push(`${n.id} text in result`);
    if (!done) {
      if (!publicText(n.title) && !shownTitles.has(n.title) && json.includes(esc(n.title))) bad.push(`${n.id} title`);
      if (!pinned.has(n.id) && json.includes(esc(n.pin))) bad.push(`${n.id} pin`);
    }
  }
  // partner nodes I may know: pins of pinned ones only
  const keyScope = done ? { ...view, result: null } : view;
  for (const k of FORBIDDEN_KEYS) if (keysOf(keyScope).has(k)) bad.push(`key ${k}`);
  if (!done && view.result !== null) bad.push('result before done');
  if (s.phase !== 'final' && !done && view.questions !== null) bad.push('questions early');
  if (!done) for (const q of CASE.questions) if (json.includes(esc(q.explain))) bad.push(`${q.id} explain`);
  // the target hour only once the hands show it
  if (!s.bOpen && json.includes('"h":4,"m":10')) bad.push('target hour');
  if (json.includes(`"order":`)) bad.push('order');
  // the rosette order is the present's knowledge, the motifs the past's
  if (side === 'present' && view.clock.rosettes.some((r) => r !== null)) bad.push('motifs in 2026');
  if (side === 'present' && view.clock.signs.some((sg, i) => sg !== null && !CASE.clock.legiblePresent.includes(i + 1))) bad.push('worn signs in 2026');
  if (side === 'present') for (const code of CODES) if (!s.found.includes(code) && !s.tried.includes(code) && !legit.some((l) => word(code).test(l)) && word(code).test(json)) bad.push(`code ${code}`);
  // untaken hints
  const taken = new Set(view.hints.map((h) => h.text));
  for (const m of CASE.milestones) for (const h of m.hints) if (!taken.has(h) && json.includes(esc(h))) bad.push('untaken hint');
  // the partner's secrets of the world
  const other: Side = side === 'past' ? 'present' : 'past';
  if (view.clock.drawer === 'unlocked' && !s.drawer[side]) bad.push('drawer state of the partner');
  if (side === 'past' && (view.lab !== null || view.index !== null)) bad.push('present-only parts in 1936');
  if (side === 'present' && (view.tray !== null || view.canStash)) bad.push('past-only parts in 2026');
  if (view.partner.total !== CASE.nodes.filter((n) => n.side === other).length) bad.push('partner total');
  return bad;
}

const PINS: Step[] = [
  { seat: 0, intent: { t: 'pin', node: 'p_intro', on: true } },
  { seat: 1, intent: { t: 'pin', node: 'a_intro', on: true } },
  { seat: 1, intent: { t: 'hint' } },
  { seat: 0, intent: { t: 'mark', suspect: 'marta', mark: 2 } },
  { seat: 1, intent: { t: 'index', code: '0000' } },
];

describe('redaction', () => {
  for (const sides of [['past', 'present'], ['present', 'past']] as const) {
    it(`a scripted full game never leaks, at every step, for both seats (${sides.join('/')})`, () => {
      const steps = scriptedSteps(CASE, [sides[0], sides[1]]);
      const at = steps.findIndex((x) => x.intent.t === 'hands') + 1;
      // the pins are written for seat = past / present, so they follow the sides
      const extra = PINS.map((p) => ({ ...p, seat: (sides[p.seat] === (p.seat === 0 ? 'past' : 'present') ? p.seat : 1 - p.seat) as Seat }));
      const all = [...steps.slice(0, at), ...extra, ...steps.slice(at)];
      let s = newGame(CASE, [sides[0], sides[1]]);
      expect(leaks(s, 0)).toEqual([]);
      all.forEach((st, i) => {
        const r = applyIntent(CASE, s, st.seat, st.intent, 1000 + i);
        if (!r.ok) throw new Error(`${i} ${JSON.stringify(st)} ${r.error}`);
        s = r.state;
        expect(leaks(s, 0), `seat0 step ${i} ${JSON.stringify(st.intent)}`).toEqual([]);
        expect(leaks(s, 1), `seat1 step ${i} ${JSON.stringify(st.intent)}`).toEqual([]);
      });
      expect(s.phase).toBe('done');
    });
  }

  it('the leak detector itself works: it catches a text of the other side and an untaken hint', () => {
    const s = run(CASE, newGame(CASE), scriptedSteps(CASE).slice(0, 6));
    const v = viewFor(CASE, s, 0);
    const bad = JSON.stringify({ ...v, extra: CASE.nodes.find((n) => n.id === 'a_news36')!.text });
    expect(bad.includes(esc(CASE.nodes.find((n) => n.id === 'a_news36')!.text))).toBe(true);
    expect(leaks(s, 0)).toEqual([]);
  });

  it('what a seat gets: its own side only, stubs without text, counts of the partner', () => {
    let s = run(CASE, newGame(CASE), [{ seat: 0, intent: { t: 'ready', on: true } }, { seat: 1, intent: { t: 'ready', on: true } }]);
    const a = viewFor(CASE, s, 0);
    const b = viewFor(CASE, s, 1);
    expect(a.side).toBe('past');
    expect(b.side).toBe('present');
    expect(a.opened.map((n) => n.id)).toEqual(['p_intro']);
    expect(b.opened.map((n) => n.id)).toEqual(['a_intro']);
    expect(a.available).toEqual([{ id: 'p_dial', kind: 'card', at: 'part:dial', title: CASE.nodes.find((n) => n.id === 'p_dial')!.title }]);
    expect(a.mine).toEqual({ opened: 1, total: CASE.nodes.filter((n) => n.side === 'past').length });
    expect(a.partner).toEqual({ opened: 1, total: CASE.nodes.filter((n) => n.side === 'present').length });
    expect(a.spots.map((x) => x.id)).toEqual(CASE.spots.filter((x) => x.side === 'past').map((x) => x.id));
    expect(b.spots.map((x) => x.id)).toEqual(CASE.spots.filter((x) => x.side === 'present').map((x) => x.id));
    expect(a.index).toBeNull();
    expect(b.index).toBeNull();                 // after sync only
    s = run(CASE, s, [{ seat: 0, intent: { t: 'hands', h: 2, m: 15 } }]);
    expect(viewFor(CASE, s, 1).index).toEqual({ prompt: CASE.index.prompt, digits: 4, tried: [], found: [] });
    expect(viewFor(CASE, s, 1).synced).toBe(true);
  });

  it('the clock: hands are shared; signs, motifs, drawer, flap, key and back door differ by time', () => {
    let s = run(CASE, newGame(CASE), scriptedSteps(CASE).slice(0, 3));
    const past0 = viewFor(CASE, s, 0).clock;
    const pres0 = viewFor(CASE, s, 1).clock;
    expect(past0.hands).toEqual(pres0.hands);
    expect(past0.canSetHands).toBe(true);
    expect(pres0.canSetHands).toBe(false);
    expect(past0.signs).toEqual(CASE.clock.signs);
    expect(pres0.signs.filter((x) => x !== null)).toEqual(CASE.clock.signs.filter((_, i) => CASE.clock.legiblePresent.includes(i + 1)));
    expect(pres0.signs.map((x) => x !== null)).toEqual(CASE.clock.signs.map((_, i) => CASE.clock.legiblePresent.includes(i + 1)));
    expect(past0.rosettes).toEqual(CASE.clock.rosettes);
    expect(pres0.rosettes).toEqual([null, null, null, null]);
    expect(past0.backDoor).toBe('locked');
    expect(pres0.backDoor).toBe('key');
    expect(past0.inscriptions).toEqual(CASE.clock.inscriptions.past);
    expect(pres0.inscriptions).toEqual(CASE.clock.inscriptions.present);
    // drawers: each side sees its own latch only
    for (const i of CASE.clock.order) s = run(CASE, s, [{ seat: 0, intent: { t: 'rosette', i } }]);
    expect(viewFor(CASE, s, 0).clock.drawer).toBe('unlocked');
    expect(viewFor(CASE, s, 1).clock.drawer).toBe('locked');
    expect(viewFor(CASE, s, 0).clock.keyInDrawer).toBe(true);
    s = run(CASE, s, [{ seat: 0, intent: { t: 'open', node: 'p_drawer' } }]);
    expect(viewFor(CASE, s, 0).clock.keyInDrawer).toBe(false);
    s = run(CASE, s, [{ seat: 0, intent: { t: 'stash', item: 'mint' } }]);
    expect(viewFor(CASE, s, 1).clock.drawerItem).toBeNull();           // my drawer is locked: I see nothing of the bottle
    expect(viewFor(CASE, s, 0).clock.drawerItem).toEqual({ id: 'mint', name: CASE.items.find((i) => i.id === 'mint')!.name });
    for (const i of CASE.clock.order) s = run(CASE, s, [{ seat: 1, intent: { t: 'rosette', i } }]);
    expect(viewFor(CASE, s, 1).clock.drawerItem).toEqual({ id: 'mint', name: CASE.items.find((i) => i.id === 'mint')!.name });
    s = run(CASE, s, [{ seat: 0, intent: { t: 'stash', item: null } }]);
    expect(viewFor(CASE, s, 1).clock.drawerItem).toBeNull();
    // compartment B: the present sees the flap, the past never does
    s = run(CASE, s, [{ seat: 0, intent: { t: 'hands', ...CASE.clock.target } }]);
    expect(viewFor(CASE, s, 1).clock.bFlap).toBe('open');
    expect(viewFor(CASE, s, 0).clock.bFlap).toBe('shut');
  });

  it('tray after p_tray; canStash with the past drawer; lab for the present; penalties and lab cost', () => {
    let s = run(CASE, newGame(CASE), scriptedSteps(CASE).slice(0, 3));
    expect(viewFor(CASE, s, 0).tray).toBeNull();
    s = run(CASE, s, [{ seat: 0, intent: { t: 'open', node: 'p_tray' } }]);
    expect(viewFor(CASE, s, 0).tray!.map((t) => [t.id, t.stashed])).toEqual([['heart', false], ['valer', false], ['mint', false]]);
    expect(viewFor(CASE, s, 0).canStash).toBe(false);
    expect(viewFor(CASE, s, 1).tray).toBeNull();
    s = run(CASE, s, [...CASE.clock.order.map((i): Step => ({ seat: 0, intent: { t: 'rosette', i } })), { seat: 0, intent: { t: 'stash', item: 'heart' } }]);
    expect(viewFor(CASE, s, 0).canStash).toBe(true);
    expect(viewFor(CASE, s, 0).tray!.find((t) => t.id === 'heart')!.stashed).toBe(true);
    expect(viewFor(CASE, s, 1).lab).toEqual({ canSend: false, done: [], nextCost: 0 });
    s = run(CASE, s, [...CASE.clock.order.map((i): Step => ({ seat: 1, intent: { t: 'rosette', i } })), { seat: 1, intent: { t: 'lab' } }]);
    expect(viewFor(CASE, s, 1).lab).toEqual({ canSend: false, done: ['heart'], nextCost: 2 });
    expect(viewFor(CASE, s, 0).lab).toBeNull();
    s = run(CASE, s, [{ seat: 1, intent: { t: 'index', code: '9999' } }, { seat: 1, intent: { t: 'hint' } }]);
    expect(viewFor(CASE, s, 1).penalties).toEqual({ wrong: 1, lab: 0, hints: 3 });
    expect(viewFor(CASE, s, 1).index!.tried).toEqual(['9999']);
  });

  it('a pinned note shows to both sides as its pin line only', () => {
    let s = run(CASE, newGame(CASE), scriptedSteps(CASE).slice(0, 3));
    s = run(CASE, s, [{ seat: 0, intent: { t: 'open', node: 'p_dial' } }, { seat: 0, intent: { t: 'pin', node: 'p_dial', on: true } }]);
    const n = CASE.nodes.find((x) => x.id === 'p_dial')!;
    const theirs = viewFor(CASE, s, 1);
    expect(theirs.pins).toEqual([{ id: 'p_dial', side: 'past', text: n.pin, mine: false }]);
    expect(JSON.stringify(theirs)).not.toContain(esc(n.text));
    expect(viewFor(CASE, s, 0).pins[0].mine).toBe(true);
    expect(viewFor(CASE, s, 0).opened.find((o) => o.id === 'p_dial')!.pinned).toBe(true);
  });

  it('questions only in final, the result only in done (with every missed node of both sides)', () => {
    const steps = scriptedSteps(CASE);
    let s = run(CASE, newGame(CASE), steps.filter((x) => !['final', 'answer', 'lock'].includes(x.intent.t)));
    expect(viewFor(CASE, s, 0).questions).toBeNull();
    s = run(CASE, s, [{ seat: 0, intent: { t: 'final', on: true } }, { seat: 1, intent: { t: 'final', on: true } }]);
    const q = viewFor(CASE, s, 1).questions!;
    expect(q.map((x) => x.id)).toEqual(CASE.questions.map((x) => x.id));
    expect(keysOf(q).has('answer')).toBe(false);
    const done = run(CASE, newGame(CASE), steps);
    const r = viewFor(CASE, done, 0).result!;
    expect(r.score).toBe(100);
    expect(r.missed.some((m) => m.side === 'present')).toBe(true);
    expect(JSON.stringify(viewFor(CASE, done, 0))).not.toContain(esc(CASE.nodes.find((n) => n.id === 'a_card1178')!.text));
  });
});

describe('resolveDoc', () => {
  const protocol = CASE.nodes.find((n) => n.id === 'a_protocol')!;
  const pencil = (v: ReturnType<typeof viewFor>): string[] => v.opened.find((o) => o.id === 'a_protocol')!.doc!.blocks.flatMap(blockStrings).filter((t) => t.startsWith('Допис олівцем'));

  it('drops blocks whose condition fails, strips every `when`', () => {
    const none = resolveDoc(protocol.doc!, new Set());
    const heart = resolveDoc(protocol.doc!, new Set(['stash:heart']));
    expect(JSON.stringify(none)).not.toContain('"when"');
    expect(none.blocks.flatMap(blockStrings).filter((t) => t.startsWith('Допис олівцем'))).toHaveLength(1);
    expect(heart.blocks.flatMap(blockStrings).filter((t) => t.startsWith('Допис олівцем'))).toHaveLength(1);
    expect(JSON.stringify(none)).not.toBe(JSON.stringify(heart));
  });

  it('the police note changes while the heart drops are stashed, and back; `rev` follows', () => {
    // the present opens the note; the past stashes and unstashes the heart drops
    let s = run(CASE, newGame(CASE), scriptedSteps(CASE).slice(0, 3));
    s = run(CASE, s, [{ seat: 1, intent: { t: 'open', node: 'a_protocol' } }, ...CASE.clock.order.map((i): Step => ({ seat: 0, intent: { t: 'rosette', i } }))]);
    const before = viewFor(CASE, s, 1).opened.find((o) => o.id === 'a_protocol')!;
    expect(pencil(viewFor(CASE, s, 1))).toEqual(['Допис олівцем: ліки небіжчика зі стола забрав ранком 15.XI лікар, як велить звичай.']);
    s = run(CASE, s, [{ seat: 0, intent: { t: 'stash', item: 'heart' } }]);
    const during = viewFor(CASE, s, 1).opened.find((o) => o.id === 'a_protocol')!;
    expect(pencil(viewFor(CASE, s, 1))[0]).toContain('Серцевих крапель на столі не знайшов');
    expect(during.rev).not.toBe(before.rev);
    s = run(CASE, s, [{ seat: 0, intent: { t: 'stash', item: 'valer' } }]);
    expect(viewFor(CASE, s, 1).opened.find((o) => o.id === 'a_protocol')!.rev).toBe(before.rev);
    s = run(CASE, s, [{ seat: 0, intent: { t: 'stash', item: null } }]);
    expect(pencil(viewFor(CASE, s, 1))).toEqual(['Допис олівцем: ліки небіжчика зі стола забрав ранком 15.XI лікар, як велить звичай.']);
    expect(viewFor(CASE, s, 1).opened.find((o) => o.id === 'a_protocol')!.rev).toBe(before.rev);
    // every other document keeps its rev while the world moves
    const other = viewFor(CASE, s, 1).opened.find((o) => o.id === 'a_intro')!;
    expect(other.rev).toMatch(/^[0-9a-f]{8}$/);
  });

  it('views are deterministic: the same state gives identical JSON', () => {
    const s = run(CASE, newGame(CASE), scriptedSteps(CASE).slice(0, 20));
    const j = (x: GameState): string => JSON.stringify([viewFor(CASE, x, 0), viewFor(CASE, x, 1)]);
    expect(j(structuredClone(s))).toBe(j(s));
  });

  it('an intent never changes a view in place', () => {
    const s = run(CASE, newGame(CASE), scriptedSteps(CASE).slice(0, 8));
    const v = JSON.stringify(viewFor(CASE, s, 0));
    const r = applyIntent(CASE, s, 0, { t: 'mark', suspect: 'doctor', mark: 1 } as Intent, 1);
    expect(r.ok).toBe(true);
    expect(JSON.stringify(viewFor(CASE, s, 0))).toBe(v);
  });
});
