import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RULES } from '../content/cards';
import { newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { Snapshot } from '../shared/session';
import type { GameView } from '../shared/types';
import { IDLE_SNAPSHOT, useApp } from '../state/store';
import { debugHooks } from './debugApi';
import { installReveal, markRevealed, revealDue, revealKey, wasRevealed } from './revealControl';

const playing = viewFor(RULES, newGame(RULES, 3, { first: 0, now: 0 }), 0);
const done: GameView = { ...playing, phase: 'done', yourTurn: false };
const snap = (view: GameView, code: string | null): Snapshot => ({ ...IDLE_SNAPSHOT, status: 'game', code, view });

describe('revealControl', () => {
  const kept = new Map<string, string>();
  beforeEach(() => {
    kept.clear();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); },
    });
    useApp.getState().reset();
    useApp.setState({ snap: IDLE_SNAPSHOT });
    installReveal();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is due once per game and room, and remembered over a reload', () => {
    expect(revealKey(null, 0)).toBe('tribe.revealed.local.0');
    expect(revealDue('1111', 0)).toBe(true);
    markRevealed('1111', 0);
    expect(revealDue('1111', 0)).toBe(false);
    expect(revealDue('1111', 1)).toBe(true);
    expect(revealDue('ABCD', 0)).toBe(true);
    useApp.getState().reset();   // a reload: only sessionStorage is left
    expect(wasRevealed('1111', 0)).toBe(true);
  });
  it('is not due under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(revealDue(null, 0)).toBe(false);
  });
  it('is skipped by the debug hook for the game on the screen', () => {
    useApp.setState({ snap: snap(done, '1111') });
    debugHooks.revealSkip();
    expect(wasRevealed('1111', 0)).toBe(true);
  });
  it('is forgotten when a game of the same number is being played again', () => {
    markRevealed(null, 0);
    useApp.setState({ snap: snap(done, null) });
    expect(wasRevealed(null, 0)).toBe(true);
    useApp.setState({ snap: snap(playing, null) });
    expect(wasRevealed(null, 0)).toBe(false);
    expect(kept.size).toBe(0);
  });
});
