import { beforeEach, describe, expect, it } from 'vitest';
import type { Session2Snapshot } from '../shared/session';
import type { Game2State } from '../shared/types2';
import { newGame2 } from '../engine2';
import { useGame } from '../state';
import { endReveal, resetRevealFlow, revealDebug, revealDue, setActivePlayer } from './revealFlow';

const snap = (g: Game2State | null): Session2Snapshot => ({
  status: 'playing', mode: 'solo', link: 'local', code: null, seat: 0, names: ['A', 'B'], connected: [true, true],
  game: g, rematch: [false, false], openRooms: [], lastError: null, mapMode: null, rules: 'night',
});
const phase = (seed: number, p: Game2State['phase']): Game2State => ({ ...newGame2({ seed }), phase: p });
const put = (g: Game2State | null): void => useGame.getState().setSession2(g ? snap(g) : null);

describe('revealFlow: who plays the reveal', () => {
  beforeEach(() => { resetRevealFlow(); put(null); });

  it('a client that saw sealed -> over has the reveal due, once', () => {
    put(phase(5, 'place'));
    put(phase(5, 'sealed'));
    expect(revealDue(5)).toBe(false);
    put(phase(5, 'over'));
    expect(revealDue(5)).toBe(true);
    endReveal(5);
    expect(revealDue(5)).toBe(false);
  });

  it('a page that loads into an over game shows the results at once (no reveal due)', () => {
    put(phase(6, 'over'));
    expect(revealDue(6)).toBe(false);
  });

  it('only the seed that was sealed is due, and a new sealed phase resets it', () => {
    put(phase(7, 'sealed'));
    put(phase(7, 'over'));
    expect(revealDue(8)).toBe(false);
    put(phase(9, 'sealed'));
    put(phase(9, 'over'));
    expect(revealDue(9)).toBe(true);
    put(phase(9, 'sealed'));
    expect(revealDue(9)).toBe(false);
  });
});

describe('revealDebug', () => {
  it('answers with no player and skips nothing', () => {
    setActivePlayer(null);
    expect(revealDebug.reveal()).toMatchObject({ done: false, total: 0 });
    revealDebug.revealSkip();
  });
});
