import { describe, expect, it } from 'vitest';
import type { GameState } from '../shared/types';
import { newGame } from './engine';
import { bothReady, ok, put, started } from './testkit';
import { viewFor } from './view';

/** Seat 1 has hired, moved, bought a card, gone up and queued an event: seat 0 must not notice. */
function midRecruit(): GameState {
  const s = started(6);
  s.players[0].coins = 20;
  s.players[1].coins = 20;
  s.players[0].staff = ['toby', 'roy', 'oscar'];
  ok(s, 0, { t: 'buy', slot: 0 });
  s.players[1].staff = ['meredith', 'stanley', 'creed'];
  return s;
}

describe('viewFor', () => {
  it('shows nothing of the opponent that changes while they recruit', () => {
    const s = midRecruit();
    bothReady(s);                                                       // a first battle, so the opponent has a visible past
    ok(s, 0, { t: 'seen' }); ok(s, 1, { t: 'seen' });
    s.players[0].coins = 20; s.players[1].coins = 20;
    s.players[1].staff = ['meredith', 'stanley', 'creed'];
    s.players[1].cards = ['pretzel', 'petty', 'wuphf'];
    const before = JSON.stringify(viewFor(s, 0));
    ok(s, 1, { t: 'buy', slot: 0 });
    ok(s, 1, { t: 'buy', slot: 1 });
    ok(s, 1, { t: 'move', uid: s.players[1].board[0].uid, to: 1 });
    ok(s, 1, { t: 'buyCard', slot: 1 });
    ok(s, 1, { t: 'up' });
    s.players[1].events.push({ card: 'party', ally: false });
    s.players[1].hand = ['training'];
    s.players[1].bonus = ['jim', 'kevin', 'erin'];
    s.players[1].golds = 4;
    expect(JSON.stringify(viewFor(s, 0))).toBe(before);
    const after = JSON.stringify(viewFor(s, 0));
    for (const u of s.players[1].board) expect(after).not.toContain(`"uid":${u.uid},`);
  });
  it('the only change when seat 1 presses ready is opp.ready', () => {
    const s = midRecruit();
    const a = viewFor(s, 0);
    ok(s, 1, { t: 'ready', on: true });
    const b = viewFor(s, 0);
    expect(b.opp.ready).toBe(true);
    expect({ ...b, opp: { ...b.opp, ready: false } }).toEqual(a);
  });
  it('never has the secret keys', () => {
    const s = midRecruit();
    for (const seat of [0, 1] as const) {
      const text = JSON.stringify(viewFor(s, seat));
      for (const k of ['"seed"', '"rs"', '"pool"', '"supply"', '"golds"', '"bonusQueue"', '"seen"']) expect(text).not.toContain(k);
      expect(Object.keys(viewFor(s, seat)).sort()).toEqual(['again', 'battle', 'history', 'me', 'opp', 'phase', 'round', 'seat', 'start', 'v', 'winner']);
    }
  });
  it('my own deck and discard are sorted by id', () => {
    const s = started(3);
    const v = viewFor(s, 0);
    expect(v.me.deck).toEqual([...v.me.deck].sort());
    expect(v.me.deck).toEqual([...s.players[0].deck].sort());
    expect(v.me.discard).toEqual([...v.me.discard].sort());
  });
  it('shows my own state in full', () => {
    const s = started(3);
    put(s, 0, 'toby');
    s.players[0].events.push({ card: 'party', ally: true });
    const v = viewFor(s, 0);
    expect(v.me.board).toEqual(s.players[0].board);
    expect(v.me.events).toEqual(['party']);
    expect(v.me.hand).toEqual(s.players[0].hand);
    expect(v.me.staff).toEqual(s.players[0].staff);
    expect(v.me.coins).toBe(s.players[0].coins);
    expect(v.seat).toBe(0);
    expect(viewFor(s, 1).seat).toBe(1);
  });
  it('the opponent shows branch, health, and before the first battle nothing else', () => {
    const s = started(3);
    put(s, 1, 'karen');
    const v = viewFor(s, 0);
    expect(v.opp).toEqual({ branch: 'stamford', health: 40, ready: false, floor: 1, board: [] });
  });
  it('after a battle: the opponent board and floor are as of that battle', () => {
    const s = started(3);
    const k = put(s, 1, 'karen');
    s.players[1].coins = 30;
    s.players[0].coins = 30;
    s.players[1].floor = 3;
    bothReady(s);
    s.players[1].floor = 4;
    s.players[1].board.reverse();
    const v = viewFor(s, 0);
    expect(v.opp.floor).toBe(3);
    expect(v.opp.board.map((u) => u.uid)).toEqual([k.uid]);
    expect(v.opp.board).toEqual(s.battle!.start[1]);
  });
  it('the battle is shown until the seat has seen it', () => {
    const s = started(3);
    put(s, 0, 'toby');
    bothReady(s);
    expect(viewFor(s, 0).battle).toEqual(s.battle);
    ok(s, 0, { t: 'seen' });
    expect(viewFor(s, 0).battle).toBeNull();
    expect(viewFor(s, 1).battle).not.toBeNull();
  });
  it('the done phase reveals the opponent floor; setup has an empty view', () => {
    const s = newGame(1);
    const v = viewFor(s, 0);
    expect(v.phase).toBe('setup');
    expect(v.opp.board).toEqual([]);
    expect(v.me.board).toEqual([]);
  });
  it('does not alias the state (mutating a view leaves the game alone)', () => {
    const s = started(3);
    put(s, 0, 'toby');
    const v = viewFor(s, 0);
    v.me.board[0].atk = 99;
    v.me.hand.push('x');
    expect(s.players[0].board[0].atk).toBe(2);
    expect(s.players[0].hand).not.toContain('x');
  });
});
