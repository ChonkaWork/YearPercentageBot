import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot';
import { RULES } from '../content/rules';
import { applyIntent, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { GameState, GameView, Seat } from '../shared/types';
import { previewOf, stillLegal, tapGroup, tapTarget, shelvesFor } from './pick';

function viewWith(f: (s: GameState) => void, seat: Seat = 0): GameView {
  const s = newGame(RULES, 3, { first: 0 });
  f(s);
  return viewFor(RULES, s, seat);
}
const plain = viewWith(() => {});
const tray = plain.trays[0];
const kind = tray[0];

describe('tapGroup', () => {
  it('selects, deselects on the same group, moves on another', () => {
    const a = tapGroup(plain, null, 0, kind);
    expect(a).toEqual({ from: 0, color: kind, to: null });
    expect(tapGroup(plain, a, 0, kind)).toBeNull();
    const other = plain.trays[1][0];
    expect(tapGroup(plain, { ...a!, to: 2 }, 1, other)).toEqual({ from: 1, color: other, to: null });
    expect(tapGroup(plain, a, 'center', kind)).toEqual({ from: 'center', color: kind, to: null });
  });
});

describe('tapTarget', () => {
  it('accepts the shards always, a free shelf, and gives the three reasons', () => {
    const v = viewWith((s) => {
      s.players[0].shelves[0] = { color: 'ochre', n: 1 };           // full
      s.players[0].shelves[1] = { color: 'cobalt', n: 1 };          // other kind
      s.players[0].wall[2][RULES.layout[2].indexOf('green')] = 'green';   // row 3 has green
    });
    const sel = { from: 0 as const, color: 'green' as const, to: null };
    expect(tapTarget(RULES, v, sel, 'floor')).toEqual({ sel: { ...sel, to: 'floor' } });
    expect(tapTarget(RULES, v, sel, 3)).toEqual({ sel: { ...sel, to: 3 } });
    expect(tapTarget(RULES, v, sel, 0)).toEqual({ why: 'whyShelfFull' });
    expect(tapTarget(RULES, v, sel, 1)).toEqual({ why: 'whyShelfColor' });
    expect(tapTarget(RULES, v, sel, 2)).toEqual({ why: 'whyRowHas' });
    expect(shelvesFor(RULES, v, sel)).toEqual({ lit: [3, 4], dim: [0, 1, 2] });
  });
});

describe('previewOf and stillLegal', () => {
  it('is null without a target and counts the overflow', () => {
    const sel = { from: 0 as const, color: kind, to: null as number | 'floor' | null };
    expect(previewOf(RULES, plain, sel)).toBeNull();
    const n = tray.filter((t) => t === kind).length;
    const p = previewOf(RULES, plain, { ...sel, to: 0 })!;
    expect(p.n).toBe(n);
    expect(p.placed).toBe(1);
    expect(p.broke).toBe(n - 1);
  });
  it('stillLegal follows the view', () => {
    const sel = { from: 0 as const, color: kind, to: 4 as const };
    expect(stillLegal(RULES, plain, sel)).toBe(true);
    expect(stillLegal(RULES, plain, { ...sel, color: plain.trays[0].includes('cream') ? 'cobalt' : 'cream', to: 'floor' })).toBe(false);
    expect(stillLegal(RULES, viewWith(() => {}, 1), sel)).toBe(false);          // not my turn
    const blocked = viewWith((s) => { s.players[0].shelves[4] = { color: 'ochre' === kind ? 'cobalt' : 'ochre', n: 1 }; });
    expect(stillLegal(RULES, blocked, sel)).toBe(false);
    expect(stillLegal(RULES, blocked, { ...sel, to: 'floor' })).toBe(true);
  });
});

describe('previewOf equals the engine', () => {
  it('along 30 bot games on both stoves', () => {
    let checked = 0;
    for (let seed = 1; seed <= 30; seed++) {
      let s = newGame(RULES, seed, { free: seed % 2 === 0 });
      for (let guard = 0; guard < 400 && s.phase !== 'done'; guard++) {
        const seat: Seat = s.phase === 'draft' ? s.turn : (viewFor(RULES, s, 0).toPlace[0] ? 0 : 1);
        const intent = chooseIntent(RULES, viewFor(RULES, s, seat), 'greedy');
        const v = viewFor(RULES, s, seat);
        const pre = intent.t === 'pick' ? previewOf(RULES, v, { from: intent.from, color: intent.color, to: intent.to }) : null;
        const r = applyIntent(RULES, s, seat, intent, 0);
        if (!r.ok) throw new Error(r.error);
        if (pre && intent.t === 'pick') {
          const pick = [...r.state.log].reverse().find((x) => x.k === 'pick' && x.seat === seat);
          if (pick && pick.k === 'pick') {
            expect({ n: pick.n, placed: pick.placed, broke: pick.broke, spilled: pick.spilled, rooster: pick.rooster })
              .toEqual({ n: pre.n, placed: pre.placed, broke: pre.broke, spilled: pre.spilled, rooster: pre.rooster });
            checked++;
          }
        }
        s = r.state;
      }
    }
    expect(checked).toBeGreaterThan(500);
  });
});
