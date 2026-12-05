import { describe, expect, it } from 'vitest';
import { applyIntent, decodeGame, encodeGame, newGame, redactFor } from '../src/engine/index.ts';
import { mulberry32, hash32 } from '../src/shared/rng.ts';
import type { Seat } from '../src/shared/types.ts';
import { parseIntent, parseIntent2, RULESETS } from './rulesets.ts';
import { nextIntent, TEST_PAIRS } from './testkit.ts';

describe('pax adapter', () => {
  it('gives exactly the states the direct engine calls give for a scripted game', () => {
    const pax = RULESETS.pax;
    const pair = TEST_PAIRS[0];
    const opts = { seed: 11, firstSeed: 11, gameIndex: 0, mapMode: 'different' as const, pairs: TEST_PAIRS };
    let direct = newGame({ seed: 11, pair, swap: false, sameMap: false });
    let via = pax.newGame(opts);
    expect(via).toEqual(direct);
    expect(pax.newGame({ ...opts, gameIndex: 1, mapMode: 'same' })).toEqual(newGame({ seed: 11, pair, swap: true, sameMap: true }));
    expect(hash32(11)).toBeGreaterThanOrEqual(0);
    const rng = mulberry32(5);
    let steps = 0;
    while (direct.phase !== 'over' && steps++ < 4000) {
      for (const seat of [0, 1] as Seat[]) {
        const intent = nextIntent(direct, seat, rng);
        if (!intent) continue;
        const a = applyIntent(direct, seat, intent);
        const b = pax.apply(via, seat, intent);
        expect(b).toEqual(a);
        if (a.ok && b.ok) { direct = a.state; via = b.state; }
        expect(pax.redact(via, seat)).toEqual(redactFor(direct, seat));
      }
    }
    expect(direct.phase).toBe('over');
    expect(pax.isOver(via)).toBe(true);
    expect(pax.encode(via)).toBe(encodeGame(direct));
    expect(pax.decode(pax.encode(via))).toEqual(decodeGame(encodeGame(direct)));
  });

  it('parseIntent is the v1 parser', () => {
    expect(parseIntent({ t: 'done' })).toEqual({ t: 'done' });
    expect(parseIntent({ t: 'ready' })).toBeNull();
    expect(parseIntent({ t: 'act', action: { t: 'piece', die: 0, kind: 'straight', cell: 3, rot: 1 } })).not.toBeNull();
  });
});

describe('night parseIntent', () => {
  const die = { t: 'die', die: 2, kind: 'railC', cell: 24, rot: 3, flip: true };
  const special = { t: 'special', kind: 'roadFork', cell: 0, rot: 0, flip: false };
  it('accepts every valid Intent2 shape', () => {
    expect(parseIntent2({ t: 'act', action: die })).toEqual({ t: 'act', action: die });
    expect(parseIntent2({ t: 'act', action: special })).toEqual({ t: 'act', action: special });
    for (const t of ['undo', 'reset', 'done', 'ready']) expect(parseIntent2({ t })).toEqual({ t });
    for (const kind of ['railS', 'railC', 'railT', 'roadS', 'roadC', 'roadT', 'stS', 'stC', 'via']) {
      expect(parseIntent2({ t: 'act', action: { ...die, kind } })).not.toBeNull();
    }
    for (const kind of ['roadFork', 'railFork', 'roadCross', 'railCross', 'stCorner', 'stThrough']) {
      expect(parseIntent2({ t: 'act', action: { ...special, kind } })).not.toBeNull();
    }
    expect(parseIntent2({ t: 'act', action: { ...die, cell: 0, die: 0, rot: 0 } })).not.toBeNull();
    expect(parseIntent2({ t: 'act', action: { ...die, cell: 48, die: 3 } })).not.toBeNull();
    // the expansion dice are dice 4..7 and carry the expansion kinds
    for (const [d, kind] of [[4, 'riverS'], [5, 'bridgeRail'], [6, 'pierBoth'], [7, 'lakeT']] as const) {
      expect(parseIntent2({ t: 'act', action: { ...die, die: d, kind } })).not.toBeNull();
    }
    expect(parseIntent2({ t: 'act', action: { ...die, die: 4, kind: 'lakeF' } })).toBeNull();           // the auto-fill is on no die
  });
  it('rejects wrong types, ranges, unknown kinds and extra-long input', () => {
    const bad: unknown[] = [
      null, 5, 'done', [], {}, { t: 'nope' }, { t: 'act' }, { t: 'act', action: null },
      { t: 'act', action: { ...die, cell: 49 } }, { t: 'act', action: { ...die, cell: -1 } }, { t: 'act', action: { ...die, cell: 1.5 } },
      { t: 'act', action: { ...die, cell: '3' } }, { t: 'act', action: { ...die, rot: 4 } }, { t: 'act', action: { ...die, die: 8 } }, { t: 'act', action: { ...die, die: -1 } },
      { t: 'act', action: { ...die, flip: 1 } }, { t: 'act', action: { ...die, flip: undefined } },
      { t: 'act', action: { ...die, kind: 'kingsX' } }, { t: 'act', action: { ...special, kind: 'railS' } },
      { t: 'act', action: { ...die, kind: 'straight' } }, { t: 'act', action: { ...die, kind: 7 } },
      { t: 'act', action: { ...die, kind: 'x'.repeat(100000) } }, { t: 'act', action: { t: 'floo', die: 3, cell: 1 } },
      { t: 'act', action: { ...special, t: 'piece' } },
    ];
    for (const x of bad) expect(parseIntent2(x)).toBeNull();
  });
  it('drops extra fields', () => {
    expect(parseIntent2({ t: 'done', evil: 1 })).toEqual({ t: 'done' });
  });
});
