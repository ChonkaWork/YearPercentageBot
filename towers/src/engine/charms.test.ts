// One block per charm with hand-built positions (docs/PLAN.md 3.3, 11.1): what it allows and, line by line, what it does not.
import { describe, expect, it } from 'vitest';
import { decodeTurn, RULE_PARAMS, usesCharm } from './core.ts';
import { applyIntent, legalTurns, newGame, turnOptions } from './engine.ts';
import type { GameState, PowerId, Seat, Step } from '../shared/types.ts';

const cell = (x: number, y: number): number => x + 5 * y;
const mv = (w: 0 | 1, c: number): Step => ({ k: 'move', w, c });
const bd = (w: 0 | 1, c: number): Step => ({ k: 'build', w, c });
const bt = (w: 0 | 1, c: number): Step => ({ k: 'butt', w, c });
const rz = (w: 0 | 1, c: number): Step => ({ k: 'raze', w, c });
const wb = (w: 0 | 1, c: number): Step => ({ k: 'web', w, c });

/** A play-phase position, seat 0 to move with the charm `id` (one use). Witch 1 of seat 0 is far away in the corner by default. */
function pos(id: PowerId | null, o: { w0?: [number, number]; w1?: [number, number]; levels?: Record<number, number>; turn?: Seat } = {}): GameState {
  const s = newGame(1, { first: 0 });
  s.phase = 'play';
  s.witches = [o.w0 ?? [cell(2, 2), cell(0, 0)], o.w1 ?? [cell(4, 4), cell(4, 0)]];
  for (const [c, l] of Object.entries(o.levels ?? {})) s.board[Number(c)] = l;
  s.powers = [id, null];
  s.charges = [id ? RULE_PARAMS.uses[id] : 0, 0];
  s.turn = o.turn ?? 0;
  return s;
}
const run = (s: GameState, seat: Seat, ...steps: Step[]) => applyIntent(s, seat, { t: 'turn', steps });
const legal = (s: GameState, ...steps: Step[]): boolean => run(s, s.turn, ...steps).ok;
function must(s: GameState, ...steps: Step[]): GameState {
  const r = run(s, s.turn, ...steps);
  if (!r.ok) throw new Error(`rejected ${r.error}: ${JSON.stringify(steps)}`);
  return r.state;
}
/** The charm is spent: the log says so, the charge is gone and seat 0 has no charm turn left. */
function spent(s: GameState): void {
  expect(s.log.at(-1)?.charm).toBe(true);
  expect(s.charges[0]).toBe(0);
  if (s.phase === 'play') expect(legalTurns({ ...s, turn: 0 }).some(usesCharm)).toBe(false);
}

describe('Мітла (mitla)', () => {
  const c0 = cell(2, 2), foe = cell(3, 2), land = cell(4, 2);
  const base = (levels: Record<number, number> = {}) => pos('mitla', { w0: [c0, cell(0, 0)], w1: [foe, cell(4, 4)], levels });
  it('jumps over a neighbouring witch to the cell straight behind her, then builds as usual', () => {
    const s = must(base(), mv(0, land), bd(0, cell(4, 3)));
    expect(s.witches[0][0]).toBe(land);
    expect(s.witches[1][0]).toBe(foe);
    expect(s.board[cell(4, 3)]).toBe(1);
    const rec = s.log.at(-1)!;
    expect(rec.steps[0]).toMatchObject({ k: 'move', from: c0, to: land, jump: true });
    spent(s);
  });
  it('also over her own witch', () => {
    const s = pos('mitla', { w0: [c0, foe], w1: [cell(4, 4), cell(0, 4)] });
    expect(legal(s, mv(0, land), bd(0, cell(4, 3)))).toBe(true);
  });
  it('the landing cell must be free, without a pumpkin and not higher than her own', () => {
    expect(legal(base({ [land]: 1 }), mv(0, land), bd(0, cell(4, 3)))).toBe(false);          // higher
    expect(legal(base({ [land]: 4 }), mv(0, land), bd(0, cell(4, 3)))).toBe(false);          // pumpkin
    expect(legal(pos('mitla', { w0: [c0, cell(0, 0)], w1: [foe, land] }), mv(0, land), bd(0, cell(4, 3)))).toBe(false);   // occupied
    expect(legal(base({ [c0]: 1, [land]: 1 }), mv(0, land), bd(0, cell(4, 3)))).toBe(true);   // level
    expect(legal(base({ [c0]: 2, [land]: 0 }), mv(0, land), bd(0, cell(4, 3)))).toBe(true);   // lower
  });
  it('needs a witch to jump over, a build afterwards, and the cell straight behind (not a knight move)', () => {
    expect(legal(pos('mitla', { w0: [c0, cell(0, 0)], w1: [cell(4, 4), cell(4, 0)] }), mv(0, land), bd(0, cell(4, 3)))).toBe(false);
    expect(legal(base(), mv(0, land))).toBe(false);
    expect(legal(base(), mv(0, cell(4, 1)), bd(0, cell(4, 3)))).toBe(false);
  });
  it('a jump never wins, and once spent it is gone', () => {
    const s = base({ [c0]: 2, [land]: 2 });
    expect(must(s, mv(0, land), bd(0, cell(4, 3))).phase).toBe('play');
    expect(turnOptions(legalTurns(base()), []).next.some((x) => x.charm && x.c === land)).toBe(true);
    expect(turnOptions(legalTurns(base()), []).next.some((x) => !x.charm && x.c === land)).toBe(false);
  });
});

describe('Чорний кіт (kit)', () => {
  const c0 = cell(2, 2);
  it('after a step, instead of building, a second step: level or down, not back', () => {
    const s = pos('kit', { levels: { [cell(3, 2)]: 1, [cell(4, 2)]: 0 } });
    const t = must(s, mv(0, cell(3, 2)), mv(0, cell(4, 2)));
    expect(t.witches[0][0]).toBe(cell(4, 2));
    spent(t);
    expect(legal(s, mv(0, cell(3, 2)), mv(0, cell(4, 3)))).toBe(true);
    expect(legal(s, mv(0, cell(3, 2)), mv(0, c0))).toBe(false);          // not back
  });
  it('the second step is never up, and it replaces the build', () => {
    expect(legal(pos('kit', { levels: { [cell(4, 2)]: 1 } }), mv(0, cell(3, 2)), mv(0, cell(4, 2)))).toBe(false);   // up
    expect(legal(pos('kit', { levels: { [cell(3, 2)]: 1, [cell(4, 2)]: 1 } }), mv(0, cell(3, 2)), mv(0, cell(4, 2)))).toBe(true);   // level
    expect(legal(pos('kit', {}), mv(0, cell(3, 2)), mv(0, cell(4, 2)), bd(0, cell(4, 3)))).toBe(false);
    expect(legal(pos('kit', { levels: { [cell(4, 2)]: 4 } }), mv(0, cell(3, 2)), mv(0, cell(4, 2)))).toBe(false);   // pumpkin
  });
  it('a normal turn stays possible and does not spend the charm', () => {
    const t = must(pos('kit'), mv(0, cell(3, 2)), bd(0, cell(4, 2)));
    expect(t.charges[0]).toBe(1);
    expect(t.log.at(-1)?.charm).toBe(false);
  });
  it('the options flag the second step as the charm step', () => {
    const o = turnOptions(legalTurns(pos('kit')), [mv(0, cell(3, 2))]);
    expect(o.next.filter((x) => x.k === 'move').every((x) => x.charm)).toBe(true);
    expect(o.next.filter((x) => x.k === 'build').every((x) => !x.charm)).toBe(true);
  });
});

describe('Жаба (zhaba)', () => {
  it('a witch on the ground after her step builds the first floor under herself and rises with it', () => {
    const s = must(pos('zhaba'), mv(0, cell(3, 2)), bd(0, cell(3, 2)));
    expect(s.board[cell(3, 2)]).toBe(1);
    expect(s.witches[0][0]).toBe(cell(3, 2));
    expect(s.log.at(-1)!.steps[1]).toMatchObject({ k: 'build', self: true, level: 1 });
    spent(s);
  });
  it('only from the ground, only the first floor', () => {
    expect(legal(pos('zhaba', { levels: { [cell(3, 2)]: 1 } }), mv(0, cell(3, 2)), bd(0, cell(3, 2)))).toBe(false);
    expect(legal(pos('zhaba', { levels: { [cell(3, 2)]: 2, [cell(2, 2)]: 1 } }), mv(0, cell(3, 2)), bd(0, cell(3, 2)))).toBe(false);
  });
  it('a normal build next to her is still a normal turn', () => {
    expect(must(pos('zhaba'), mv(0, cell(3, 2)), bd(0, cell(4, 2))).charges[0]).toBe(1);
  });
});

describe('Цап (tsap)', () => {
  const from = cell(1, 2), stand = cell(2, 2), victim = cell(3, 2), behind = cell(4, 2);
  const s0 = (levels: Record<number, number> = {}, w1: [number, number] = [victim, cell(4, 4)]) => pos('tsap', { w0: [from, cell(0, 0)], w1, levels });
  it('butts a neighbouring enemy witch one cell straight away, instead of building', () => {
    const t = must(s0(), mv(0, stand), bt(0, victim));
    expect(t.witches[1][0]).toBe(behind);
    expect(t.witches[0][0]).toBe(stand);
    expect(t.log.at(-1)!.steps[1]).toMatchObject({ k: 'butt', from: victim, to: behind });
    spent(t);
    expect(legal(s0(), mv(0, stand), bt(0, victim), bd(0, cell(2, 1)))).toBe(false);   // it replaces the build
  });
  it('only along a row or a column, never diagonally', () => {
    expect(legal(s0({}, [cell(3, 3), cell(4, 4)]), mv(0, stand), bt(0, cell(3, 3)))).toBe(false);
    expect(legal(s0({}, [cell(2, 3), cell(4, 4)]), mv(0, stand), bt(0, cell(2, 3)))).toBe(true);   // a column
  });
  it('the cell behind must be on the board, free and without a pumpkin; its height does not matter', () => {
    expect(legal(pos('tsap', { w0: [cell(2, 2), cell(0, 0)], w1: [cell(4, 2), cell(4, 4)] }), mv(0, cell(3, 2)), bt(0, cell(4, 2)))).toBe(false);   // off the board
    expect(legal(s0({}, [victim, behind]), mv(0, stand), bt(0, victim))).toBe(false);                    // occupied
    expect(legal(s0({ [behind]: 4 }), mv(0, stand), bt(0, victim))).toBe(false);                         // pumpkin
    expect(legal(s0({ [behind]: 3 }), mv(0, stand), bt(0, victim))).toBe(true);                          // a tall tower is fine
  });
  it('only an enemy witch can be butted', () => {
    const own = pos('tsap', { w0: [from, victim], w1: [cell(4, 4), cell(0, 4)] });
    expect(legal(own, mv(0, stand), bt(0, victim))).toBe(false);
  });
  it('a witch butted onto a third floor does not win', () => {
    const t = must(s0({ [behind]: 3, [victim]: 2 }), mv(0, stand), bt(0, victim));
    expect(t.phase).toBe('play');
    expect(t.winner).toBeNull();
    expect(t.witches[1][0]).toBe(behind);
  });
});

describe('Павук (pavuk)', () => {
  const stand = cell(3, 2), webbed = cell(4, 2);
  it('after a step, instead of building, covers a neighbouring free cell with 0-2 floors with a web', () => {
    for (const lv of [0, 1, 2]) {
      const t = must(pos('pavuk', { levels: { [webbed]: lv } }), mv(0, stand), wb(0, webbed));
      expect(t.web).toEqual([webbed, -1]);
      spent(t);
    }
    expect(legal(pos('pavuk'), mv(0, stand), wb(0, webbed), bd(0, cell(4, 3)))).toBe(false);   // replaces the build
  });
  it('never a third floor, a pumpkin or an occupied cell', () => {
    expect(legal(pos('pavuk', { levels: { [webbed]: 3 } }), mv(0, stand), wb(0, webbed))).toBe(false);
    expect(legal(pos('pavuk', { levels: { [webbed]: 4 } }), mv(0, stand), wb(0, webbed))).toBe(false);
    expect(legal(pos('pavuk', { w1: [webbed, cell(4, 4)] }), mv(0, stand), wb(0, webbed))).toBe(false);
  });
  it('blocks the step but not a build, and lasts one turn', () => {
    const t = must(pos('pavuk', { w1: [cell(4, 3), cell(4, 4)] }), mv(0, stand), wb(0, webbed));
    const foe = legalTurns(t);
    expect(foe.length).toBeGreaterThan(0);
    expect(foe.some((x) => decodeTurn(x).some((st) => st.k === 'move' && st.c === webbed))).toBe(false);
    expect(run(t, 1, mv(0, cell(3, 3)), bd(0, webbed)).ok).toBe(true);      // building on it is allowed
    expect(run(t, 1, mv(0, webbed), bd(0, cell(3, 3))).ok).toBe(false);     // stepping on it is not
    const after = must(t, mv(0, cell(3, 3)), bd(0, cell(2, 3)));
    expect(after.web).toEqual([webbed, -1]);
    const mine = must({ ...after }, mv(0, cell(2, 3)), bd(0, cell(1, 3)));
    expect(mine.web).toEqual([-1, -1]);
  });
});

describe('Ворон (voron)', () => {
  const stand = cell(3, 2);
  it('the build goes onto any free cell not next to the witch, as a first or second floor', () => {
    const far = cell(0, 4);
    const t = must(pos('voron'), mv(0, stand), bd(0, far));
    expect(t.board[far]).toBe(1);
    expect(t.log.at(-1)!.steps[1]).toMatchObject({ k: 'build', far: true });
    spent(t);
    const t2 = must(pos('voron', { levels: { [far]: 1 } }), mv(0, stand), bd(0, far));
    expect(t2.board[far]).toBe(2);
  });
  it('never a third floor or a pumpkin, never an occupied cell', () => {
    const far = cell(0, 4);
    expect(legal(pos('voron', { levels: { [far]: 2 } }), mv(0, stand), bd(0, far))).toBe(false);
    expect(legal(pos('voron', { levels: { [far]: 4 } }), mv(0, stand), bd(0, far))).toBe(false);
    expect(legal(pos('voron', { w1: [far, cell(4, 4)] }), mv(0, stand), bd(0, far))).toBe(false);
  });
  it('a build next to the witch is an ordinary build and keeps the charm', () => {
    const t = must(pos('voron', { levels: { [cell(4, 2)]: 2 } }), mv(0, stand), bd(0, cell(4, 2)));
    expect(t.charges[0]).toBe(1);
    expect(t.board[cell(4, 2)]).toBe(3);
  });
});

describe('Чортеня (chort)', () => {
  const c0 = cell(2, 2);
  it('builds next to herself first, then steps level or down', () => {
    const t = must(pos('chort'), bd(0, cell(3, 2)), mv(0, cell(1, 2)));
    expect(t.board[cell(3, 2)]).toBe(1);
    expect(t.witches[0][0]).toBe(cell(1, 2));
    expect(t.log.at(-1)!.steps.map((x) => x.k)).toEqual(['build', 'move']);
    spent(t);
  });
  it('may step onto the cell she has just raised when she stands as high', () => {
    expect(legal(pos('chort', { levels: { [c0]: 1 } }), bd(0, cell(3, 2)), mv(0, cell(3, 2)))).toBe(true);
    expect(legal(pos('chort'), bd(0, cell(3, 2)), mv(0, cell(3, 2)))).toBe(false);     // would be up
  });
  it('never up, so never a win', () => {
    expect(legal(pos('chort', { levels: { [cell(1, 2)]: 1 } }), bd(0, cell(3, 2)), mv(0, cell(1, 2)))).toBe(false);
    const s = pos('chort', { levels: { [c0]: 2, [cell(1, 2)]: 3 } });
    expect(legal(s, bd(0, cell(3, 2)), mv(0, cell(1, 2)))).toBe(false);
    expect(legal(s, bd(0, cell(3, 2)))).toBe(false);                                      // the step is mandatory
  });
});

describe('Кріт (krit)', () => {
  const stand = cell(3, 2), target = cell(4, 2);
  it('after a step, instead of building, takes the top floor off a neighbouring free cell with 1-3 floors', () => {
    for (const lv of [1, 2, 3]) {
      const t = must(pos('krit', { levels: { [target]: lv } }), mv(0, stand), rz(0, target));
      expect(t.board[target]).toBe(lv - 1);
      expect(t.log.at(-1)!.steps[1]).toMatchObject({ k: 'raze', level: lv - 1 });
      spent(t);
    }
    expect(legal(pos('krit', { levels: { [target]: 2 } }), mv(0, stand), rz(0, target), bd(0, cell(4, 3)))).toBe(false);
  });
  it('never a pumpkin, never bare ground, never a tower with a witch on it', () => {
    expect(legal(pos('krit', { levels: { [target]: 4 } }), mv(0, stand), rz(0, target))).toBe(false);
    expect(legal(pos('krit'), mv(0, stand), rz(0, target))).toBe(false);
    expect(legal(pos('krit', { levels: { [target]: 2 }, w1: [target, cell(4, 4)] }), mv(0, stand), rz(0, target))).toBe(false);
  });
  it('the options flag the raze as the charm step', () => {
    const o = turnOptions(legalTurns(pos('krit', { levels: { [target]: 2 } })), [mv(0, stand)]);
    expect(o.next.filter((x) => x.k === 'raze').every((x) => x.charm)).toBe(true);
  });
});

describe('Квочка (kvochka)', () => {
  it('a witch does not step and just builds next to herself', () => {
    const t = must(pos('kvochka'), bd(0, cell(3, 2)));
    expect(t.witches[0]).toEqual([cell(2, 2), cell(0, 0)]);
    expect(t.board[cell(3, 2)]).toBe(1);
    expect(t.log.at(-1)!.steps).toHaveLength(1);
    spent(t);
  });
  it('builds a pumpkin on a third floor, never on a pumpkin or an occupied cell, never far away', () => {
    expect(must(pos('kvochka', { levels: { [cell(3, 2)]: 3 } }), bd(0, cell(3, 2))).board[cell(3, 2)]).toBe(4);
    expect(legal(pos('kvochka', { levels: { [cell(3, 2)]: 4 } }), bd(0, cell(3, 2)))).toBe(false);
    expect(legal(pos('kvochka', { w1: [cell(3, 2), cell(4, 4)] }), bd(0, cell(3, 2)))).toBe(false);
    expect(legal(pos('kvochka'), bd(0, cell(4, 4)))).toBe(false);
  });
  it('is also a legal turn for a player who could not step at all', () => {
    const boxed = pos('kvochka', { w0: [cell(0, 0), cell(4, 4)], w1: [cell(2, 2), cell(2, 3)], levels: { [cell(1, 0)]: 4, [cell(0, 1)]: 4, [cell(1, 1)]: 2, [cell(3, 4)]: 4, [cell(4, 3)]: 4, [cell(3, 3)]: 2 } });
    expect(legalTurns(boxed).length).toBeGreaterThan(0);
    expect(legalTurns(boxed).every(usesCharm)).toBe(true);
    expect(legal(boxed, bd(0, cell(1, 1)))).toBe(true);
    // without the charm the same position is lost
    expect(legalTurns({ ...boxed, powers: [null, null], charges: [0, 0] })).toEqual([]);
  });
});

describe('Кочерга (kocherha)', () => {
  const stand = cell(2, 2);
  it('builds two cells away in a straight line (row, column or diagonal), whatever stands in between', () => {
    const s = pos('kocherha', { w0: [cell(1, 2), cell(0, 0)], levels: { [cell(2, 1)]: 4 } });
    const t = must(s, mv(0, stand), bd(0, cell(2, 0)));      // over a pumpkin
    expect(t.board[cell(2, 0)]).toBe(1);
    spent(t);
    for (const c of [cell(0, 2), cell(4, 2), cell(2, 4), cell(0, 0), cell(4, 0), cell(0, 4), cell(4, 4)]) {
      const w1: [number, number] = [cell(3, 0), cell(3, 4)];
      expect(legal(pos('kocherha', { w0: [cell(1, 2), cell(0, 1)], w1 }), mv(0, stand), bd(0, c)), String(c)).toBe(true);
    }
    expect(legal(s, mv(0, stand), bd(0, cell(1, 0)))).toBe(false);      // a knight's move is not a line
    expect(legal(s, mv(0, stand), bd(0, cell(3, 0)))).toBe(false);
  });
  it('floors only: it cannot place a pumpkin, and not on a pumpkin or an occupied cell', () => {
    const s = (lv: number, w1: [number, number] = [cell(4, 4), cell(4, 3)]) => pos('kocherha', { w0: [cell(1, 2), cell(0, 0)], w1, levels: { [cell(2, 0)]: lv } });
    expect(legal(s(2), mv(0, stand), bd(0, cell(2, 0)))).toBe(true);
    expect(legal(s(3), mv(0, stand), bd(0, cell(2, 0)))).toBe(false);
    expect(legal(s(4), mv(0, stand), bd(0, cell(2, 0)))).toBe(false);
    expect(legal(s(0, [cell(2, 0), cell(4, 4)]), mv(0, stand), bd(0, cell(2, 0)))).toBe(false);
  });
  it('a build next to her is still ordinary', () => {
    expect(must(pos('kocherha'), mv(0, cell(3, 2)), bd(0, cell(4, 2))).charges[0]).toBe(1);
  });
});

describe('every charm', () => {
  it('is spent once: a charm turn, and then no charm turn is legal again', () => {
    for (const id of ['mitla', 'kit', 'zhaba', 'tsap', 'pavuk', 'voron', 'chort', 'krit', 'kvochka', 'kocherha'] as const) {
      const s = pos(id, { w0: [cell(2, 2), cell(0, 0)], w1: [cell(3, 2), cell(4, 4)], levels: { [cell(1, 1)]: 1, [cell(3, 1)]: 2 } });
      const turn = legalTurns(s).find(usesCharm);
      expect(turn, id).toBeDefined();
      const r = run(s, 0, ...decodeTurn(turn as number));
      if (!r.ok) throw new Error(`${id}: ${r.error}`);
      spent(r.state);
      expect(turnOptions(legalTurns(s), []).next.some((x) => x.charm) || turnOptions(legalTurns(s), decodeTurn(turn as number).slice(0, 1)).next.some((x) => x.charm), id).toBe(true);
    }
  });
  it('a charm never lets a witch climb more than one floor', () => {
    for (const id of ['mitla', 'kit', 'chort', 'tsap'] as const) {
      const s = pos(id, { levels: { [cell(3, 2)]: 2, [cell(4, 2)]: 2 } });
      expect(legal(s, mv(0, cell(3, 2))), id).toBe(false);
    }
  });
});
