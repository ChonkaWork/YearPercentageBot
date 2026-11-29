import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { RULES } from '../content/pieces.ts';
import type { GameState, Seat } from '../shared/types.ts';
import { applyIntent, CONTENT, newGame, offersOf, passGain, resultOf, scoreOf } from './engine.ts';
import { viewFor } from './view.ts';

function must(s: GameState, seat: Seat, intent: Parameters<typeof applyIntent>[3]): GameState {
  const r = applyIntent(CONTENT, s, seat, intent, 1000);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

/** Plays a whole game with the greedy bot, calling `each` with the state before every move. */
function play(seed: number, each: (s: GameState) => void): GameState {
  let s = newGame(CONTENT, seed);
  while (s.phase === 'play') {
    each(s);
    s = must(s, s.turn, chooseIntent(CONTENT, s, s.turn, 'greedy'));
  }
  return s;
}

describe('viewFor', () => {
  it('gives both seats the same game from their own side, all the way through a game', () => {
    let sawPending = false;
    const done = play(3, (s) => {
      const v0 = viewFor(CONTENT, s, 0);
      const v1 = viewFor(CONTENT, s, 1);
      expect([v0.you, v1.you]).toEqual([0, 1]);
      expect([v0.yourTurn, v1.yourTurn]).toEqual([s.turn === 0, s.turn === 1]);
      expect({ ...v0, you: 0, yourTurn: false }).toEqual({ ...v1, you: 0, yourTurn: false });   // nothing else differs: nothing is hidden
      expect(v0).toMatchObject({ v: 1, game: s.game, phase: 'play', turn: s.turn, pending: s.pending, first: s.first, cat: s.cat, result: null });
      expect(v0.circle).toEqual(s.circle);
      expect(v0.latky).toEqual(s.latky);
      expect(v0.last).toEqual(s.last);
      expect(v0.again).toEqual([false, false]);
      for (const i of [0, 1] as const) {
        expect(v0.players[i]).toMatchObject({ ...s.players[i], holes: scoreOf(CONTENT, s, i).holes, score: scoreOf(CONTENT, s, i).total });
      }
      if (s.pending > 0) {
        sawPending = true;
        expect(v0.offers).toEqual([]);
        expect(v0.passGain).toBe(0);
      } else {
        expect(v0.offers).toEqual(offersOf(CONTENT, s));
        expect(v0.offers).toHaveLength(RULES.window);
        expect(v0.passGain).toBe(passGain(CONTENT, s));
        expect(v0.passGain).toBeGreaterThanOrEqual(1);
      }
    });
    expect(sawPending).toBe(true);
    const v = viewFor(CONTENT, done, 1);
    expect(v.phase).toBe('done');
    expect(v.yourTurn).toBe(false);
    expect(v.offers).toEqual([]);
    expect(v.passGain).toBe(0);
    expect(v.result).toEqual(resultOf(CONTENT, done));
    expect(viewFor(CONTENT, done, 0).result).toEqual(v.result);
  });

  it('shows the votes of a finished game', () => {
    const done = play(4, () => {});
    expect(viewFor(CONTENT, must(done, 1, { t: 'again', on: true }), 0).again).toEqual([false, true]);
  });

  it('survives a JSON round trip unchanged (it is what travels over the wire)', () => {
    play(5, (s) => {
      for (const seat of [0, 1] as const) {
        const v = viewFor(CONTENT, s, seat);
        expect(JSON.parse(JSON.stringify(v))).toEqual(v);
      }
    });
  });

  it('copies: changing a view never changes the game', () => {
    const s = newGame(CONTENT, 9);
    const frozen = JSON.stringify(s);
    const v = viewFor(CONTENT, s, 0);
    v.players[0].rows[0] = 255;
    v.players[0].placed.push({ piece: 'x', rot: 0, flip: false, x: 0, y: 0, seq: 0 });
    v.circle.pop();
    v.latky.pop();
    v.again[0] = true;
    expect(JSON.stringify(s)).toBe(frozen);
  });

  it('the first view of a new game is the same for any seat up to `you`', () => {
    const s = newGame(CONTENT, 1, { first: 1 });
    const v = viewFor(CONTENT, s, 0);
    expect(v).toMatchObject({ game: 0, turn: 1, first: 1, yourTurn: false, pending: 0, last: null, cat: null });
    expect(v.players[0]).toMatchObject({ pos: 0, thread: RULES.startThread, holes: 64, score: RULES.startThread - 128 });
    expect(viewFor(CONTENT, s, 1).yourTurn).toBe(true);
  });
});
