import { describe, expect, it } from 'vitest';
import { chooseIntent, chooseToss } from '../ai/bot.ts';
import { followGuide, guideFor, points } from '../ai/guide.ts';
import { ALL_OPEN } from '../content/nights.ts';
import { rng } from '../shared/rng.ts';
import { HALLS, KEEPERS, LEVELS, NIGHTS, other, type GameState, type GameView, type Intent, type LogEntry, type NightNo, type Seat } from '../shared/types.ts';
import { newGame } from './engine.ts';
import { plausibleGame } from './plausible.ts';
import { forecast, previewIntent } from './preview.ts';
import { applyEntry, entriesBetween, isDanger, stepsOf, type Shown } from './replay.ts';
import { legalIntents, movesOf } from './rules.ts';
import { begin, must, scene } from './testkit.ts';
import { viewFor } from './view.ts';

/** Whole nights by mixed play: every state with the intent that follows. */
function walk(games: number, visit: (s: GameState, q: Seat, i: Intent, next: GameState) => void, wild = 0.25): void {
  for (let g = 0; g < games; g++) {
    const rnd = rng(g + 501);
    let s = newGame(g + 21, { campaign: ALL_OPEN, night: ((g % 6) + 1) as NightNo, level: LEVELS[g % 3], who: [KEEPERS[g % 4], KEEPERS[(g + 1) % 4]] });
    while (s.game === 0 || s.phase === 'intro' || s.phase === 'play') {
      const q = s.phase === 'play' ? (rnd() < 0.15 && movesOf(s, other(s.turn)).length > 0 ? other(s.turn) : s.turn) : (s.setup.ready[0] ? 1 : 0) as Seat;
      const all = movesOf(s, q).filter((x) => s.phase !== 'setup' || (x.t === 'ready' && x.on));
      const i = s.phase !== 'play' || q !== s.turn || rnd() < wild ? all[Math.floor(rnd() * all.length)] : chooseIntent(viewFor(s, q));
      const next = must(s, q, i, 1000); visit(s, q, i, next); s = next;
    }
  }
}

describe('what a phone receives', () => {
  it('nothing hidden: no seed, no order of a deck, not who sleeps', () => {
    let n = 0;
    walk(12, (_, __, ___, s) => {
      if (++n % 7) return;
      const v = viewFor(s, 0); const text = JSON.stringify(v);
      for (const k of ['"seed"', '"rs"', '"queue"']) expect(text).not.toContain(k);
      for (const p of v.players) expect(p.deck).toEqual(p.deck.slice().sort());
      expect(v.events.left).toEqual(v.events.left.slice().sort()); expect(Object.keys(v.store).sort()).toEqual(['left', 'open']);
      for (const h of HALLS) { expect(v.halls[h].asleep).toBe(s.halls[h].queue.length); for (const id of s.halls[h].queue) expect(text, id).not.toContain(`"id":"${id}"`); }
      // the numbers of the cards in a deck are nobody's business either
      const known = new Set([...v.log.flatMap((e) => ('card' in e ? [e.card.u] : e.k === 'draw' ? e.cards.map((c) => c.u) : [])), ...v.players.flatMap((p) => [...p.hand, ...p.played, ...p.discard, ...p.aides].map((c) => c.u)), ...v.store.open.map((c) => c?.u ?? 0), ...v.log.flatMap((e) => (e.k === 'buy' && e.next ? [e.next.u] : []))]);
      for (const c of [...s.store.deck]) expect(known.has(c.u)).toBe(false);
    });
    expect(n).toBeGreaterThan(500);
  });
  it('two deals that differ only in what is hidden look the same', () => {
    const s = begin(newGame(5, { campaign: ALL_OPEN, night: 5 })); const t = structuredClone(s);
    t.seed = 99; t.rs = 12345; for (const p of t.players) p.deck.reverse(); t.store.deck.reverse(); t.events.deck.reverse();
    for (const h of HALLS) t.halls[h].queue = t.halls[h].queue.map(() => 'boar');
    for (const q of [0, 1] as Seat[]) expect(viewFor(t, q)).toEqual(viewFor(s, q));
  });
  it('both seats see the same table', () => { const s = begin(newGame(8)); expect({ ...viewFor(s, 0), you: 1, yourTurn: s.turn === 1 }).toEqual(viewFor(s, 1)); });
  it('is a copy, and small enough for a phone', () => {
    let most = 0; walk(6, (_, __, ___, s) => { most = Math.max(most, JSON.stringify(viewFor(s, 0)).length); });
    expect(most).toBeLessThan(40_000);
    const s = begin(newGame(8)); const before = JSON.stringify(s); const v = viewFor(s, 0); v.halls.nature.mess = 9; v.halls.nature.awake!.put = 3; v.players[0].hand.pop(); v.pool.str = 50; v.setup.ready[0] = false; expect(JSON.stringify(s)).toBe(before);
  });
  it('the view answers what is legal exactly like the state', () => { walk(8, (s) => { for (const q of [0, 1] as Seat[]) expect(legalIntents(viewFor(s, q), q)).toEqual(legalIntents(s, q)); }); });
});

describe('the preview', () => {
  it('says exactly what the engine then writes, without what nobody can know', () => {
    let n = 0;
    walk(12, (s, q, i, next) => {
      if (s.phase !== 'play') return;
      const p = previewIntent(viewFor(s, q), q, i); expect(p.ok).toBe(true); if (!p.ok) return;
      const real = next.log.filter((e) => e.seq > s.seq); const end = real.findIndex((e) => e.k === 'end');
      const own = (end >= 0 ? real.slice(0, end + 1) : real).map((e): LogEntry => (e.k === 'draw' ? { ...e, cards: [] } : e.k === 'buy' ? { ...e, next: null } : e));
      const strip = (l: LogEntry[]): unknown[] => l.map((e) => (e.k === 'won' ? { k: 'won' } : e));
      expect(strip(p.preview.entries)).toEqual(strip(own));
      if (end < 0) expect(p.preview.pool).toEqual(next.pool);
      expect(p.preview.wins).toBe(i.t === 'calm' && next.phase === 'won'); n += 1;
    });
    expect(n).toBeGreaterThan(1000);
  });
  it('refuses what the engine refuses', () => { const s = scene(); expect(previewIntent(viewFor(s, 0), 0, { t: 'calm', at: 'nature' })).toEqual({ ok: false, error: 'no_exhibit' }); });
});

describe('the forecast', () => {
  it('what really comes always lies between its least and its most, and a loss was never called safe', () => {
    let ends = 0; let losses = 0;
    walk(30, (s, q, i, next) => {
      if (s.phase !== 'play' || i.t !== 'end') return;
      const f = forecast(viewFor(s, q)); ends += 1;
      if (next.phase === 'lost') { losses += 1; expect(f.risk).toBeGreaterThan(0); return; }
      const danger = next.log.filter((e) => e.seq > s.seq && e.turn === next.turnNo && !(e.k === 'mess' && e.by.k === 'card'));
      for (const h of HALLS) { const got = danger.reduce((n, e) => n + (e.k === 'mess' && e.hall === h ? e.n : 0), 0); const aide = next.log.some((e) => e.seq > s.seq && e.k === 'aide'); if (!aide) { expect(got).toBeGreaterThanOrEqual(f.halls[h].min); expect(got).toBeLessThanOrEqual(f.halls[h].max); } }
      if (f.risk === 1) throw new Error('said to be lost for certain, and was not');
    });
    expect(ends).toBeGreaterThan(300); expect(losses).toBeGreaterThan(3);
  });
  it('counts events, names the hall', () => {
    const f = forecast(viewFor(scene({ mess: [9, 0, 2], events: ['draft', 'hush', 'hush', 'shelf'] }), 0));
    expect(f).toEqual({ halls: { nature: { min: 0, max: 1 }, antiq: { min: 0, max: 0 }, home: { min: 0, max: 1 } }, risk: 0.25, hall: 'nature' });
  });
});

describe('the playback', () => {
  const PICK: (keyof Shown)[] = ['turn', 'turnNo', 'halls', 'roam', 'players', 'pool', 'tossed', 'knack', 'store', 'events', 'order'];
  const shown = (v: GameView): Partial<Shown> => Object.fromEntries(PICK.map((k) => [k, v[k]])) as Partial<Shown>;
  it('entry by entry it arrives at the very next view', () => {
    let n = 0;
    walk(18, (s, _, __, next) => {
      if (s.phase !== 'play') return;
      const a = viewFor(s, 0); const b = viewFor(next, 0); const list = entriesBetween(a, b); expect(list).not.toBeNull();
      const before = JSON.stringify(a); const t = (list ?? []).reduce<Shown>(applyEntry, a);
      expect(shown(t as GameView)).toEqual(shown(b)); expect(JSON.stringify(a)).toBe(before); n += 1;
    });
    expect(n).toBeGreaterThan(1500);
  });
  it('several moves at once play back too, a gap or another night do not', () => {
    let s = begin(newGame(3)); const a = viewFor(s, 0);
    for (let i = 0; i < 6; i++) s = must(s, s.turn, { t: 'end' });
    const b = viewFor(s, 0); const list = entriesBetween(a, b)!; expect(shown(list.reduce<Shown>(applyEntry, a) as GameView)).toEqual(shown(b));
    expect(entriesBetween(null, b)).toBeNull(); expect(entriesBetween(b, a)).toBeNull(); expect(entriesBetween({ ...a, game: 7 }, b)).toBeNull();
    expect(entriesBetween(a, { ...b, log: b.log.slice(-3) })).toBeNull();
  });
  it('is cut into steps: each thing that happens with its consequences', () => {
    const s = must(scene({ awake: { nature: ['boar', 0] }, asleep: { home: ['samovar'] }, events: ['draft'] }), 0, { t: 'end' });
    const steps = stepsOf(s.log);
    expect(steps.map((x) => [x.head.k, x.then.map((e) => e.k).join()])).toEqual([['end', 'draw'], ['turn', ''], ['event', 'mess'], ['act', 'mess'], ['wake', '']]);
    expect(steps.map(isDanger)).toEqual([false, false, true, true, true]);
    expect(steps.flatMap((x) => [x.head, ...x.then])).toEqual(s.log);
  });
});

describe('a saved game', () => {
  it('is accepted after a round trip through JSON, at every moment', () => { let n = 0; walk(9, (_, __, ___, s) => { if (++n % 5 === 0 || s.phase !== 'play') expect(plausibleGame(JSON.parse(JSON.stringify(s)))).toBe(true); }); });
  it('is refused when it was tampered with or damaged', () => {
    const s = begin(newGame(4, { campaign: ALL_OPEN, night: 6 }));
    const bad = (f: (x: GameState) => void): boolean => { const x = structuredClone(s); f(x); return plausibleGame(x); };
    expect(bad(() => undefined)).toBe(true);
    const wrong: [string, (x: GameState) => void][] = [
      ['card twice', (x) => { x.players[0].hand[0] = x.players[1].hand[0]; }], ['card gone', (x) => { x.players[0].deck.pop(); }], ['other card', (x) => { x.players[0].hand[0].c = 'sign'; }],
      ['unknown card', (x) => { x.players[0].hand[0].c = 'nope'; }], ['disorder', (x) => { x.halls.home.mess = 11; }], ['at the limit but going on', (x) => { x.halls.home.mess = 10; }],
      ['exhibit in the wrong hall', (x) => { x.halls.home.queue[0] = 'boar'; }], ['too much strength', (x) => { x.halls.nature.awake!.put = 99; }], ['other need', (x) => { x.halls.nature.awake!.need = 1; }],
      ['no mammoth', (x) => { x.roam = null; }], ['events', (x) => { x.events.deck.push('hush'); }], ['pep', (x) => { x.players[0].pep = 0; }], ['twins', (x) => { x.setup.who = ['stefa', 'stefa']; }],
      ['closed night', (x) => { x.campaign = { v: 1, stars: x.campaign.stars.map(() => ({ easy: 0, normal: 0, hard: 0 })) }; }], ['stars', (x) => { x.campaign.stars[0].easy = 4; }],
      ['phase', (x) => { x.phase = 'won'; }], ['log', (x) => { (x.log[0] as { k: string }).k = 'zzz'; }], ['version', (x) => { (x as { v: number }).v = 2; }], ['seat', (x) => { (x as { turn: number }).turn = 3; }],
    ];
    for (const [name, f] of wrong) expect(bad(f), name).toBe(false);
    for (const x of [null, undefined, 1, 'x', {}, [], { v: 1 }, { v: 1, phase: 'play' }]) expect(plausibleGame(x)).toBe(false);
  });
});

describe('the guide', () => {
  it('goes through a turn: plain cards, a choice, strength (what it brings back first), the storeroom, the end', () => {
    let s = scene({ hands: [['mop', 'mop', 'change', 'change', 'change', 'rag'], []], awake: { nature: ['bear', 0], home: ['samovar', 2] }, mess: [2, 5, 1], open: ['gloves', 'sign', null, null] });
    const said: string[] = [];
    for (let i = 0; i < 9 && s.turn === 0; i++) { said.push(guideFor(viewFor(s, 0)).k); s = must(s, 0, followGuide(viewFor(s, 0))); }
    expect(said).toEqual(['plain', 'choice', 'calm', 'calm', 'buy', 'end']); expect(s.halls.antiq.mess).toBe(4); expect(s.halls.home.back).toEqual(['samovar']);
  });
  it('points at one place on night 1 only', () => { expect(NIGHTS.map((night) => points(viewFor(scene({ night }), 0)))).toEqual([true, false, false, false, false, false]); });
  it('only ever proposes something legal, to the end of any night', () => {
    for (let g = 0; g < 12; g++) { let s = begin(newGame(g + 40, { campaign: ALL_OPEN, night: ((g % 6) + 1) as NightNo })); let n = 0; while (s.phase === 'play' && n++ < 3000) s = must(s, s.turn, followGuide(viewFor(s, s.turn))); expect(['won', 'lost']).toContain(s.phase); }
  });
});

describe('tossing in whole nights', () => {
  it('the bot proposes only legal tosses', () => { let n = 0; walk(12, (s) => { if (s.phase !== 'play') return; const mate = other(s.turn); const t = chooseToss(viewFor(s, mate)); if (t) { must(s, mate, t); n += 1; } }); expect(n).toBeGreaterThan(50); });
});
