import { describe, expect, it } from 'vitest';
import { must, playing, scene } from '../engine/testkit.ts';
import { viewFor } from '../engine/view.ts';
import type { GameState, Seat } from '../shared/types.ts';
import { resultToShow } from './resultControl.ts';

function wonNight(): GameState {
  let s = scene({ turn: 0, awake: { nature: ['boar', 3] }, hands: [['mop'], []] });
  s = must(s, 0, playing(s, 0, 'mop'));
  return must(s, 0, { t: 'calm', at: 'nature' });
}

describe('which result a phone still shows', () => {
  it('shows it to both when the night ends', () => {
    const s = wonNight();
    for (const you of [0, 1] as Seat[]) expect(resultToShow(viewFor(s, you), null)?.won).toBe(true);
  });

  it('keeps it on a phone until its own tap, though the partner has gone on to the setup', () => {
    const next = must(wonNight(), 1, { t: 'again' });
    expect(next.phase).toBe('setup');
    const v = viewFor(next, 0);
    expect(resultToShow(v, null)?.game).toBe(next.last!.game);
    expect(resultToShow(v, next.last!.game)).toBeNull();
  });

  it('is not shown over an intro or a table of the next night', () => {
    let s = must(wonNight(), 0, { t: 'again' });
    for (const q of [0, 1] as Seat[]) s = must(s, q, { t: 'ready', on: true });
    expect(s.phase).toBe('intro');
    expect(resultToShow(viewFor(s, 0), null)).toBeNull();
  });
});
