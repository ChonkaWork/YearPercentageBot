import { describe, expect, it } from 'vitest';
import { FIXTURE_BOARD, FIXTURE_LAYOUT } from '../content2/fixtures';
import { applyIntent2, finalScores, newGame2, randomRound2, type VehiclePath } from '../engine2';
import { gameWith, lineOf, piecesOf, railTwo, ringArc, ringPieces, serpentine, squareLoop, transferTwo } from '../engine2/testkit';
import type { Seat } from '../shared/types';
import type { Expansions, Final2, Game2State, Placed2 } from '../shared/types2';
import { buildRevealScript, REVEAL_CATS, revealCatsOf, scriptMs, type RevealCat, type RevealStep } from './revealScript';


/** Random legal play of both seats to the end, `ready` included (phase `over`). */
export function playOut(seed: number, expansions?: Expansions): Game2State {
  let g = newGame2({ seed, expansions });
  for (let guard = 0; guard < 400 && g.phase !== 'over'; guard++) {
    for (const seat of [0, 1] as Seat[]) {
      for (const intent of randomRound2(g, seat)) {
        const r = applyIntent2(g, seat, intent);
        if (!r.ok) throw new Error(r.error);
        g = r.state;
      }
    }
  }
  return g;
}

const CAT_ORDER: RevealCat[] = ['networks', 'road', 'rail', 'centre', 'errors', 'total'];

function finalOf(g: Game2State): [Final2, Final2] {
  return g.final ?? finalScores(g);
}

/** A path is continuous when every segment starts where the one before it ended. */
function continuous(vp: VehiclePath): boolean {
  const s = vp.path.segs;
  for (let i = 1; i < s.length; i++) {
    if (Math.abs(s[i].x0 - s[i - 1].x1) > 1e-6 || Math.abs(s[i].y0 - s[i - 1].y1) > 1e-6) return false;
  }
  return s.length > 0;
}

function checkInvariants(g: Game2State, viewer: Seat, steps: RevealStep[]): void {
  const fin = finalOf(g);
  // the sum of all deltas equals the total of each seat, and running ends on the totals
  for (const s of [0, 1] as const) {
    expect(steps.reduce((t, x) => t + x.delta[s], 0)).toBe(fin[s].total);
    expect(steps[steps.length - 1].running[s]).toBe(fin[s].total);
  }
  // steps are numbered, `running` is the running sum
  const sum: [number, number] = [0, 0];
  steps.forEach((st, i) => {
    expect(st.i).toBe(i);
    sum[0] += st.delta[0];
    sum[1] += st.delta[1];
    expect(st.running).toEqual(sum);
    expect(st.ms).toBeGreaterThan(0);
  });
  // the order of the categories is the table's, never going back
  const cats = steps.map((s) => s.cat);
  const firstIx = CAT_ORDER.map((c) => cats.indexOf(c));
  expect(firstIx.every((x) => x >= 0)).toBe(true);
  expect([...firstIx].sort((a, b) => a - b)).toEqual(firstIx);
  const collapsed = cats.filter((c, i) => i === 0 || cats[i - 1] !== c);
  expect(collapsed).toEqual(CAT_ORDER);
  // the total exactly once and for both; road, rail, centre, errors once per seat
  expect(steps.filter((s) => s.cat === 'total').length).toBe(1);
  for (const c of ['road', 'rail', 'centre', 'errors'] as const) {
    const of = steps.filter((s) => s.cat === c);
    expect(of.map((s) => s.seat).sort()).toEqual([0, 1]);
    expect(of[0].seat).toBe(viewer);      // the viewer's board first
  }
  const nets = steps.filter((s) => s.cat === 'networks');
  expect(nets[0].seat).toBe(viewer);
  const seatsInOrder = nets.map((s) => s.seat);
  expect(seatsInOrder.indexOf(viewer === 0 ? 1 : 0)).toBeGreaterThan(seatsInOrder.lastIndexOf(viewer));
  // the ledger: hidden until the step, the final rows equal Final2
  const seen: Record<string, [number | null, number | null]> = {};
  for (const st of steps) {
    const prev = seen[st.cat] ?? [null, null];
    if (st.seat !== null) expect(st.ledger.value[st.seat === 0 ? 1 : 0]).toBe(prev[st.seat === 0 ? 1 : 0]);   // the other seat's cell is untouched
    expect(st.ledger.value[st.seat ?? 0]).not.toBeNull();
    seen[st.cat] = st.ledger.value;
  }
  for (const s of [0, 1] as const) {
    expect(seen.centre[s]).toBe(fin[s].centre.points);
    expect(seen.networks[s]).toBe(fin[s].netPoints);
    expect(seen.road[s]).toBe(fin[s].road.points);
    expect(seen.rail[s]).toBe(fin[s].rail.points);
    expect(seen.errors[s]).toBe(0 - fin[s].errors.length);
    expect(seen.total[s]).toBe(fin[s].total);
  }
  // a row is null before the first step of its category
  const firstOf = (c: RevealCat): RevealStep => steps.find((s) => s.cat === c) as RevealStep;
  for (const c of REVEAL_CATS) {
    const st = firstOf(c);
    if (st.seat !== null && c !== 'total') expect(st.ledger.value[st.seat === 0 ? 1 : 0]).toBeNull();
  }
  // steps of a seat reference only that seat's board; rides are null exactly when there is nothing to ride
  for (const st of steps) {
    const v = st.visual;
    const cells = st.seat === null ? null : new Set(g.players[st.seat].pieces.map((p) => p.cell));
    if (v.t === 'centre') {
      expect(v.cells.every((c) => cells?.has(c))).toBe(true);
      expect(v.cells.length).toBe(fin[st.seat as Seat].centre.points);
    } else if (v.t === 'network') {
      expect(v.wave.length).toBeGreaterThan(0);
      expect(v.wave.every((w) => cells?.has(w.cell))).toBe(true);
      expect(v.exitAt.length).toBe(v.exits.length);
      expect(v.ride === null).toBe(false);
      if (v.ride) expect(continuous(v.ride)).toBe(true);
    } else if (v.t === 'line') {
      expect(v.cells.every((c) => cells?.has(c))).toBe(true);
      expect(v.ride === null).toBe(v.cells.length < 2);
      if (v.ride) expect(continuous(v.ride)).toBe(true);
      expect(v.cells.length * 1).toBe(fin[st.seat as Seat][v.net].cells.length);
    } else if (v.t === 'errors') {
      expect(v.ends.every((e) => cells?.has(e.cell))).toBe(true);
      expect(v.ends.length).toBe(fin[st.seat as Seat].errors.length);
    }
  }
}

function full(boards: [Placed2[], Placed2[]], o?: Parameters<typeof gameWith>[1]): Game2State {
  const g = gameWith(boards, { layout: FIXTURE_LAYOUT, ...o });
  return { ...g, phase: 'over', final: finalScores(g), winner: null };
}

describe('buildRevealScript on finished random games', () => {
  it('holds every invariant on 200 games, from both seats', () => {
    let rides = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const g = playOut(seed);
      expect(g.phase).toBe('over');
      const viewer = (seed % 2) as Seat;
      const steps = buildRevealScript(g, viewer);
      checkInvariants(g, viewer, steps);
      rides += steps.filter((s) => (s.visual.t === 'line' || s.visual.t === 'network') && s.visual.ride).length;
      // a sealed game builds the same script (the final is computed on demand)
      if (seed <= 5) expect(buildRevealScript({ ...g, final: null, winner: null, phase: 'sealed' }, viewer).map((s) => s.running)).toEqual(steps.map((s) => s.running));
    }
    expect(rides).toBeGreaterThan(0);
  });

  it('is deterministic and does not mutate the game', () => {
    const g = playOut(7);
    const snap = JSON.stringify(g);
    const a = buildRevealScript(g, 0);
    expect(JSON.stringify(buildRevealScript(g, 0))).toBe(JSON.stringify(a));
    expect(JSON.stringify(g)).toBe(snap);
  });

  it('the total step knows the winner and the viewer', () => {
    const g = playOut(3);
    const last = buildRevealScript(g, 1).at(-1) as RevealStep;
    expect(last.visual).toMatchObject({ t: 'total', winner: g.winner, viewer: 1, totals: [g.final?.[0].total, g.final?.[1].total] });
  });
});

describe('buildRevealScript on hand-made edge cases', () => {
  const fixtureA = FIXTURE_BOARD;

  it('no networks and empty boards: one "none" step per seat, empty lines have no ride', () => {
    const g = full([[], []]);
    const steps = buildRevealScript(g, 0);
    checkInvariants(g, 0, steps);
    const nets = steps.filter((s) => s.cat === 'networks');
    expect(nets).toHaveLength(2);
    expect(nets.every((s) => s.visual.t === 'networksRest' && s.visual.count === 0 && s.delta[0] + s.delta[1] === 0)).toBe(true);
    expect(nets.every((s) => s.ledger.value[s.seat as Seat] === 0)).toBe(true);
    for (const s of steps.filter((x) => x.cat === 'rail' || x.cat === 'road')) expect(s.visual.t === 'line' && s.visual.ride === null && s.visual.cells.length === 0).toBe(true);
    expect(steps.at(-1)?.running).toEqual([0, 0]);
  });

  it('a fixture board: four networks, three errors, rides on every line and network', () => {
    const g = full([fixtureA, []]);
    const steps = buildRevealScript(g, 0);
    checkInvariants(g, 0, steps);
    const mine = steps.filter((s) => s.cat === 'networks' && s.seat === 0);
    expect(mine.map((s) => s.visual.t)).toEqual(['network', 'network', 'network', 'networksRest']);
    expect(mine.slice(0, 3).every((s) => s.visual.t === 'network' && s.visual.ride !== null)).toBe(true);
    const errs = steps.find((s) => s.cat === 'errors' && s.seat === 0) as RevealStep;
    expect(errs.delta).toEqual([-3, 0]);
    expect(errs.visual).toMatchObject({ t: 'errors', ends: [{ cell: 25, dir: 2 }, { cell: 26, dir: 0 }, { cell: 26, dir: 2 }] });
    // the longest road passes the crossroads twice, and the line step counts both passages
    const road = steps.find((s) => s.cat === 'road' && s.seat === 0) as RevealStep;
    expect(road.visual.t === 'line' && road.visual.cells.filter((c) => c === 25)).toHaveLength(2);
    expect(road.delta[0]).toBe(road.visual.t === 'line' ? road.visual.cells.length : -1);
  });

  it('five networks: three own steps and a "rest" line', () => {
    const g = full([fixtureA, []]);
    const base = g.final as [Final2, Final2];
    const mk = (n: number): Final2['networks'][number] => ({ exits: [n, n + 1], cells: [], points: 4 });
    const five: [Final2, Final2] = [
      { ...base[0], networks: [0, 1, 2, 3, 4].map(mk), netPoints: 20, total: base[0].total - base[0].netPoints + 20 },
      base[1],
    ];
    const g5: Game2State = { ...g, final: five };
    const steps = buildRevealScript(g5, 0);
    const mine = steps.filter((s) => s.cat === 'networks' && s.seat === 0);
    expect(mine.map((s) => s.visual.t)).toEqual(['network', 'network', 'network', 'networksRest']);
    expect(mine[3].visual).toMatchObject({ count: 2, points: 8 });
    expect(mine.reduce((t, s) => t + s.delta[0], 0)).toBe(20);
    expect(mine.map((s) => s.ledger.value[0])).toEqual([4, 8, 12, 20]);
  });

  it('a twelve-exit ring is one network with a long wave and a ride', () => {
    const g = full([ringPieces(FIXTURE_LAYOUT), ringArc(0, 3, FIXTURE_LAYOUT)]);
    const steps = buildRevealScript(g, 1);
    checkInvariants(g, 1, steps);
    const big = steps.find((s) => s.cat === 'networks' && s.seat === 0) as RevealStep;
    expect(big.visual).toMatchObject({ t: 'network', points: 45 });
    expect(big.visual.t === 'network' && big.visual.wave.length).toBe(24);
  });

  it('no errors: the errors step is empty and adds nothing', () => {
    const g = full([railTwo(), transferTwo()]);
    const steps = buildRevealScript(g, 0);
    checkInvariants(g, 0, steps);
    const l = steps.find((s) => s.cat === 'errors' && s.seat === 0) as RevealStep;
    expect(l.visual).toMatchObject({ t: 'errors', ends: [] });
    expect(l.delta).toEqual([0, 0]);
    expect(l.ledger.value[0]).toBe(0);
  });

  it('the centre step lists the filled centre cells nearest the middle first', () => {
    const g = full([serpentine(), []]);
    const c = buildRevealScript(g, 0).find((s) => s.cat === 'centre' && s.seat === 0) as RevealStep;
    expect(c.visual.t === 'centre' && c.visual.cells).toHaveLength(9);
    expect(c.visual.t === 'centre' && c.visual.cells[0]).toBe(24);
    expect(c.delta).toEqual([9, 0]);
  });

  it('a closed loop counts every cell once', () => {
    const g = full([squareLoop(), []]);
    const rail = buildRevealScript(g, 0).find((s) => s.cat === 'rail' && s.seat === 0) as RevealStep;
    expect(rail.delta).toEqual([12, 0]);
  });

  it('empty rail on one board, a long road on the other', () => {
    const g = full([lineOf('road', 14, 6, true), []]);
    const steps = buildRevealScript(g, 0);
    checkInvariants(g, 0, steps);
    const rail = steps.filter((s) => s.cat === 'rail');
    expect(rail.every((s) => s.visual.t === 'line' && s.visual.ride === null && s.visual.cells.length === 0)).toBe(true);
    const road = steps.filter((s) => s.cat === 'road');
    expect(road[0].visual.t === 'line' && road[0].visual.ride !== null).toBe(true);
    expect(road[0].delta).toEqual([6, 0]);
  });

  it('a negative total: the errors step turns the lead and the totals stay unclamped', () => {
    // many dangling ends and nothing joined; board 1 empty
    const spiky = piecesOf([['roadT', 8, 0], ['roadT', 10, 0], ['roadT', 12, 0], ['roadT', 36, 0], ['roadT', 38, 0], ['roadT', 40, 0]]);
    const g = full([spiky, []]);
    const f = g.final as [Final2, Final2];
    expect(f[0].errors.length).toBeGreaterThan(f[0].road.points + f[0].centre.points + 1);
    const steps = buildRevealScript(g, 0);
    checkInvariants(g, 0, steps);
    expect(f[0].total).toBeLessThan(0);
    expect(steps.at(-1)?.running[0]).toBe(f[0].total);
    const errs = steps.find((s) => s.cat === 'errors' && s.seat === 0) as RevealStep;
    expect(errs.running[0]).toBeLessThan(steps[errs.i - 1].running[0]);
  });
});

describe('timing and reduced motion', () => {
  it('a typical game reveals in 35-60 s (a game with two networks each)', () => {
    const g = full2();
    const ms = scriptMs(buildRevealScript(g, 0));
    expect(ms).toBeGreaterThanOrEqual(35000);
    expect(ms).toBeLessThanOrEqual(60000);
  });

  it('is never silly long, even on a twelve-exit board each', () => {
    const g: Game2State = { ...gameWith([ringPieces(FIXTURE_LAYOUT), ringPieces(FIXTURE_LAYOUT)], { layout: FIXTURE_LAYOUT }), phase: 'over' };
    expect(scriptMs(buildRevealScript({ ...g, final: finalScores(g), winner: 'tie' }, 0))).toBeLessThan(75000);
  });

  it('reduced: every step is 1.2 s and nothing else changes', () => {
    const g = full2();
    const a = buildRevealScript(g, 0);
    const b = buildRevealScript(g, 0, { reduced: true });
    expect(b.every((s) => s.ms === 1200)).toBe(true);
    expect(b.map((s) => s.running)).toEqual(a.map((s) => s.running));
    expect(b.map((s) => s.cat)).toEqual(a.map((s) => s.cat));
  });
});

/** Two networks each, a typical shape of a real game: the fixture board has four, so the first seat keeps two of them. */
function full2(): Game2State {
  return full([FIXTURE_BOARD.filter((p) => ![7, 14, 21, 1, 2, 3].includes(p.cell)), [...railTwo(), ...transferTwo().filter((p) => p.cell !== 35)]]);
}

describe('buildRevealScript with the expansions', () => {
  it('adds a river and a lake step per seat between the centre and the errors, only for the expansions that are on', () => {
    for (const [exp, cats] of [
      [{ rivers: true, lakes: true }, ['networks', 'road', 'rail', 'centre', 'river', 'lake', 'errors', 'total']],
      [{ rivers: true, lakes: false }, ['networks', 'road', 'rail', 'centre', 'river', 'errors', 'total']],
      [{ rivers: false, lakes: true }, ['networks', 'road', 'rail', 'centre', 'lake', 'errors', 'total']],
      [{ rivers: false, lakes: false }, ['networks', 'road', 'rail', 'centre', 'errors', 'total']],
    ] as const) {
      const g = playOut(5, exp);
      expect(revealCatsOf(exp)).toEqual(cats);
      const steps = buildRevealScript(g, 0);
      expect([...new Set(steps.map((s) => s.cat))]).toEqual(cats);
      const fin = finalOf(g);
      for (const s of [0, 1] as const) {
        expect(steps.reduce((t, x) => t + x.delta[s], 0)).toBe(fin[s].total);
        expect(steps[steps.length - 1].running[s]).toBe(fin[s].total);
        const r = steps.find((x) => x.cat === 'river' && x.seat === s);
        if (exp.rivers) expect(r?.ledger.value[s]).toBe(fin[s].river?.points);
        const l = steps.find((x) => x.cat === 'lake' && x.seat === s);
        if (exp.lakes) expect(l?.ledger.value[s]).toBe(fin[s].lake?.points);
      }
    }
    expect(REVEAL_CATS).toEqual(revealCatsOf({ rivers: false, lakes: false }));
  });
  it('shows the cells of the scoring river and the smallest lake on stage', () => {
    const g = gameWith([piecesOf([['riverS', 2, 0], ['riverS', 9, 0], ['lakeB', 30, 0]]), []], { expansions: { rivers: true, lakes: true } });
    const steps = buildRevealScript({ ...g, final: null, winner: null }, 0);
    const river = steps.find((s) => s.cat === 'river' && s.seat === 0)!;
    expect(river.visual).toEqual({ t: 'river', cells: [2, 9], bonus: 0 });
    expect(river.delta[0]).toBe(2);
    const lake = steps.find((s) => s.cat === 'lake' && s.seat === 0)!;
    expect(lake.visual).toEqual({ t: 'lake', cells: [30] });
    expect(lake.delta[0]).toBe(1);
    expect(steps.find((s) => s.cat === 'river' && s.seat === 1)?.delta[1]).toBe(0);
  });
});
