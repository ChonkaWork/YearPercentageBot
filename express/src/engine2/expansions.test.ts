import { describe, expect, it } from 'vitest';
import { LAKE_DIE_FACES, RIVER_DIE_FACES, roundsFor } from '../shared/constants2';
import type { Seat } from '../shared/types';
import type { Action2, Dice2, Expansions, Game2State, Intent2, Kind2, Placed2 } from '../shared/types2';
import { applyIntent2, newGame2, redactFor2, rollRound2, roundsOf } from './game';
import { analyze2, routeErrors } from './graph';
import { lakeRegions, lakeScore, withAutoFill } from './lakes';
import { diffLinks } from './links';
import { routeBetween2, waveOrder } from './routes';
import { fixedLayout } from './layout';
import { canPlace2, hasLegalAction2, kindsForDie2, legalActions2, usedDice2 } from './legal';
import { exitsOf2, isFreeKind, LAKE_DIE_KINDS, RIVER_KINDS } from './pieces';
import { riverScore, riverSystems } from './rivers';
import { scoreBoard } from './scoring';
import { decodeGame2, encodeGame2 } from './serialize';
import { gameWith, piecesOf, randomRound2 } from './testkit';

const L = fixedLayout();
const BOTH: Expansions = { rivers: true, lakes: true };
const RIVERS: Expansions = { rivers: true, lakes: false };
const LAKES: Expansions = { rivers: false, lakes: true };
const board = (specs: Parameters<typeof piecesOf>[0]): Placed2[] => piecesOf(specs);
const sc = (specs: Parameters<typeof piecesOf>[0], exp: Expansions = BOTH) => scoreBoard(L, board(specs), exp);

function ok(g: Game2State, seat: Seat, i: Intent2): Game2State {
  const r = applyIntent2(g, seat, i);
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}
const err = (g: Game2State, seat: Seat, i: Intent2): string => {
  const r = applyIntent2(g, seat, i);
  return r.ok ? 'ok' : r.error;
};
const act = (a: Action2): Intent2 => ({ t: 'act', action: a });
const withDice = (g: Game2State, dice: Partial<Dice2>): Game2State => ({ ...g, dice: { ...g.dice, ...dice } });

describe('expansion dice', () => {
  it('has the river die faces (assumed counts) and the lake die faces (one each), six faces per die', () => {
    expect(RIVER_DIE_FACES).toEqual({ riverS: 2, riverC: 2, bridgeRoad: 1, bridgeRail: 1 });
    expect(Object.values(RIVER_DIE_FACES).reduce((a, b) => a + b, 0)).toBe(6);
    expect(LAKE_DIE_FACES).toEqual({ lakeB: 1, lakeC: 1, lakeT: 1, pierBoth: 1, pierRail: 1, pierRoad: 1 });
    expect(Object.values(LAKE_DIE_FACES).reduce((a, b) => a + b, 0)).toBe(6);
  });
  it('rolls two river dice and two lake dice only for the expansions that are on, from separate streams', () => {
    const base = rollRound2(7, 2), r = rollRound2(7, 2, RIVERS), l = rollRound2(7, 2, LAKES), b = rollRound2(7, 2, BOTH);
    expect(base.rivers).toBeUndefined();
    expect(base.lakes).toBeUndefined();
    expect(r.rivers).toHaveLength(2);
    expect(r.lakes).toBeUndefined();
    expect(l.lakes).toHaveLength(2);
    expect(l.rivers).toBeUndefined();
    // the base dice and each expansion's dice do not depend on the other toggles
    for (const d of [r, l, b]) { expect(d.routes).toEqual(base.routes); expect(d.special).toBe(base.special); }
    expect(b.rivers).toEqual(r.rivers);
    expect(b.lakes).toEqual(l.lakes);
    expect(rollRound2(7, 2, BOTH)).toEqual(b);
  });
  it('shows every face of both expansion dice over many rolls, in the assumed proportions', () => {
    const rc: Record<string, number> = {}, lc: Record<string, number> = {};
    const n = 12000;
    for (let i = 0; i < n; i++) {
      const d = rollRound2(i, 1 + (i % 6), BOTH);
      for (const k of d.rivers ?? []) rc[k] = (rc[k] ?? 0) + 1;
      for (const k of d.lakes ?? []) lc[k] = (lc[k] ?? 0) + 1;
    }
    expect(Object.keys(rc).sort()).toEqual([...RIVER_KINDS].sort());
    expect(Object.keys(lc).sort()).toEqual([...LAKE_DIE_KINDS].sort());
    expect(rc.riverS / (2 * n)).toBeCloseTo(2 / 6, 1);
    expect(rc.bridgeRail / (2 * n)).toBeCloseTo(1 / 6, 1);
    for (const k of LAKE_DIE_KINDS) expect(lc[k] / (2 * n)).toBeCloseTo(1 / 6, 1);
  });
  it('draws the faces of the rulebook: river 1 straight, 1 curve, 2 bridges; lake 3 shapes (1, 2 adjacent, 3 sides) and 3 piers', () => {
    const nets = (k: Kind2): string[][] => exitsOf2(k, 0, false).map((g) => g.map((e) => e.net).sort());
    expect(nets('riverS')).toEqual([['river', 'river']]);
    expect(nets('riverC')).toEqual([['river', 'river']]);
    expect(nets('bridgeRoad')).toEqual([['river', 'river'], ['road', 'road']]);
    expect(nets('bridgeRail')).toEqual([['river', 'river'], ['rail', 'rail']]);
    const water = (k: Kind2): number[] => exitsOf2(k, 0, false).flat().filter((e) => e.net === 'lake').map((e) => e.dir).sort();
    expect(water('lakeB')).toHaveLength(1);
    expect(water('lakeC')).toHaveLength(2);
    expect((water('lakeC')[0] + 2) % 4).not.toBe(water('lakeC')[1]);   // adjacent sides, not opposite
    expect(water('lakeT')).toHaveLength(3);
    expect(water('lakeF')).toHaveLength(4);
    for (const k of ['pierBoth', 'pierRail', 'pierRoad'] as const) {
      expect(water(k)).toHaveLength(1);
      expect(exitsOf2(k, 0, false)).toHaveLength(1);                       // stems and water side are one group
    }
    expect(nets('pierBoth')).toEqual([['lake', 'rail', 'road']]);
    expect(nets('pierRail')).toEqual([['lake', 'rail']]);
    expect(nets('pierRoad')).toEqual([['lake', 'road']]);
  });
});

describe('rivers: placement and connection', () => {
  it('places a river anywhere, joined or not', () => {
    expect(canPlace2(L, [], 'riverS', 24, 0, false)).toBe('ok');
    expect(canPlace2(L, [], 'riverC', 0, 2, false)).toBe('ok');
    expect(canPlace2(L, board([['railS', 24, 0]]), 'riverS', 24, 0, false)).toBe('occupied');
  });
  it('joins a river only to a river: a river end next to a route end is an error for both and joins nothing', () => {
    const b = board([['riverS', 24, 1], ['railS', 25, 1]]);       // river runs E-W, rail runs E-W, side by side
    expect(analyze2(L, b).comps.every((c) => c.cells.length === 1)).toBe(true);
    expect(routeErrors(L, b).map((e) => `${e.cell}:${e.dir}`)).toEqual(['24:1', '24:3', '25:1', '25:3']);
  });
  it('never joins a river to an exit: a river end facing an exit is an error, a plain edge is fine', () => {
    // cell 1 has a road exit on its north side, cell 2 does not
    expect(routeErrors(L, board([['riverC', 1, 1]])).map((e) => `${e.cell}:${e.dir}`)).toEqual(['1:1', '1:2']);   // rot 1: E and S
    const atExit = routeErrors(L, board([['riverS', 1, 0]]));
    expect(atExit.map((e) => `${e.cell}:${e.dir}`)).toEqual(['1:0', '1:2']);         // N faces the exit, S an empty cell
    const atEdge = routeErrors(L, board([['riverS', 2, 0]]));
    expect(atEdge.map((e) => `${e.cell}:${e.dir}`)).toEqual(['2:2']);                // N faces the plain edge: fine
    expect(canPlace2(L, [], 'riverS', 1, 0, false)).toBe('ok');                       // still legal to place
  });
  it('counts no error for a river joined end to end and for ends at the board edge', () => {
    const col = board([['riverS', 2, 0], ['riverS', 9, 0], ['riverS', 16, 0]]);
    expect(routeErrors(L, col).map((e) => `${e.cell}:${e.dir}`)).toEqual(['16:2']);
  });
  it('a bridge keeps river and route apart: the road does not join the river next to it, and vice versa', () => {
    // bridgeRoad at 24 rot 0: river N-S, road E-W. A river piece east of it runs E-W: its west end meets the bridge's road end.
    const b = board([['bridgeRoad', 24, 0], ['riverS', 25, 1]]);
    const errs = routeErrors(L, b).map((e) => `${e.cell}:${e.dir}`);
    expect(errs).toContain('24:1');             // road end faces a river end
    expect(errs).toContain('25:3');             // river end faces a road end
    expect(analyze2(L, b).comps).toHaveLength(3);   // river part of 24, road part of 24, river 25: all apart
    // a road next to the bridge joins its road part, and the river N-S next to it joins its river part
    const good = board([['bridgeRoad', 24, 0], ['roadS', 25, 1], ['riverS', 17, 0]]);
    const gerr = routeErrors(L, good).map((e) => `${e.cell}:${e.dir}`);
    expect(gerr).not.toContain('25:3');
    expect(gerr).not.toContain('24:0');
    expect(gerr).toContain('24:3');             // the west road end is still open
    const systems = riverSystems(L, good);
    expect(systems.map((s) => [...s.cells].sort((a, b) => a - b))).toEqual([[17, 24]]);
  });
  it('a bridge is placed when either part joins: the river part to a river, or the route part to an exit or a route', () => {
    expect(canPlace2(L, [], 'bridgeRoad', 24, 0, false)).toBe('no_link');
    expect(canPlace2(L, [], 'bridgeRail', 24, 0, false)).toBe('no_link');
    expect(canPlace2(L, board([['riverS', 17, 0]]), 'bridgeRoad', 24, 0, false)).toBe('ok');      // river part joins
    expect(canPlace2(L, board([['roadS', 25, 1]]), 'bridgeRoad', 24, 0, false)).toBe('ok');       // road part joins
    expect(canPlace2(L, board([['railS', 25, 1]]), 'bridgeRoad', 24, 0, false)).toBe('no_link');   // rail is not road
    expect(canPlace2(L, [], 'bridgeRail', 3, 1, false)).toBe('ok');                               // rot 1: rail N-S, its north end joins the rail exit of cell 3
  });
});

describe('rivers: scoring', () => {
  it('scores 1 per cell and +3 when both ends reach the plain board edge', () => {
    const col = [2, 9, 16, 23, 30, 37, 44].map((c) => ['riverS', c, 0] as [Kind2, number, 0]);
    const b = sc(col);
    expect(b.river?.cells).toHaveLength(7);
    expect(b.river?.edgeEnds).toBe(2);
    expect(b.river?.bonus).toBe(3);
    expect(b.river?.points).toBe(10);
    expect(b.errors).toHaveLength(0);
    expect(b.total).toBe(10 + 0 + 0 + b.centre.points + (b.lake?.points ?? 0));
  });
  it('gives no bonus for one end at the edge, and an end that faces an exit does not reach the edge', () => {
    const one = sc([['riverS', 2, 0], ['riverS', 9, 0]]);
    expect(one.river?.edgeEnds).toBe(1);
    expect(one.river?.points).toBe(2);
    const exitEnd = sc([['riverS', 1, 0], ['riverS', 8, 0], ['riverS', 15, 0], ['riverS', 22, 0], ['riverS', 29, 0], ['riverS', 36, 0], ['riverS', 43, 0]]);
    // column 1 runs from the road exit at the top (cell 1) to the road exit at the bottom (cell 43): both ends face exits
    expect(exitEnd.river?.edgeEnds).toBe(0);
    expect(exitEnd.river?.points).toBe(7);
    expect(exitEnd.errors).toHaveLength(2);
  });
  it('scores a loop with no ends: its cells and no bonus, no errors', () => {
    const loop = board([['riverC', 8, 1], ['riverC', 9, 2], ['riverC', 16, 3], ['riverC', 15, 0]]);
    expect(routeErrors(L, loop)).toHaveLength(0);
    const r = riverScore(L, loop);
    expect(r.closed).toBe(true);
    expect(r.cells.slice().sort((a, b) => a - b)).toEqual([8, 9, 15, 16]);
    expect(r.edgeEnds).toBe(0);
    expect(r.points).toBe(4);
  });
  it('takes the single best river, not the sum', () => {
    const b = sc([['riverS', 2, 0], ['riverS', 9, 0], ['riverS', 16, 0], ['riverS', 30, 1], ['riverS', 31, 1]]);
    expect(b.river?.points).toBe(3);            // 3 cells, one end at the edge, beats the 2-cell river
    expect(riverSystems(L, board([['riverS', 2, 0], ['riverS', 9, 0], ['riverS', 16, 0], ['riverS', 30, 1], ['riverS', 31, 1]]))).toHaveLength(2);
  });
  it('a river through a bridge counts the bridge cell once and the river continues', () => {
    const b = board([['riverS', 2, 0], ['bridgeRoad', 9, 0], ['bridgeRail', 16, 0], ['riverS', 23, 0]]);
    expect(riverSystems(L, b)).toHaveLength(1);
    expect(riverScore(L, b).points).toBe(4);
  });
  it('is absent when the expansion is off and scores nothing without a river', () => {
    expect(sc([['railS', 35, 1]], LAKES).river).toBeUndefined();
    expect(sc([['railS', 35, 1]], RIVERS).river?.points).toBe(0);
  });
});

describe('lakes: regions, auto-fill, piers', () => {
  it('has no placement requirement for lake shapes; a pier needs its stem or its water joined', () => {
    for (const k of ['lakeB', 'lakeC', 'lakeT'] as const) { expect(isFreeKind(k)).toBe(true); expect(canPlace2(L, [], k, 24, 0, false)).toBe('ok'); }
    expect(canPlace2(L, [], 'pierRail', 24, 0, false)).toBe('no_link');
    expect(canPlace2(L, board([['railS', 17, 0]]), 'pierRail', 24, 0, false)).toBe('ok');        // stem N joins the rail above
    expect(canPlace2(L, board([['lakeB', 31, 2]]), 'pierRoad', 24, 0, false)).toBe('ok');        // water S joins a lake's water N
    expect(canPlace2(L, board([['roadS', 17, 0]]), 'pierRail', 24, 0, false)).toBe('no_link');
    expect(canPlace2(L, [], 'pierRoad', 21, 3, false)).toBe('ok');                               // rot 3: the road stem faces the road exit of cell 21
  });
  it('merges lake cells where water sides face each other and keeps the others apart', () => {
    // water N on 8 and water S on 15 face away from each other: two lakes
    expect(lakeRegions(board([['lakeB', 8, 2], ['lakeB', 15, 0]]))).toEqual([[8], [15]]);
    const facing = board([['lakeB', 8, 0], ['lakeB', 15, 2], ['lakeB', 30, 0]]);   // 8 water S, 15 water N: joined; 30 apart
    expect(lakeRegions(facing)).toEqual([[8, 15], [30]]);
    expect(lakeScore(facing).points).toBe(1);
    expect(lakeScore(facing).cells).toEqual([30]);
  });
  it('merges through a pier and through a chain, and ignores free water sides (no error)', () => {
    const b = board([['lakeT', 24, 1], ['pierRail', 17, 0], ['pierRoad', 31, 2]]);
    expect(lakeRegions(b)).toEqual([[17, 24, 31]]);
    expect(routeErrors(L, b).map((e) => `${e.cell}:${e.dir}`)).toEqual(['17:0', '31:2']);   // only the open stems are errors, never the water
  });
  it('scores the smallest lake, pier cells included, and 0 without a lake', () => {
    expect(lakeScore([]).points).toBe(0);
    const b = board([['lakeT', 24, 1], ['pierRail', 17, 0], ['pierRoad', 31, 2], ['lakeB', 6, 0], ['lakeB', 7, 1]]);
    // lake A = {17, 24, 31} (3 cells); 6 has water S, 7 water W (rot 1): 6 and 7 are not neighbours facing: separate lakes of 1 and 1
    const s = lakeScore(b);
    expect(s.regions).toEqual([1, 1, 3]);
    expect(s.points).toBe(1);
    const merged = board([['lakeT', 24, 1], ['pierRail', 17, 0], ['pierRoad', 31, 2]]);
    expect(lakeScore(merged).points).toBe(3);
    expect(sc([['lakeT', 24, 1], ['pierRail', 17, 0], ['pierRoad', 31, 2]], LAKES).lake?.points).toBe(3);
    expect(sc([['railS', 35, 1]], LAKES).lake?.points).toBe(0);
    expect(sc([['railS', 35, 1]], RIVERS).lake).toBeUndefined();
  });
  it('fills a cell bordered by free water on 3 sides, and the fill cascades', () => {
    // water sides toward 24 from 17 (S), 25 (W) and 31 (N); toward 23 from 16 (S) and 30 (N)
    const b = board([['lakeB', 17, 0], ['lakeB', 25, 1], ['lakeB', 31, 2], ['lakeB', 16, 0], ['lakeB', 30, 2]]);
    const f = withAutoFill(b, 3);
    const fills = f.filter((p) => p.kind === 'lakeF');
    expect(fills.map((p) => p.cell)).toEqual([23, 24]);       // 24 is filled first, which makes 23 qualify: both end up filled
    expect(fills.every((p) => p.round === 3 && p.rot === 0 && !p.flip)).toBe(true);
    expect(withAutoFill(f, 4).filter((p) => p.kind === 'lakeF').map((p) => p.round)).toEqual([3, 3]);   // idempotent, keeps rounds
    expect(lakeRegions(f)).toHaveLength(1);
  });
  it('does not fill with two water sides, with the board edge, or beside a route', () => {
    expect(withAutoFill(board([['lakeB', 17, 0], ['lakeB', 25, 1]]), 1).some((p) => p.kind === 'lakeF')).toBe(false);
    // cell 0 is a corner: two neighbours at most, never filled
    expect(withAutoFill(board([['lakeB', 1, 3], ['lakeB', 7, 0]]), 1).some((p) => p.kind === 'lakeF')).toBe(false);
    // an edge cell has three neighbours: 2 has water from 1 (E), 3 (W) and 9 (N)
    const edge = withAutoFill(board([['lakeB', 1, 3], ['lakeB', 3, 1], ['lakeB', 9, 2]]), 1);
    expect(edge.filter((p) => p.kind === 'lakeF').map((p) => p.cell)).toEqual([2]);
    // a free water side that faces a piece with no water on that side does not count
    expect(withAutoFill(board([['lakeB', 17, 0], ['lakeB', 25, 1], ['lakeB', 31, 0]]), 1).some((p) => p.kind === 'lakeF')).toBe(false);
  });
  it('fills at the moment of placement, counts the cell as occupied, scores it in the centre and in the lake, and undo removes it', () => {
    let g = withDice(gameWith([board([['lakeB', 17, 0], ['lakeB', 25, 1]]), []], { expansions: LAKES }), { lakes: ['lakeB', 'lakeB'] });
    g = ok(g, 0, act({ t: 'die', die: 6, kind: 'lakeB', cell: 31, rot: 2, flip: false }));
    const p = g.players[0];
    const fill = p.pieces.find((q) => q.cell === 24);
    expect(fill?.kind).toBe('lakeF');
    expect(fill?.round).toBe(1);
    expect(p.pending).toHaveLength(1);                         // the fill is not an action
    expect(canPlace2(g.layout, p.pieces, 'railS', 24, 0, false)).toBe('occupied');
    const s = scoreBoard(g.layout, p.pieces, g.expansions);
    expect(s.centre.cells).toContain(24);
    expect(s.lake?.points).toBe(4);                            // 17, 24, 25, 31 are one lake
    expect(redactFor2(g, 1).players[0].pieces.some((q) => q.kind === 'lakeF')).toBe(false);   // the opponent does not see this round's fills
    const u = ok(g, 0, { t: 'undo' });
    expect(u.players[0].pieces.map((q) => q.cell).sort((a, b) => a - b)).toEqual([17, 25]);
    const again = ok(g, 0, { t: 'reset' });
    expect(again.players[0].pieces).toHaveLength(2);
  });
  it('cascades when played through the engine and keeps older fills when a later round is undone', () => {
    const start = board([['lakeB', 17, 0], ['lakeB', 25, 1], ['lakeB', 16, 0], ['lakeB', 30, 2]]);
    let g = withDice(gameWith([start, []], { expansions: LAKES }), { lakes: ['lakeB', 'lakeB'] });
    g = ok(g, 0, act({ t: 'die', die: 6, kind: 'lakeB', cell: 31, rot: 2, flip: false }));
    expect(g.players[0].pieces.filter((q) => q.kind === 'lakeF').map((q) => q.cell).sort((a, b) => a - b)).toEqual([23, 24]);
    g = ok(g, 0, { t: 'undo' });
    expect(g.players[0].pieces.some((q) => q.kind === 'lakeF')).toBe(false);
  });
  it('joins road and rail networks that are attached to the same lake into one network, and not without the lake', () => {
    const net = (lake: boolean) => board([
      ['railS', 3, 0], ['railT', 10, 0], ['railS', 11, 1], ['railS', 12, 1], ['railS', 13, 1],          // exits 3 and 13
      ['railS', 45, 0], ['railT', 38, 2], ['railS', 37, 1], ['railS', 36, 1], ['railS', 35, 1],         // exits 45 and 35
      ['pierRail', 17, 0], ['pierRail', 31, 2], ...(lake ? [['lakeT', 24, 1] as [Kind2, number, 1]] : []),
    ]);
    const without = scoreBoard(L, net(false), BOTH);
    expect(without.networks.map((n) => n.exits.length)).toEqual([2, 2]);
    expect(without.netPoints).toBe(8);
    const withLake = scoreBoard(L, net(true), BOTH);
    expect(withLake.networks).toHaveLength(1);
    expect(withLake.networks[0].exits).toHaveLength(4);
    expect(withLake.netPoints).toBe(12);
    expect(withLake.errors).toHaveLength(0);
    expect(withLake.lake?.points).toBe(3);
  });
  it('a link made only through a lake is reported as a mixed link without a vehicle route, and the reveal wave crosses the water', () => {
    const rails = [
      ['railS', 3, 0], ['railT', 10, 0], ['railS', 11, 1], ['railS', 12, 1], ['railS', 13, 1],
      ['railS', 45, 0], ['railT', 38, 2], ['railS', 37, 1], ['railS', 36, 1], ['railS', 35, 1],
      ['pierRail', 17, 0], ['pierRail', 31, 2],
    ] as Parameters<typeof piecesOf>[0];
    const before = board(rails);
    const after = board([...rails, ['lakeT', 24, 1]]);
    const links = diffLinks(L, before, after).links;
    expect(links).toHaveLength(1);
    expect(links[0].via).toBe('mixed');
    expect(routeBetween2(L, after, { slot: 1 }, { slot: 7 })).toBeNull();      // no vehicle can run it
    const net = analyze2(L, after).networks[0];
    expect(waveOrder(L, after, net).map((w) => w.cell)).toContain(24);          // the wave does reach the lake
  });
  it('a pier with both stems is a station: a rail exit and a road exit meet in it and form a network, with no lake needed', () => {
    const b = board([
      ['railS', 3, 0], ['railS', 10, 0], ['pierBoth', 17, 0],                       // rail from the exit of cell 3 down to the pier (stem N)
      ['roadC', 16, 1], ['roadC', 23, 3], ['roadS', 22, 1], ['roadS', 21, 1],        // the road stem W runs round to the road exit of cell 21
    ]);
    const s = scoreBoard(L, b, LAKES);
    expect(s.networks.map((n) => n.exits)).toEqual([[1, 10]]);
    expect(s.netPoints).toBe(4);
    expect(s.errors).toHaveLength(0);                                                // the free water side is no error
    expect(s.lake?.points).toBe(1);                                                  // the pier alone is a lake of one cell
  });
});

describe('rounds, optional dice and old saves', () => {
  it('lasts 6 rounds with any expansion and 7 without', () => {
    expect(roundsFor({ rivers: false, lakes: false })).toBe(7);
    for (const e of [RIVERS, LAKES, BOTH]) expect(roundsFor(e)).toBe(6);
    for (const e of [undefined, { rivers: false, lakes: false }, RIVERS, BOTH]) {
      let g = newGame2({ seed: 11, expansions: e });
      const n = roundsOf(g);
      expect(n).toBe(e && (e.rivers || e.lakes) ? 6 : 7);
      for (let guard = 0; guard < 20 && g.phase === 'place'; guard++) {
        for (const seat of [0, 1] as Seat[]) for (const i of randomRound2(g, seat)) g = ok(g, seat, i);
      }
      expect(g.phase).toBe('sealed');
      expect(g.round).toBe(n);
    }
  });
  it('lets a player skip any or all expansion dice, but still makes them place the route dice', () => {
    const g = withDice(newGame2({ seed: 3, expansions: BOTH }), { rivers: ['riverS', 'riverC'], lakes: ['lakeB', 'pierRail'] });
    expect(g.dice.rivers).toBeDefined();
    // place the route dice only, then done: allowed, nothing skipped counts for the expansion dice
    let s = g;
    for (const die of [0, 1, 2, 3] as const) {
      const a = legalActions2(s, 0, die)[0];
      if (a) s = ok(s, 0, act(a));
    }
    s = ok(s, 0, { t: 'done' });
    expect(s.players[0].done).toBe(true);
    expect(s.players[0].skipped).toBeLessThanOrEqual(4);
    // a player with an unplaced route die that can be placed may not finish
    expect(err(g, 0, { t: 'done' })).toBe('must_place');
  });
  it('draws each expansion die at most once, with its face and only when it was rolled', () => {
    let g = withDice(newGame2({ seed: 3, expansions: RIVERS }), { rivers: ['riverS', 'bridgeRail'] });
    const a: Action2 = { t: 'die', die: 4, kind: 'riverS', cell: 24, rot: 0, flip: false };
    expect(err(g, 0, act({ ...a, kind: 'riverC' }))).toBe('bad_kind');
    expect(err(g, 0, act({ ...a, die: 6 }))).toBe('bad_kind');             // no lake dice in this game
    g = ok(g, 0, act(a));
    expect(err(g, 0, act({ ...a, cell: 25 }))).toBe('die_used');
    expect(usedDice2(g.players[0])).toEqual([false, false, false, false, true, false, false, false]);
    expect(legalActions2(g, 0, 4)).toEqual([]);
    expect(legalActions2(g, 0, 5).length).toBeGreaterThan(0);
    expect(err(g, 0, act({ t: 'die', die: 5, kind: 'bridgeRail', cell: 5, rot: 0, flip: false }))).toBe('no_link');   // a bridge alone, far from anything
    expect(kindsForDie2(g.dice, 6)).toEqual([]);
    expect(hasLegalAction2(g, 0, 7)).toBe(false);
    expect(err(g, 0, act({ t: 'die', die: 8 as never, kind: 'riverS', cell: 0, rot: 0, flip: false }))).toBe('bad_intent');
  });
  it('reads a save without the field as both expansions off, and round trips the field', () => {
    const g = newGame2({ seed: 4 });
    const old: Record<string, unknown> = JSON.parse(encodeGame2(g));
    delete old.expansions;
    const back = decodeGame2(JSON.stringify(old));
    expect(back?.expansions).toEqual({ rivers: false, lakes: false });
    expect(roundsOf(back as Game2State)).toBe(7);
    const on = newGame2({ seed: 4, expansions: BOTH });
    const rt = decodeGame2(encodeGame2(on));
    expect(rt).toEqual(on);
    expect(rt?.dice.rivers).toBeDefined();
    // a game with the expansion on but a roll without its dice, and a bad toggle, are refused
    expect(decodeGame2(JSON.stringify({ ...on, dice: { ...on.dice, rivers: undefined } }))).toBeNull();
    expect(decodeGame2(JSON.stringify({ ...on, expansions: { rivers: 1, lakes: true } }))).toBeNull();
    expect(decodeGame2(JSON.stringify({ ...g, round: 7, expansions: BOTH }))).toBeNull();
  });
  it('plays whole random games with each expansion combination and ends with consistent final scores', () => {
    for (const e of [RIVERS, LAKES, BOTH]) {
      let g = newGame2({ seed: 21, expansions: e });
      for (let guard = 0; guard < 30 && g.phase !== 'over'; guard++) {
        for (const seat of [0, 1] as Seat[]) for (const i of randomRound2(g, seat)) g = ok(g, seat, i);
      }
      expect(g.phase).toBe('over');
      const f = g.final?.[0];
      expect(f?.river !== undefined).toBe(e.rivers);
      expect(f?.lake !== undefined).toBe(e.lakes);
      expect(decodeGame2(encodeGame2(g))).toEqual(g);
    }
  });
});
