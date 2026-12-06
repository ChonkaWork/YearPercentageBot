import { describe, expect, it } from 'vitest';
import { chooseDream } from '../ai/ghostBot.ts';
import { choosePick, READERS } from '../ai/mediumBot.ts';
import { RULES } from '../content/features.ts';
import { UK } from '../content/uk.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { viewFor } from '../engine/view.ts';
import { rng } from '../shared/rng.ts';
import type { GameState, GameView, Seat } from '../shared/types.ts';
import { finaleDue, finaleKey, finaleScript, frameAt, lastWordsLine, PHOTOS_AT_MS } from './finale.ts';

/** Plays a whole game. `lose`: the medium always picks a wrong card, so the candle goes out. */
function play(seed: number, lose = false): GameView {
  let s: GameState = newGame(RULES, seed, { now: 1 });
  for (let i = 0; i < 400 && s.phase !== 'done'; i++) {
    const ghost: Seat = s.ghost;
    const seat: Seat = s.phase === 'dream' ? ghost : ((1 - ghost) as Seat);
    const v = viewFor(RULES, s, seat);
    let intent = s.phase === 'dream' ? chooseDream(v, 'kind', rng(i + 1)) : choosePick(v, READERS.sharp, rng(i + 1));
    if (lose && intent.t === 'pick') {
      const r = s.rounds[s.rounds.length - 1];
      const wrong = r.cards.findIndex((_, c) => c !== r.target && !r.out.includes(c));
      intent = { t: 'pick', card: wrong >= 0 ? wrong : r.target };
    }
    const o = applyIntent(RULES, s, seat, intent, 1000 + i);
    if (!o.ok) throw new Error(o.error);
    s = o.state;
  }
  return viewFor(RULES, s, 1);
}

const withStars = (v: GameView, stars: 0 | 1 | 2 | 3, words = 0): GameView => ({ ...v, result: { ...v.result!, stars, words, candleLeft: stars === 3 ? 5 : stars === 2 ? 2 : 1 } });

describe('finaleScript', () => {
  const won = play(5);
  it('a win: the album comes first, then the stars, then the ghost, then the result; about nine seconds at most', () => {
    expect(won.result!.outcome).toBe('won');
    for (const stars of [1, 2, 3] as const) {
      const s = finaleScript(withStars(won, stars));
      expect(s.steps.map((x) => x.kind)).toEqual(['dim', 'photos', 'stars', 'words', 'result']);
      expect(s.steps.map((x) => x.at)).toEqual([...s.steps.map((x) => x.at)].sort((a, b) => a - b));
      expect(s.photos).toHaveLength(RULES.memories);
      expect(s.photos.every((p) => p.found)).toBe(true);
      expect(s.totalMs).toBeLessThanOrEqual(9500);
      expect(s.totalMs).toBeGreaterThan(s.wordsAt);
      // stars pop one by one
      expect(frameAt(s, s.starsAt - 1).stars).toBe(0);
      expect(frameAt(s, s.starsAt).stars).toBe(1);
      expect(frameAt(s, s.starsAt + 300 * stars).stars).toBe(stars);
      expect(frameAt(s, s.resultAt).stars).toBe(stars);
    }
    expect(finaleScript(withStars(won, 3)).stars).toBe(3);
  });
  it('the notches light one at a time, never more than the candle left', () => {
    const s = finaleScript(withStars(won, 3));
    expect(frameAt(s, 0).lit).toBe(1);
    expect(frameAt(s, 150).lit).toBe(2);
    expect(frameAt(s, 100_000).lit).toBeLessThanOrEqual(5);
    expect(frameAt(s, 0).smoke).toBe(false);
  });
  it('photographs fly in 350 ms apart, from 1.4 s', () => {
    const s = finaleScript(won);
    expect(frameAt(s, PHOTOS_AT_MS - 1).photos).toBe(0);
    expect(frameAt(s, PHOTOS_AT_MS).photos).toBe(1);
    expect(frameAt(s, PHOTOS_AT_MS + 350).photos).toBe(2);
    expect(frameAt(s, PHOTOS_AT_MS + 350 * 5).photos).toBe(5);
  });
  it('the ghost line comes letter by letter and is the right one', () => {
    for (const stars of [1, 2, 3] as const) for (let w = 0; w < 4; w++) {
      const v = withStars(won, stars, w);
      const s = finaleScript(v);
      expect(s.line).toBe(UK.lastWords[stars][w]);
      expect(s.line).toBe(lastWordsLine(v));
      expect(frameAt(s, s.wordsAt - 1)).toMatchObject({ wordsTitle: false, letters: 0 });
      expect(frameAt(s, s.wordsAt + s.letterMs * 3)).toMatchObject({ wordsTitle: true, letters: 3 });
      expect(frameAt(s, s.wordsAt + s.letterMs * s.line.length + 5).letters).toBe(s.line.length);
      expect(s.totalMs).toBeLessThanOrEqual(9500);
    }
  });
  it('a loss: the flame goes out, the unfound memory comes last and turns over, no stars', () => {
    const lost = play(5, true);
    expect(lost.result!.outcome).toBe('lost');
    const s = finaleScript(lost);
    expect(s.won).toBe(false);
    expect(s.photos.length).toBeGreaterThan(0);
    expect(s.photos[s.photos.length - 1].found).toBe(false);
    expect(s.photos.filter((p) => !p.found)).toHaveLength(1);
    expect(frameAt(s, 100).smoke).toBe(true);
    expect(frameAt(s, 100).lit).toBe(0);
    expect(frameAt(s, PHOTOS_AT_MS + 10).turned).toBe(false);
    expect(frameAt(s, s.resultAt - 1).turned).toBe(true);
    expect(frameAt(s, s.resultAt - 1).stars).toBe(0);
    expect(frameAt(s, s.starsAt).verdict).toBe(true);
    expect(s.line).toBe(UK.lastWords[0][lost.result!.words]);
    expect(s.totalMs).toBeLessThanOrEqual(9500);
  });
  it('reduced motion: only the result step, at once', () => {
    const s = finaleScript(won, true);
    expect(s.steps).toEqual([{ kind: 'result', at: 0, ms: 0 }]);
    expect(s.totalMs).toBe(0);
    expect(frameAt(s, 0)).toMatchObject({ done: true, step: 'result', letters: s.line.length, photos: s.photos.length });
  });
  it('throws for a game that is not finished', () => {
    expect(() => finaleScript({ ...won, result: null })).toThrow();
  });
});

describe('finaleDue', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
  it('once per game and device, never under reduced motion', () => {
    const st = mem();
    expect(finaleDue('1111', 0, false, st)).toBe(true);
    expect(finaleDue('1111', 0, false, st)).toBe(false);
    expect(finaleDue('1111', 1, false, st)).toBe(true);
    expect(finaleDue(null, 0, false, st)).toBe(true);
    expect(finaleKey(null, 2)).toBe('seance.finale.local.2');
    expect(finaleDue('2222', 0, true, mem())).toBe(false);
    expect(finaleDue('2222', 0, false, null)).toBe(true);
  });
});
