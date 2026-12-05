import { describe, expect, it } from 'vitest';
import type { Action, PayEvent } from '../shared/types';
import { buyScript, eventGap, rollScript, scriptFor, tumbleFace } from './rollScript';

const ev = (n: number): PayEvent[] => Array.from({ length: n }, (_, i) => ({ k: 'bank', to: 0, from: null, card: `c${i}`, count: 1, amount: i + 1, short: 0 }));
const roll = (events: PayEvent[], waits = false): Extract<Action, { act: 'roll' }> => ({ seq: 5, seat: 0, act: 'roll', dice: [3, 4], again: false, waits, events, coins: [5, 5] });
const keep = (events: PayEvent[]): Extract<Action, { act: 'keep' }> => ({ seq: 6, seat: 0, act: 'keep', dice: [3, 4], events, coins: [5, 5] });

describe('rollScript', () => {
  it('tumbles only for a roll, lands at 700 ms', () => {
    const r = rollScript(roll(ev(1)));
    expect(r.steps[0]).toEqual({ at: 0, kind: 'tumble' });
    expect(r.steps.find((s) => s.kind === 'land')!.at).toBe(700);
    const k = rollScript(keep(ev(1)));
    expect(k.steps.some((s) => s.kind === 'tumble')).toBe(false);
    expect(k.steps[0]).toEqual({ at: 0, kind: 'land' });
  });

  it('a waiting throw ends at the landing', () => {
    const r = rollScript(roll([], true));
    expect(r.steps.map((s) => s.kind)).toEqual(['tumble', 'land']);
    expect(r.end).toBe(700);
  });

  it('event i is at 1000 + i x gap; gap is clamped to 250..550', () => {
    expect(eventGap(1)).toBe(550);
    expect(eventGap(5)).toBe(480);
    expect(eventGap(12)).toBe(250);
    for (const n of [1, 5, 12]) {
      const r = rollScript(roll(ev(n)));
      const at = r.steps.filter((s) => s.kind === 'event').map((s) => s.at);
      expect(at).toHaveLength(n);
      at.forEach((t, i) => expect(t).toBe(1000 + i * eventGap(n)));
    }
  });

  it('coins land 350 ms after their event, the light fades 300 ms after the last event, and the total length follows', () => {
    const r = rollScript(roll(ev(5)));
    const last = 1000 + 4 * 480;
    expect(r.steps.find((s) => s.kind === 'fade')!.at).toBe(last + 300);
    const coins = r.steps.filter((s) => s.kind === 'coins');
    expect(coins[4].at).toBe(last + 350);
    expect(r.end).toBeGreaterThanOrEqual(last + 350);
    const total = [rollScript(roll(ev(1))).end, rollScript(roll(ev(5))).end, rollScript(roll(ev(12))).end];
    expect(total[0]).toBeLessThan(1700);
    expect(total[2]).toBeLessThan(4200);
  });

  it('a keep is the same timeline shifted by the landing', () => {
    const a = rollScript(roll(ev(3))).steps.filter((s) => s.kind === 'event').map((s) => s.at);
    const b = rollScript(keep(ev(3))).steps.filter((s) => s.kind === 'event').map((s) => s.at);
    b.forEach((t, i) => expect(t).toBe(a[i] - 700));
  });

  it('flights are min(amount, 5) coins', () => {
    const r = rollScript(roll(ev(7)));
    const fl = r.steps.filter((s) => s.kind === 'event').map((s) => (s.kind === 'event' ? s.flights : -1));
    expect(fl).toEqual([1, 2, 3, 4, 5, 5, 5]);
  });

  it('instant: every step at 0, no tumble, no flights', () => {
    const r = rollScript(roll(ev(3)), 'instant');
    expect(r.steps.every((s) => s.at === 0)).toBe(true);
    expect(r.steps.some((s) => s.kind === 'tumble')).toBe(false);
    expect(r.end).toBe(0);
    expect(r.steps.filter((s) => s.kind === 'coins')).toHaveLength(3);
  });

  it('buy and build take 500 ms, pass has no payment', () => {
    const buy: Action = { seq: 1, seat: 0, act: 'buy', card: 'herbs', cost: 2, extraTurn: false };
    expect(buyScript(buy).end).toBe(500);
    expect(buyScript(buy).steps.map((s) => s.kind)).toEqual(['drop', 'pay']);
    const pass: Action = { seq: 1, seat: 0, act: 'pass', extraTurn: false };
    expect(scriptFor(pass).steps.map((s) => s.kind)).toEqual(['drop']);
  });

  it('tumble faces come from the action seq: equal on both phones, 1..6', () => {
    for (let tick = 0; tick < 12; tick++) {
      for (let d = 0; d < 2; d++) {
        const f = tumbleFace(5, tick, d);
        expect(f).toBe(tumbleFace(5, tick, d));
        expect(f).toBeGreaterThanOrEqual(1);
        expect(f).toBeLessThanOrEqual(6);
      }
    }
    const a = Array.from({ length: 12 }, (_, t) => tumbleFace(5, t, 0)).join('');
    const b = Array.from({ length: 12 }, (_, t) => tumbleFace(6, t, 0)).join('');
    expect(a).not.toBe(b);
  });
});
