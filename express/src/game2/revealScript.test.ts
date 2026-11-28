import { describe, expect, it } from 'vitest';
import { FIXTURE_BOARD, FIXTURE_LAYOUT } from '../content2/fixtures';
import { applyIntent2, finalScores, newGame2, randomRound2, type VehiclePath } from '../engine2';
import { gameWith, lineOf, piecesOf, railTwo, ringArc, ringPieces, serpentine, squareLoop, transferTwo, usePlanDefaults2 } from '../engine2/testkit';
import type { Seat } from '../shared/types';
import type { Final2, Game2State, Placed2 } from '../shared/types2';
import { buildRevealScript, REVEAL_CATS, scriptMs, type RevealCat, type RevealStep } from './revealScript';

usePlanDefaults2();

/** Random legal play of both seats to the end, `ready` included (phase `over`). */
export function playOut(seed: number): Game2State {
  let g = newGame2({ seed });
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

const CAT_ORDER: RevealCat[] = ['castle', 'networks', 'road', 'rail', 'ribbons', 'quests', 'loose', 'total'];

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
  // ribbons, quests, total exactly once and for both; castle, road, rail, loose once per seat
  for (const c of ['ribbons', 'quests', 'total'] as const) expect(steps.filter((s) => s.cat === c).length).toBe(1);
  for (const c of ['castle', 'road', 'rail', 'loose'] as const) {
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
    expect(seen.castle[s]).toBe(fin[s].castle.points);
    expect(seen.networks[s]).toBe(fin[s].netPoints);
    expect(seen.road[s]).toBe(fin[s].road.points);
    expect(seen.rail[s]).toBe(fin[s].rail.points);
    expect(seen.ribbons[s]).toBe(fin[s].railRibbon + fin[s].roadRibbon);
    expect(seen.quests[s]).toBe(fin[s].questPoints);
    expect(seen.loose[s]).toBe(0 - fin[s].loose.length);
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
    if (v.t === 'castle') {
      expect(v.cells.every((c) => cells?.has(c))).toBe(true);
      expect(v.full).toBe(fin[st.seat as Seat].castle.full);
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
    } else if (v.t === 'loose') {
      expect(v.ends.every((e) => cells?.has(e.cell))).toBe(true);
      expect(v.ends.length).toBe(fin[st.seat as Seat].loose.length);
    }
  }
}

function full(boards: [Placed2[], Placed2[]], o?: Parameters<typeof gameWith>[1]): Game2State {
  const g = gameWith(boards, { layout: FIXTURE_LAYOUT, ...o });
  return { ...g, phase: 'over', final: finalScores(g), winner: null };
}

describe('buildRevealScript on finished random games', () => {
  it('holds every invariant of 6.5 on 200 games, from both seats', () => {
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

  it('a fixture board: three networks, one loose end, rides on every line and network', () => {
    const g = full([fixtureA, []]);
    const steps = buildRevealScript(g, 0);
    checkInvariants(g, 0, steps);
    const mine = steps.filter((s) => s.cat === 'networks' && s.seat === 0);
    expect(mine).toHaveLength(3);
    expect(mine.every((s) => s.visual.t === 'network' && s.visual.ride !== null)).toBe(true);
    const loose = steps.find((s) => s.cat === 'loose' && s.seat === 0) as RevealStep;
    expect(loose.delta).toEqual([-1, 0]);
    expect(loose.visual).toMatchObject({ t: 'loose', ends: [{ cell: 23, dir: 2 }] });
  });

  it('five networks: three own steps and a "rest" line', () => {
    const g = full([fixtureA, []]);
    const base = g.final as [Final2, Final2];
    const mk = (n: number): Final2['networks'][number] => ({ exits: [n, n + 1], cells: [], points: 2 });
    const five: [Final2, Final2] = [
      { ...base[0], networks: [0, 1, 2, 3, 4].map(mk), netPoints: 10, total: base[0].total - base[0].netPoints + 10 },
      base[1],
    ];
    const g5: Game2State = { ...g, final: five };
    const steps = buildRevealScript(g5, 0);
    const mine = steps.filter((s) => s.cat === 'networks' && s.seat === 0);
    expect(mine.map((s) => s.visual.t)).toEqual(['network', 'network', 'network', 'networksRest']);
    expect(mine[3].visual).toMatchObject({ count: 2, points: 4 });
    expect(mine.reduce((t, s) => t + s.delta[0], 0)).toBe(10);
    expect(mine.map((s) => s.ledger.value[0])).toEqual([2, 4, 6, 10]);
  });

  it('a ten-exit ring is one network with a long wave and a ride', () => {
    const g = full([ringPieces(FIXTURE_LAYOUT), ringArc(0, 3, FIXTURE_LAYOUT)]);
    const steps = buildRevealScript(g, 1);
    checkInvariants(g, 1, steps);
    const big = steps.find((s) => s.cat === 'networks' && s.seat === 0) as RevealStep;
    expect(big.visual).toMatchObject({ t: 'network', points: 40 });
    expect(big.visual.t === 'network' && big.visual.wave.length).toBe(24);
  });

  it('no loose ends: the loose step is empty and adds nothing', () => {
    const g = full([squareLoop(), serpentine().filter((p) => p.cell !== 24)]);
    const steps = buildRevealScript(g, 0);
    checkInvariants(g, 0, steps);
    const l = steps.find((s) => s.cat === 'loose' && s.seat === 0) as RevealStep;
    expect(l.visual).toMatchObject({ t: 'loose', ends: [] });
    expect(l.delta).toEqual([0, 0]);
    expect(l.ledger.value[0]).toBe(0);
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

  it('a ribbon tie and a ribbon for the longer line', () => {
    const tie = full([lineOf('rail', 14, 5, true), lineOf('rail', 7, 5, true)]);
    const tieStep = buildRevealScript(tie, 0).find((s) => s.cat === 'ribbons') as RevealStep;
    expect(tieStep.visual).toMatchObject({ t: 'ribbons', rail: [5, 5], railAward: [1, 1], roadAward: [0, 0] });
    expect(tieStep.delta).toEqual([1, 1]);
    const win = full([lineOf('rail', 14, 6, true), lineOf('rail', 7, 5, true)]);
    const ws = buildRevealScript(win, 1).find((s) => s.cat === 'ribbons') as RevealStep;
    expect(ws.visual).toMatchObject({ rail: [6, 5], railAward: [3, 0] });
    expect(ws.delta).toEqual([3, 0]);
    expect(ws.ledger.value).toEqual([3, 0]);
    const none = full([lineOf('rail', 14, 3, true), lineOf('rail', 7, 2, true)]);
    expect(buildRevealScript(none, 0).find((s) => s.cat === 'ribbons')?.delta).toEqual([0, 0]);
  });

  it('no quest fulfilled: three rows with no round and no points', () => {
    const g = full([[], []]);
    const q = buildRevealScript(g, 0).find((s) => s.cat === 'quests') as RevealStep;
    expect(q.visual.t === 'quests' && q.visual.rows).toHaveLength(3);
    expect(q.visual.t === 'quests' && q.visual.rows.every((r) => r.rounds[0] === null && r.rounds[1] === null && r.points[0] === 0)).toBe(true);
    expect(q.delta).toEqual([0, 0]);
  });

  it('quests: the first gets 6, the second 3, both in one round 6 each', () => {
    const g = full([[], []], { quests: ['express', 'fiveStops', 'heart'], questsDone: [{ express: 2, fiveStops: 4 }, { express: 3, fiveStops: 4, heart: 6 }] });
    const q = buildRevealScript(g, 0).find((s) => s.cat === 'quests') as RevealStep;
    expect(q.visual.t === 'quests' && q.visual.rows.map((r) => r.points)).toEqual([[6, 3], [6, 6], [0, 6]]);
    expect(q.delta).toEqual([12, 15]);
  });

  it('a negative total: the loose step turns the lead and the totals stay unclamped', () => {
    // a long road on board 0 plus many loose ends; board 1 empty
    const spiky = piecesOf([['roadT', 8, 0], ['roadT', 10, 0], ['roadT', 12, 0], ['roadT', 36, 0], ['roadT', 38, 0], ['roadT', 40, 0]]);
    const g = full([spiky, []]);
    const f = g.final as [Final2, Final2];
    expect(f[0].loose.length).toBeGreaterThan(f[0].road.points + 1);
    const steps = buildRevealScript(g, 0);
    checkInvariants(g, 0, steps);
    expect(f[0].total).toBeLessThan(0);
    expect(steps.at(-1)?.running[0]).toBe(f[0].total);
    const loose = steps.find((s) => s.cat === 'loose' && s.seat === 0) as RevealStep;
    expect(loose.running[0]).toBeLessThan(steps[loose.i - 1].running[0]);
  });

  it('the rail and transfer networks of the testkit ride across a transfer', () => {
    const g = full([[...railTwo(), ...transferTwo().filter((p) => p.cell !== 35)], []]);
    checkInvariants(g, 0, buildRevealScript(g, 0));
  });
});

describe('timing and reduced motion', () => {
  it('a typical game reveals in 40-65 s (a game with two networks each)', () => {
    const g = full2();
    const ms = scriptMs(buildRevealScript(g, 0));
    expect(ms).toBeGreaterThanOrEqual(40000);
    expect(ms).toBeLessThanOrEqual(65000);
  });

  it('is never silly long, even on a ten-exit board each', () => {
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

/** Two networks each, a typical shape of a real game: the fixture board has three, so the second seat gets two. */
function full2(): Game2State {
  return full([FIXTURE_BOARD.filter((p) => p.cell !== 7 && p.cell !== 8 && p.cell !== 9 && p.cell !== 16 && p.cell !== 21 && p.cell !== 22 && p.cell !== 23), railTwo()]);
}
