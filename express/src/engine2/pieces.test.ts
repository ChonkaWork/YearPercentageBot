import { describe, expect, it } from 'vitest';
import type { Dir, Rot } from '../shared/types';
import type { Exit2, Kind2 } from '../shared/types2';
import { ALL_DIE_KINDS, canonOrient, DIE_KINDS, exitsOf2, isSpecial, isStationKind, KINDS2, orientsOf, SPECIAL_KINDS, stationGroups } from './pieces';

// Hand-written table at rot 0, flip false: 'N:R' is a rail exit on the north side. Groups are separated by '|'.
const TABLE: Record<Kind2, string> = {
  railS: 'N:R S:R',
  railC: 'N:R E:R',
  railT: 'N:R E:R S:R',
  roadS: 'N:D S:D',
  roadC: 'N:D E:D',
  roadT: 'N:D E:D S:D',
  stS: 'N:R S:D',
  stC: 'N:R E:D',
  via: 'N:R S:R|E:D W:D',
  roadFork: 'N:D E:D S:D W:R',
  railFork: 'N:R E:R S:R W:D',
  roadCross: 'N:D E:D S:D W:D',
  railCross: 'N:R E:R S:R W:R',
  stCorner: 'N:D E:D S:R W:R',
  stThrough: 'N:D S:D E:R W:R',
  riverS: 'N:V S:V',
  riverC: 'N:V E:V',
  bridgeRoad: 'N:V S:V|E:D W:D',
  bridgeRail: 'N:V S:V|E:R W:R',
  lakeB: 'S:L',
  lakeC: 'S:L E:L',
  lakeT: 'E:L S:L W:L',
  pierBoth: 'N:R W:D S:L',
  pierRail: 'N:R S:L',
  pierRoad: 'N:D S:L',
  lakeF: 'N:L E:L S:L W:L',
};
const DIR: Record<string, Dir> = { N: 0, E: 1, S: 2, W: 3 };
const parse = (s: string): Exit2[][] =>
  s.split('|').map((g) => g.split(' ').map((t) => ({ dir: DIR[t[0]], net: ({ R: 'rail', D: 'road', V: 'river', L: 'lake' } as const)[t[2] as 'R'] } as Exit2)));
const norm = (gs: Exit2[][]): string[][] => gs.map((g) => g.map((e) => `${e.dir}${e.net}`).sort()).sort();

const SIZES: Record<Kind2, number> = {
  railS: 2, railC: 4, railT: 4, roadS: 2, roadC: 4, roadT: 4, stS: 4, stC: 8, via: 2,
  roadFork: 4, railFork: 4, roadCross: 1, railCross: 1, stCorner: 4, stThrough: 2,
  riverS: 2, riverC: 4, bridgeRoad: 2, bridgeRail: 2, lakeB: 4, lakeC: 4, lakeT: 4, pierBoth: 8, pierRail: 4, pierRoad: 4, lakeF: 1,
};
const ROTS: Rot[] = [0, 1, 2, 3];

describe('piece sets', () => {
  it('has 26 kinds: 9 base die kinds, 6 specials, 4 river kinds, 6 lake die kinds and the auto-fill', () => {
    expect(KINDS2).toHaveLength(26);
    expect(new Set(KINDS2).size).toBe(26);
    expect(DIE_KINDS).toHaveLength(9);
    expect(SPECIAL_KINDS).toHaveLength(6);
    expect([...ALL_DIE_KINDS, ...SPECIAL_KINDS, 'lakeF'].sort()).toEqual([...KINDS2].sort());
    for (const k of SPECIAL_KINDS) expect(isSpecial(k)).toBe(true);
    for (const k of DIE_KINDS) expect(isSpecial(k)).toBe(false);
  });
  it('station kinds are the two die stations, four of the specials (not the crossroads) and the rail-and-road pier', () => {
    expect(KINDS2.filter(isStationKind).sort()).toEqual(['pierBoth', 'railFork', 'roadFork', 'stC', 'stCorner', 'stS', 'stThrough']);
  });
  it('the six specials are the shapes of the rules: every end joined inside the tile', () => {
    const nets = (k: Kind2): string => exitsOf2(k, 0, false)[0].map((e) => e.net).sort().join('');
    for (const k of SPECIAL_KINDS) expect(exitsOf2(k, 0, false)).toHaveLength(1);
    expect(nets('roadFork')).toBe('railroadroadroad');
    expect(nets('railFork')).toBe('railrailrailroad');
    expect(nets('roadCross')).toBe('roadroadroadroad');
    expect(nets('railCross')).toBe('railrailrailrail');
    expect(nets('stCorner')).toBe('railrailroadroad');
    expect(nets('stThrough')).toBe('railrailroadroad');
    // corner: the two roads are adjacent, through: they are opposite
    const roads = (k: Kind2): number[] => exitsOf2(k, 0, false)[0].filter((e) => e.net === 'road').map((e) => e.dir);
    expect((roads('stCorner')[0] + 2) % 4).not.toBe(roads('stCorner')[1]);
    expect((roads('stThrough')[0] + 2) % 4).toBe(roads('stThrough')[1]);
  });
  it('the overpass keeps rail and road apart, the stations join them', () => {
    expect(stationGroups('via', 0, false)).toEqual([false, false]);
    expect(exitsOf2('stS', 0, false)).toEqual(parse('N:R S:D'));            // opposite sides
    expect((exitsOf2('stC', 0, false)[0][0].dir + 2) % 4).not.toBe(exitsOf2('stC', 0, false)[0][1].dir);   // adjacent sides
  });
});

describe('exitsOf2 at rot 0', () => {
  for (const k of KINDS2) {
    it(`${k} matches the table`, () => {
      expect(exitsOf2(k, 0, false)).toEqual(parse(TABLE[k]));
    });
  }
  it('returns a fresh copy', () => {
    const a = exitsOf2('railS', 0, false);
    a[0][0].dir = 3;
    expect(exitsOf2('railS', 0, false)[0][0].dir).toBe(0);
  });
});

describe('rotation and flip laws', () => {
  it('rotating adds one quarter turn to every exit', () => {
    for (const k of KINDS2) for (const flip of [false, true]) for (const r of ROTS) {
      const base = exitsOf2(k, 0, flip);
      const rotd = exitsOf2(k, r, flip);
      expect(rotd.map((g) => g.map((e) => e.dir))).toEqual(base.map((g) => g.map((e) => (e.dir + r) % 4)));
      expect(rotd.map((g) => g.map((e) => e.net))).toEqual(base.map((g) => g.map((e) => e.net)));
    }
  });
  it('four quarter turns are the identity, in the data too', () => {
    for (const k of KINDS2) {
      const base = exitsOf2(k, 0, false);
      let cur = base;
      for (let i = 0; i < 4; i++) cur = cur.map((g) => g.map((e) => ({ dir: ((e.dir + 1) % 4) as Dir, net: e.net })));
      expect(cur).toEqual(base);
      expect(exitsOf2(k, 1, false).map((g) => g.map((e) => (e.dir + 3) % 4))).toEqual(base.map((g) => g.map((e) => e.dir)));
    }
  });
  it('flip swaps E and W (before rotating) and twice is the identity', () => {
    for (const k of KINDS2) {
      const base = exitsOf2(k, 0, false);
      const flipped = exitsOf2(k, 0, true);
      expect(flipped).toEqual(base.map((g) => g.map((e) => ({ dir: (e.dir === 1 ? 3 : e.dir === 3 ? 1 : e.dir) as Dir, net: e.net }))));
      const twice = flipped.map((g) => g.map((e) => ({ dir: (e.dir === 1 ? 3 : e.dir === 3 ? 1 : e.dir) as Dir, net: e.net })));
      expect(twice).toEqual(base);
    }
  });
  it('flip is applied before rotation', () => {
    // stC rot 0 flip: [N:R, W:D]; rot 1 rotates that to [E:R, N:D].
    expect(exitsOf2('stC', 1, true)).toEqual([[{ dir: 1, net: 'rail' }, { dir: 0, net: 'road' }]]);
  });
  it('the mirror form of stC is not reachable by rotation', () => {
    for (const k of ['stC'] as Kind2[]) {
      const rotated = new Set(ROTS.map((r) => JSON.stringify(norm(exitsOf2(k, r, false)))));
      expect(rotated.has(JSON.stringify(norm(exitsOf2(k, 0, true))))).toBe(false);
    }
  });
});

describe('orientsOf', () => {
  for (const k of KINDS2) {
    it(`${k} has ${SIZES[k]} distinct orientations`, () => {
      const list = orientsOf(k);
      expect(list).toHaveLength(SIZES[k]);
      expect(new Set(list.map((o) => JSON.stringify(norm(exitsOf2(k, o.rot, o.flip))))).size).toBe(SIZES[k]);
    });
  }
  it('orders by flip then rot, starting at rot 0 flip false', () => {
    for (const k of KINDS2) {
      const list = orientsOf(k);
      expect(list[0]).toEqual({ rot: 0, flip: false });
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i];
        expect(Number(a.flip) * 4 + a.rot).toBeLessThan(Number(b.flip) * 4 + b.rot);
      }
    }
  });
  it('returns a fresh copy', () => {
    orientsOf('railS').pop();
    expect(orientsOf('railS')).toHaveLength(2);
  });
});

describe('canonOrient', () => {
  it('is idempotent and keeps the exit layout for all 15 x 8 inputs', () => {
    for (const k of KINDS2) {
      const members = new Set(orientsOf(k).map((o) => `${o.rot}${o.flip}`));
      for (const flip of [false, true]) for (const r of ROTS) {
        const c = canonOrient(k, r, flip);
        expect(members.has(`${c.rot}${c.flip}`)).toBe(true);
        expect(norm(exitsOf2(k, c.rot, c.flip))).toEqual(norm(exitsOf2(k, r, flip)));
        expect(canonOrient(k, c.rot, c.flip)).toEqual(c);
      }
    }
  });
  it('maps an orientation list member to itself', () => {
    for (const k of KINDS2) for (const o of orientsOf(k)) expect(canonOrient(k, o.rot, o.flip)).toEqual(o);
  });
});

describe('stationGroups', () => {
  it('flags the groups that hold both nets', () => {
    expect(stationGroups('stS', 0, false)).toEqual([true]);
    expect(stationGroups('roadFork', 2, true)).toEqual([true]);
    expect(stationGroups('stThrough', 0, false)).toEqual([true]);
    expect(stationGroups('via', 0, false)).toEqual([false, false]);
    expect(stationGroups('roadCross', 1, false)).toEqual([false]);
    expect(stationGroups('railT', 0, false)).toEqual([false]);
  });
  it('a kind is a station kind iff some group is a station group', () => {
    for (const k of KINDS2) expect(stationGroups(k, 0, false).some(Boolean)).toBe(isStationKind(k));
  });
});
