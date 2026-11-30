// WS-B: the toasts of 9.3 and the reveal script of 12 (docs/PLAN.md 13.1).
import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot';
import { UK, fmt, PATRON_UK } from '../content/uk';
import { applyIntent, CONTENT, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import { IDLE_SNAPSHOT } from '../state/store';
import type { Snapshot } from '../shared/session';
import type { GameState, GameView, Seat } from '../shared/types';
import { frameAt, revealScript, T } from './reveal';
import { toastsFor } from './toasts';

const C = CONTENT;
const NAMES: [string, string] = ['Оля', 'Андрій'];

function snap(s: GameState, you: Seat, over: Partial<Snapshot> = {}): Snapshot {
  return { ...IDLE_SNAPSHOT, status: 'game', link: 'online', mode: 'online', seat: you, names: NAMES, connected: [true, true], view: viewFor(C, s, you), ...over };
}

function step(s: GameState, level: 'greedy' | 'strong' = 'greedy'): GameState {
  const r = applyIntent(C, s, s.turn, chooseIntent(C, viewFor(C, s, s.turn), level), 1000);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

/** A finished bot game. */
function finished(seed: number, level: 'greedy' | 'strong' = 'greedy'): GameState {
  let s = newGame(C, seed, { now: 0 });
  for (let i = 0; i < 800 && s.phase === 'play'; i++) s = step(s, level);
  expect(s.phase).toBe('done');
  return s;
}

describe('toasts', () => {
  it('says «your turn» when the turn comes to me, and nothing otherwise', () => {
    const s0 = newGame(C, 5, { first: 1 });
    const s1 = step(s0);
    expect(s1.turn).toBe(0);
    const t = toastsFor(snap(s0, 0), snap(s1, 0));
    expect(t.map((x) => x.text)).toEqual([UK.toastYourTurn]);
    expect(toastsFor(snap(s1, 0), snap(s1, 0))).toEqual([]);
    // my own move: it becomes their turn: silence
    const s2 = step(s1);
    expect(toastsFor(snap(s1, 0), snap(s2, 0))).toEqual([]);
  });

  it('is silent for the first view of a game and for a rematch deal', () => {
    const s = newGame(C, 5);
    expect(toastsFor({ ...IDLE_SNAPSHOT }, snap(s, 0))).toEqual([]);
    const g1 = newGame(C, 6, { game: 1 });
    expect(toastsFor(snap(s, 0), snap(g1, 0))).toEqual([]);
  });

  it('tells about visitors and the last round along whole games, in the right voice', () => {
    let patronsSeen = 0;
    let lastSeen = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let s = newGame(C, seed, { now: 0 });
      for (let i = 0; i < 800 && s.phase === 'play'; i++) {
        const next = step(s, seed % 2 ? 'strong' : 'greedy');
        if (next.phase === 'play') {
          for (const you of [0, 1] as Seat[]) {
            const fresh = next.log.filter((e) => e.seq > s.seq);
            const texts = toastsFor(snap(s, you), snap(next, you)).map((x) => x.text);
            for (const e of fresh) {
              if (e.k === 'patron') {
                patronsSeen++;
                const p = PATRON_UK[e.patron].name;
                expect(texts.some((x) => x.includes(p))).toBe(true);
                expect(texts.includes(fmt(e.seat === you ? UK.toastPatronYours : UK.toastPatronTheirs, { patron: p, n: C.patrons.find((q) => q.id === e.patron)!.points }))).toBe(true);
              }
              if (e.k === 'last') {
                lastSeen++;
                const n = viewFor(C, next, you).players[e.seat].points;
                expect(texts.includes(e.seat === you ? fmt(UK.toastLastRoundYou, { n }) : fmt(UK.toastLastRound, { name: NAMES[e.seat], n }))).toBe(true);
              }
            }
            // never more than the visitor, last-round and drawn lines plus nothing else
            expect(texts.length).toBeLessThanOrEqual(3);
          }
        }
        s = next;
      }
    }
    expect(patronsSeen).toBeGreaterThan(5);
    expect(lastSeen).toBeGreaterThan(5);
  });

  it('my own blind draw: toastDrawn with the card name online, hotseatDrawn in hot seat, nothing for the opponent\'s', () => {
    const s = newGame(C, 9, { first: 0 });
    const r = applyIntent(C, s, 0, { t: 'draw', tier: 1 }, 1000);
    if (!r.ok) throw new Error(r.error);
    const next = r.state;
    const card = next.players[0].reserved[0].card;
    const mine = toastsFor(snap(s, 0), snap(next, 0)).map((x) => x.text);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toContain('«');
    expect(mine[0]).toBe(fmt(UK.toastDrawn, { card: mine[0].slice(mine[0].indexOf('«') + 1, mine[0].lastIndexOf('»')) }));
    expect(card).toBeTruthy();
    // the opponent's phone: the card is hidden, and no toast about it (it becomes their turn: «your turn»)
    expect(toastsFor(snap(s, 1), snap(next, 1)).map((x) => x.text)).toEqual([UK.toastYourTurn]);
    // hot seat: the view of the next player; the toast does not name the card
    const hot = toastsFor(snap(s, 0, { mode: 'hotseat', link: 'local' }), snap(next, 1, { mode: 'hotseat', link: 'local' })).map((x) => x.text);
    expect(hot).toEqual([UK.hotseatDrawn]);
  });

  it('partner away and back, online only, never in the lobby', () => {
    const s = newGame(C, 3);
    const both = snap(s, 0);
    const gone = snap(s, 0, { connected: [true, false] });
    expect(toastsFor(both, gone).map((x) => x.text)).toEqual([fmt(UK.partnerAway, { name: 'Андрій' })]);
    expect(toastsFor(gone, both).map((x) => x.text)).toEqual([fmt(UK.partnerBack, { name: 'Андрій' })]);
    expect(toastsFor(snap(s, 0, { status: 'lobby', view: null, connected: [true, false] }), both)).toEqual([]);
    expect(toastsFor(snap(s, 0, { mode: 'bot', link: 'local', connected: [true, true] }), snap(s, 0, { mode: 'bot', link: 'local', connected: [true, false] }))).toEqual([]);
    // my own link is down: not the partner's fault
    expect(toastsFor(snap(s, 0, { link: 'reconnecting' }), snap(s, 0, { connected: [true, false] }))).toEqual([]);
  });
});

describe('reveal script', () => {
  const views = (seed: number): GameView => viewFor(C, finished(seed, seed % 2 ? 'strong' : 'greedy'), 0);

  it('steps come in order and the whole reveal takes at most about nine seconds', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const v = views(seed);
      const sc = revealScript(v);
      expect(sc.steps.map((s) => s.id)).toEqual(['close', 'cards', 'patrons', 'total', 'table']);
      for (let i = 1; i < sc.steps.length; i++) expect(sc.steps[i].at).toBeGreaterThan(sc.steps[i - 1].at);
      expect(sc.steps[1].at).toBe(T.cards);
      expect(sc.totalMs).toBeLessThanOrEqual(9500);
      expect(sc.totalMs).toBe(sc.steps[4].at);
    }
  });

  it('every painted pysanky drops once, tier 1 first within a master, at the capped interval', () => {
    const v = views(2);
    const sc = revealScript(v);
    const total = v.players[0].cards.length + v.players[1].cards.length;
    expect(sc.drops).toHaveLength(total);
    expect(sc.cardInterval).toBeLessThanOrEqual(T.cardCap);
    expect(sc.cardInterval).toBeLessThanOrEqual(T.cardSpan / total + 1e-9);
    for (const seat of [0, 1] as Seat[]) {
      const mine = sc.drops.filter((d) => d.seat === seat);
      expect(mine.map((d) => d.card).sort()).toEqual([...v.players[seat].cards].sort());
      for (let i = 1; i < mine.length; i++) {
        expect(mine[i].tier).toBeGreaterThanOrEqual(mine[i - 1].tier);
        expect(mine[i].at).toBeGreaterThan(mine[i - 1].at);
      }
    }
    // the interval is min(140 ms, 2.8 s / total): about 2.8 s for 20+ pysanky, 140 ms each for fewer
    expect(sc.cardInterval).toBeCloseTo(Math.min(T.cardCap, T.cardSpan / total), 6);
    expect(total * sc.cardInterval).toBeLessThanOrEqual(T.cardSpan + 1);
  });

  it('visitors walk after the pysanky; with none the step holds and says so', () => {
    let withP = 0;
    let without = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const v = views(seed);
      const sc = revealScript(v);
      const n = v.players[0].patrons.length + v.players[1].patrons.length;
      expect(sc.walks).toHaveLength(n);
      expect(sc.noPatrons).toBe(n === 0);
      const lastDrop = sc.drops.length ? sc.drops[sc.drops.length - 1].at : T.cards;
      for (const w of sc.walks) expect(w.at).toBeGreaterThan(lastDrop);
      if (n === 0) without++; else withP++;
      expect(sc.steps[3].at).toBeGreaterThan(sc.steps[2].at + (n === 0 ? T.noPatronsMs - 1 : n * T.walkMs));
    }
    expect(withP).toBeGreaterThan(0);
    void without;
  });

  it('frames: the counters roll up to the real totals, and show nothing before the cards', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const v = views(seed);
      const sc = revealScript(v);
      const r = v.result!;
      const f0 = frameAt(sc, 0);
      expect(f0.step).toBe('close');
      expect(f0.renown).toEqual([0, 0]);
      expect(f0.dropped[0]).toHaveLength(0);
      let prev = [0, 0];
      for (let t = 0; t <= sc.totalMs; t += 40) {
        const f = frameAt(sc, t);
        expect(f.renown[0]).toBeGreaterThanOrEqual(prev[0]);
        expect(f.renown[1]).toBeGreaterThanOrEqual(prev[1]);
        prev = [...f.renown];
      }
      const end = frameAt(sc, sc.totalMs);
      expect(end.step).toBe('table');
      expect(end.totals).toBe(true);
      expect(end.renown).toEqual([r.scores[0].points, r.scores[1].points]);
      expect(end.walking).toBeNull();
      const tot = frameAt(sc, sc.steps[3].at);
      expect(tot.step).toBe('total');
    }
  });

  it('the script does not depend on how the game was decided (a tie only changes the line of text)', () => {
    const v = views(4);
    const tie: GameView = { ...v, result: { ...v.result!, decidedBy: 'second' } };
    expect(revealScript(tie)).toEqual(revealScript(v));
  });
});
