import { describe, expect, it } from 'vitest';
import { applyIntent2, newGame2, randomRound2, redactFor2 } from '../engine2';
import { piecesOf, ringPieces } from '../engine2/testkit';
import type { Seat } from '../shared/types';
import type { Action2, Game2State, Intent2, Placed2 } from '../shared/types2';
import { createLinkDirector, MAX_WAITING, type LinkEvent } from './linkDirector';

const base = (): Game2State => newGame2({ seed: 3, quests: ['express', 'fiveStops', 'heart'] });
const actionOf = (p: Placed2, die: 0 | 1 | 2 | 3 = 0): Action2 => ({ t: 'die', die, kind: p.kind as 'railS', cell: p.cell, rot: p.rot, flip: p.flip });
/** Slots 1 and 2 of the fixture layout are joined (slot 2 is the newly joined one) by this rail chain; the last piece makes the link. */
const chain = (): Placed2[] => piecesOf([['railS', 4, 0], ['railC', 11, 0], ['railS', 12, 1], ['railS', 13, 1]]);

function withPieces(g: Game2State, seat: Seat, pieces: Placed2[]): Game2State {
  const pl = { ...g.players[seat], pieces, pending: pieces.map((p) => actionOf(p)), pendingCount: pieces.length };
  const players = [...g.players] as Game2State['players'];
  players[seat] = pl;
  return { ...g, players };
}
const startsOf = (ev: LinkEvent[]) => ev.flatMap((e) => (e.type === 'start' ? [e.play] : []));

describe('linkDirector: my own links', () => {
  it('one run per link at the moment the action appears; the first feed only plans the ambient vehicles', async () => {
    const { fixtureLayout } = await import('../engine2/layout');
    const g0 = { ...base(), layout: fixtureLayout() };
    const d = createLinkDirector({ reduced: () => false });
    const first = d.feed(g0, 0);
    expect(first.map((e) => e.type)).toEqual(['ambient']);
    const ch = chain();
    let ev: LinkEvent[] = [];
    for (let i = 1; i <= ch.length; i++) ev = d.feed(withPieces(g0, 0, ch.slice(0, i)), 0);
    const starts = startsOf(ev);
    expect(starts).toHaveLength(1);
    expect(starts[0].mode).toBe('run');
    expect(starts[0].board).toBe('own');
    expect(starts[0].link?.slots).toEqual([2, 1]);
    expect(starts[0].pieces).toHaveLength(4);
    expect(d.log.at(-1)).toMatchObject({ slots: [2, 1], played: 'run' });
  });

  it('a link made by several actions that arrive in one snapshot still plays once', async () => {
    const { fixtureLayout } = await import('../engine2/layout');
    const g0 = { ...base(), layout: fixtureLayout() };
    const d = createLinkDirector({ reduced: () => false });
    d.feed(g0, 0);
    expect(startsOf(d.feed(withPieces(g0, 0, chain()), 0))).toHaveLength(1);
  });

  it('undo cancels the run of the removed action', async () => {
    const { fixtureLayout } = await import('../engine2/layout');
    const g0 = { ...base(), layout: fixtureLayout() };
    const d = createLinkDirector({ reduced: () => false });
    d.feed(g0, 0);
    const ev = d.feed(withPieces(g0, 0, chain()), 0);
    const id = startsOf(ev)[0].id;
    const undone = d.feed(withPieces(g0, 0, chain().slice(0, 3)), 0);
    expect(undone.filter((e) => e.type === 'cancel')).toEqual([{ type: 'cancel', id }]);
  });

  it('reduced motion gives highlight plays', async () => {
    const { fixtureLayout } = await import('../engine2/layout');
    const g0 = { ...base(), layout: fixtureLayout() };
    const d = createLinkDirector({ reduced: () => true });
    d.feed(g0, 0);
    expect(startsOf(d.feed(withPieces(g0, 0, chain()), 0))[0].mode).toBe('highlight');
  });

  it('at most 3 runs wait; more become pops; finishing a run starts the next', async () => {
    const { fixtureLayout } = await import('../engine2/layout');
    const g0 = { ...base(), layout: fixtureLayout() };
    const d = createLinkDirector({ reduced: () => false });
    d.feed(g0, 0);
    const ring = ringPieces(g0.layout);
    const ev = d.feed(withPieces(g0, 0, ring), 0);
    const plays = startsOf(ev);
    const runs = plays.filter((p) => p.mode === 'run');
    expect(runs).toHaveLength(1);                                   // one active; the waiting ones start after it
    const pops = plays.filter((p) => p.mode === 'pop');
    expect(d.log.filter((l) => l.played === 'run')).toHaveLength(1 + MAX_WAITING);
    expect(pops.length).toBeGreaterThan(0);
    expect(d.log.length).toBeGreaterThanOrEqual(1 + MAX_WAITING + pops.length);
    let seen = 0;
    let next = d.finished(runs[0].id);
    while (startsOf(next).length > 0) { seen++; next = d.finished(startsOf(next)[0].id); }
    expect(seen).toBe(MAX_WAITING);
  });

  it('castleFull without a link flashes the windows through its own play', async () => {
    const { fixtureLayout } = await import('../engine2/layout');
    const { serpentine } = await import('../engine2/testkit');
    const g0 = { ...base(), layout: fixtureLayout() };
    const d = createLinkDirector({ reduced: () => false });
    d.feed(g0, 0);
    const pcs = serpentine('railS', 1);
    const ev = d.feed(withPieces(g0, 0, pcs), 0);
    expect(startsOf(ev).some((p) => p.castleFull)).toBe(true);
  });
});

describe('linkDirector: ambient plan, opponent, round end', () => {
  it('ambient plan: nothing below 3 cells, one train and one bus above, recomputed on change', async () => {
    const { fixtureLayout } = await import('../engine2/layout');
    const g0 = { ...base(), layout: fixtureLayout() };
    const d = createLinkDirector({ reduced: () => false });
    const plan = (ev: LinkEvent[]) => ev.flatMap((e) => (e.type === 'ambient' ? [e.plan] : []))[0];
    expect(plan(d.feed(g0, 0)).lines).toEqual([]);
    const two = piecesOf([['railS', 24, 1], ['railS', 25, 1]]);
    expect(plan(d.feed(withPieces(g0, 0, two), 0)).lines).toEqual([]);
    const more = [...two, ...piecesOf([['railS', 26, 1], ['roadS', 3, 0], ['roadS', 10, 0], ['roadS', 17, 0]])];
    const p3 = plan(d.feed(withPieces(g0, 0, more), 0));
    expect(p3.lines.map((l) => l.net).sort()).toEqual(['rail', 'road']);
    expect(p3.lines.every((l) => l.cells.length >= 3)).toBe(true);
    // unchanged board: no new plan
    expect(d.feed(withPieces(g0, 0, more), 0).filter((e) => e.type === 'ambient')).toEqual([]);
  });

  it('a round end draws the opponent pieces in, flips quests and emits no runs', () => {
    let g = newGame2({ seed: 5 });
    const d = createLinkDirector({ reduced: () => false });
    d.feed(redactFor2(g, 0), 0);
    const all: LinkEvent[] = [];
    for (const seat of [0, 1] as Seat[]) {
      for (const i of randomRound2(g, seat)) {
        const r = applyIntent2(g, seat, i);
        if (!r.ok) throw new Error(r.error);
        g = r.state;
        if (seat === 0) all.push(...d.feed(redactFor2(g, 0), 0));
      }
    }
    all.push(...d.feed(redactFor2(g, 0), 0));
    const end = all.flatMap((e) => (e.type === 'roundEnd' ? [e.info] : []));
    expect(end).toHaveLength(1);
    expect(end[0].round).toBe(1);
    expect(end[0].toast).toBe('roundEnd');
    expect(end[0].drawIn.length).toBe(g.players[1].pieces.filter((p) => p.round === 1).length);
    expect(all.filter((e) => e.type === 'start').every((e) => e.type === 'start' && e.play.board === 'own')).toBe(true);
  });

  it('the opponent does not make runs during the round: redacted state shows nothing of theirs', () => {
    let g = newGame2({ seed: 6 });
    const d = createLinkDirector({ reduced: () => false });
    d.feed(redactFor2(g, 0), 0);
    const ev: LinkEvent[] = [];
    for (const i of randomRound2(g, 1).slice(0, 4)) {
      const r = applyIntent2(g, 1, i);
      if (r.ok) g = r.state;
      ev.push(...d.feed(redactFor2(g, 0), 0));
    }
    expect(ev.filter((e) => e.type !== 'ambient')).toEqual([]);
  });

  it('a new game (other seed) resets', () => {
    const d = createLinkDirector({ reduced: () => false });
    d.feed(newGame2({ seed: 1 }), 0);
    expect(d.feed(newGame2({ seed: 2 }), 0).map((e) => e.type)).toEqual(['reset', 'ambient']);
  });
});

describe('linkDirector: no leaks', () => {
  const BAD = /^(points?|scores?|total|netPoints|final)$/i;
  const walk = (x: unknown, path: string, out: string[]): void => {
    if (Array.isArray(x)) x.forEach((v, i) => walk(v, `${path}[${i}]`, out));
    else if (x && typeof x === 'object') {
      for (const [k, v] of Object.entries(x)) {
        if (BAD.test(k)) out.push(`${path}.${k}`);
        walk(v, `${path}.${k}`, out);
      }
    }
  };

  it('no event of a whole random game carries a points, score or total field', () => {
    for (const seed of [11, 12, 13]) {
      let g = newGame2({ seed });
      const d = createLinkDirector({ reduced: () => false });
      const events: LinkEvent[] = [...d.feed(redactFor2(g, 0), 0)];
      let guard = 0;
      while (g.phase !== 'over' && guard++ < 200) {
        for (const seat of [0, 1] as Seat[]) {
          const intents: Intent2[] = randomRound2(g, seat);
          for (const i of intents) {
            const r = applyIntent2(g, seat, i);
            if (!r.ok) throw new Error(r.error);
            g = r.state;
            events.push(...d.feed(redactFor2(g, 0), 0));
          }
        }
      }
      const leaks: string[] = [];
      walk(events, 'events', leaks);
      expect(leaks).toEqual([]);
      expect(events.some((e) => e.type === 'roundEnd')).toBe(true);
    }
  });
});
