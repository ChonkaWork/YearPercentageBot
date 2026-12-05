import { describe, expect, it } from 'vitest';
import { exitsOf2, isPier, KINDS2, stationGroups } from '../../engine2/pieces';
import type { Rot } from '../../shared/types';
import { MID } from '../../ui/board/geometry';
import { edgeEnds, glyphPaths, splitTraversal, waterPath } from './geometry2';

const nums = (d: string): number[] => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const near = (a: number[], b: readonly number[]): boolean => Math.abs(a[0] - b[0]) < 0.011 && Math.abs(a[1] - b[1]) < 0.011;
const ROTS: Rot[] = [0, 1, 2, 3];

describe('glyphPaths (PLAN-V2 7.3, 8.4)', () => {
  it('strokes of every kind, rotation and flip start and end exactly on the edge midpoints of the exits', () => {
    for (const kind of KINDS2) {
      for (const flip of [false, true]) {
        for (const rot of ROTS) {
          const p = glyphPaths(kind, rot, flip);
          for (const s of p.strokes) {
            const n = nums(s.d);
            expect(near(n.slice(0, 2), MID[s.from]), `${kind} ${rot} ${flip} start`).toBe(true);
            if (s.to !== null) expect(near(n.slice(-2), MID[s.to]), `${kind} ${rot} ${flip} end`).toBe(true);
          }
          // per net: the edge midpoints reached are exactly the exits of that net
          const groups = exitsOf2(kind, rot, flip);
          for (const net of ['rail', 'road'] as const) {
            const want = new Set(groups.flat().filter((e) => e.net === net).map((e) => MID[e.dir].join(',')));
            expect(edgeEnds(p, net), `${kind} ${rot} ${flip} ${net}`).toEqual(want);
          }
          // every stroke carries the net of the exits it belongs to
          for (const s of p.strokes) {
            const nets = groups[s.group].filter((e) => e.dir === s.from).map((e) => e.net);
            expect(nets, `${kind} stroke net`).toContain(s.net);
          }
        }
      }
    }
  });

  it('rail and road strokes only appear for kinds that have that net, and stations match stationGroups', () => {
    for (const kind of KINDS2) {
      for (const flip of [false, true]) {
        for (const rot of ROTS) {
          const p = glyphPaths(kind, rot, flip);
          expect(p.stations.length, kind).toBe(isPier(kind) ? 1 : stationGroups(kind, rot, flip).filter(Boolean).length);   // a pier is a station on the water
          for (const st of p.stations) expect(isPier(kind) || stationGroups(kind, rot, flip)[st.group]).toBe(true);
        }
      }
    }
    expect(glyphPaths('railS', 0, false).strokes.every((s) => s.net === 'rail')).toBe(true);
    expect(glyphPaths('roadT', 1, false).strokes.every((s) => s.net === 'road')).toBe(true);
    const nets = new Set(glyphPaths('stThrough', 0, false).strokes.map((s) => s.net));
    expect([...nets].sort()).toEqual(['rail', 'road']);
  });

  it('the river bridges carry the road or the rail over the river on a deck', () => {
    for (const [kind, net] of [['bridgeRoad', 'road'], ['bridgeRail', 'rail']] as const) {
      for (const rot of ROTS) {
        const p = glyphPaths(kind, rot, false);
        expect(p.bridge?.water, kind).toBe(true);
        expect(p.strokes.filter((s) => s.over).map((s) => s.net), kind).toEqual([net]);
        expect(p.strokes.filter((s) => !s.over).map((s) => s.net), kind).toEqual(['river']);
        expect(p.bridge?.angle).toBe(rot % 2 === 0 ? 0 : 90);
      }
    }
  });

  it('lake cells draw water on exactly their water sides and piers add stems and a plate', () => {
    expect(glyphPaths('riverS', 0, false).water).toBeNull();
    expect(glyphPaths('lakeB', 0, false).water).toEqual([2]);
    expect(glyphPaths('lakeF', 0, false).water?.slice().sort()).toEqual([0, 1, 2, 3]);
    const pier = glyphPaths('pierBoth', 0, false);
    expect(pier.water).toEqual([2]);
    expect(pier.strokes.map((s) => s.net).sort()).toEqual(['rail', 'road']);
    expect(pier.strokes.every((s) => s.role === 'stem')).toBe(true);
    expect(waterPath([0, 1, 2, 3]).fill).toBe('M0 0L100 0L100 100L0 100L0 0Z');       // a full cell is a plain square
    expect(waterPath([2]).shore).not.toBe('');
  });

  it('via carries the rail over the road; no other kind has a bridge', () => {
    for (const rot of ROTS) {
      const p = glyphPaths('via', rot, false);
      expect(p.bridge).not.toBeNull();
      expect(p.strokes.filter((s) => s.over).every((s) => s.net === 'rail')).toBe(true);
      expect(p.strokes.filter((s) => s.over)).toHaveLength(1);
      expect(p.strokes.filter((s) => !s.over).every((s) => s.net === 'road')).toBe(true);
    }
    expect(glyphPaths('via', 0, false).bridge?.angle).toBe(90);
    expect(glyphPaths('via', 1, false).bridge?.angle).toBe(0);
    for (const k of KINDS2.filter((x) => x !== 'via' && x !== 'bridgeRoad' && x !== 'bridgeRail')) expect(glyphPaths(k, 0, false).bridge, k).toBeNull();
  });

  it('a three-exit group is a through line plus a stem that ends in the middle', () => {
    for (const kind of ['railT', 'roadT'] as const) {
      const p = glyphPaths(kind, 0, false);
      expect(p.strokes.filter((s) => s.role === 'stem')).toHaveLength(1);
      expect(p.strokes.filter((s) => s.role === 'through')).toHaveLength(1);
      const stem = p.strokes.find((s) => s.role === 'stem')!;
      expect(near(nums(stem.d).slice(-2), [50, 50])).toBe(true);
    }
  });

  it('the specials draw each net on its own: crossroads as two through lines, forks with a stem, the corner station as four stems meeting at its plate', () => {
    for (const kind of ['roadCross', 'railCross'] as const) {
      const p = glyphPaths(kind, 0, false);
      expect(p.strokes.filter((s) => s.role === 'through')).toHaveLength(2);
      expect(p.strokes).toHaveLength(2);
      expect(p.stations).toHaveLength(0);
    }
    for (const kind of ['roadFork', 'railFork'] as const) {
      const p = glyphPaths(kind, 0, false);
      expect(p.strokes.filter((s) => s.role === 'through')).toHaveLength(1);
      expect(p.strokes.filter((s) => s.role === 'stem')).toHaveLength(2);        // one stem of each net
      expect(p.stations).toHaveLength(1);
    }
    const c = glyphPaths('stCorner', 0, false);
    expect(c.strokes.filter((s) => s.role === 'stem')).toHaveLength(4);
    expect(c.stations).toHaveLength(1);
    const t = glyphPaths('stThrough', 0, false);
    expect(t.strokes.filter((s) => s.role === 'through')).toHaveLength(2);
    expect(t.stations).toHaveLength(1);
  });

  it('splitTraversal halves meet at the middle, on the circle for an arc and at the centre for a line', () => {
    const line = splitTraversal(0, 2);
    expect(line.mid).toEqual([50, 50]);
    const arc = splitTraversal(0, 1); // N to E around the north-east corner (100, 0)
    expect(Math.hypot(arc.mid[0] - 100, arc.mid[1])).toBeCloseTo(50, 5);
    expect(near(nums(arc.first).slice(-2), arc.mid)).toBe(true);
    expect(near(nums(arc.second).slice(-2), arc.mid)).toBe(true);
    expect(arc.corner).toEqual([100, 0]);
  });

  it('station plates stay inside the cell', () => {
    for (const kind of KINDS2) {
      for (const flip of [false, true]) {
        for (const rot of ROTS) {
          for (const st of glyphPaths(kind, rot, flip).stations) {
            expect(st.px).toBeGreaterThan(8);
            expect(st.px).toBeLessThan(92);
            expect(st.py).toBeGreaterThan(8);
            expect(st.py).toBeLessThan(92);
          }
        }
      }
    }
  });
});
