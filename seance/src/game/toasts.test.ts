import { describe, expect, it } from 'vitest';
import { RULES } from '../content/features.ts';
import { UK, fmt } from '../content/uk.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { viewFor } from '../engine/view.ts';
import { chooseDream } from '../ai/ghostBot.ts';
import { rng } from '../shared/rng.ts';
import type { Snapshot } from '../shared/session.ts';
import type { GameState, Seat } from '../shared/types.ts';
import { IDLE_SNAPSHOT } from '../state/store.ts';
import { toastsFor } from './toasts.ts';

const snap = (s: GameState, seat: Seat, over: Partial<Snapshot> = {}): Snapshot => ({
  ...IDLE_SNAPSHOT, status: 'game', link: 'online', mode: 'online', code: '1111', seat, names: ['Оля', 'Андрій'], connected: [true, true], view: viewFor(RULES, s, seat), ...over,
});
const texts = (a: Snapshot, b: Snapshot): string[] => toastsFor(a, b).map((t) => t.text);

function step(s: GameState, seat: Seat, intent: Parameters<typeof applyIntent>[3]): GameState {
  const o = applyIntent(RULES, s, seat, intent, 5);
  if (!o.ok) throw new Error(o.error);
  return o.state;
}

describe('toasts', () => {
  const g0 = newGame(RULES, 3, { now: 1 });
  const ghost = g0.ghost;
  const medium = (1 - ghost) as Seat;

  it('a draft: the ghost is told, the medium is not', () => {
    const g1 = step(g0, ghost, { t: 'draft' });
    expect(texts(snap(g0, ghost), snap(g1, ghost))).toEqual([UK.draftDone]);
    expect(texts(snap(g0, medium), snap(g1, medium))).toEqual([]);
  });

  it('the candle: low from two notches, the last notch, nothing before', () => {
    let s = g0;
    const seen: string[][] = [];
    for (let i = 0; i < 10 && s.phase !== 'done'; i++) {
      const before = s;
      s = step(s, ghost, chooseDream(viewFor(RULES, s, ghost), 'kind', rng(i + 1)));
      seen.push(texts(snap(before, medium), snap(s, medium)));
      if (s.phase === 'guess') {
        const r = s.rounds[s.rounds.length - 1];
        const wrong = r.cards.findIndex((_, c) => c !== r.target && !r.out.includes(c));
        const b2 = s;
        s = step(s, medium, { t: 'pick', card: wrong >= 0 ? wrong : r.target });
        expect(texts(snap(b2, medium), snap(s, medium))).toEqual([]);
      }
    }
    // candle after each dream: 9, 8, 7, ... 1, 0
    expect(seen[0]).toEqual([]);
    expect(seen[7]).toEqual([UK.candleLow]);      // 8th dream: 2 left
    expect(seen[8]).toEqual([UK.candleLow]);      // 9th: 1 left
    expect(seen[9]).toEqual([UK.candleLast]);     // 10th: 0 left
    expect(seen.slice(1, 7).every((x) => x.length === 0)).toBe(true);
  });

  it('nothing for the first view of a game and for a rematch deal', () => {
    expect(texts(IDLE_SNAPSHOT, snap(g0, ghost))).toEqual([]);
    const done: GameState = { ...g0, phase: 'done', outcome: 'lost', candle: 0 };
    expect(texts(snap(done, ghost), snap(newGame(RULES, 3, { now: 2, game: 1, ghost: medium }), ghost))).toEqual([]);
  });

  it('the partner leaves and returns, online only', () => {
    const a = snap(g0, ghost);
    const gone = snap(g0, ghost, { connected: ghost === 0 ? [true, false] : [false, true] });
    const opp = ghost === 0 ? 'Андрій' : 'Оля';
    expect(texts(a, gone)).toEqual([fmt(UK.partnerAway, { name: opp })]);
    expect(texts(gone, a)).toEqual([fmt(UK.partnerBack, { name: opp })]);
    expect(texts({ ...a, mode: 'hotseat' }, { ...gone, mode: 'hotseat' })).toEqual([]);
    expect(texts({ ...a, link: 'reconnecting' }, gone)).toEqual([]);
  });
});
