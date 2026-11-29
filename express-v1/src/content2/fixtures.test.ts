import { describe, expect, it } from 'vitest';
import { CASTLE_CELLS, SLOTS } from '../shared/constants2';
import type { Dir } from '../shared/types';
import type { Layout2, Net, Placed2 } from '../shared/types2';
import { canonOrient, exitsOf2, isSpecial, isStationKind, orientsOf } from '../engine2/pieces';
import { FIXTURE_BOARD, FIXTURE_LAYOUT, FIXTURE_LOOSE } from './fixtures';
import { PLACE_IDS2, PLACES2 } from './places2';

const nbr = (cell: number, d: Dir): number | null => {
  const x = cell % 7, y = Math.floor(cell / 7);
  const nx = x + (d === 1 ? 1 : d === 3 ? -1 : 0), ny = y + (d === 2 ? 1 : d === 0 ? -1 : 0);
  return nx < 0 || nx > 6 || ny < 0 || ny > 6 ? null : ny * 7 + nx;
};

/** Independent mini-analysis of a board (the engine does not exist yet): mismatch, links, loose ends, networks. */
function analyse(layout: Layout2, pieces: Placed2[]) {
  const byCell = new Map(pieces.map((p) => [p.cell, p]));
  const exitsAt = (cell: number) => {
    const p = byCell.get(cell);
    return p ? exitsOf2(p.kind, p.rot, p.flip) : null;
  };
  const netFacing = (cell: number, d: Dir): Net | null => {
    const g = exitsAt(cell);
    if (!g) return null;
    for (const grp of g) for (const e of grp) if (e.dir === d) return e.net;
    return null;
  };
  const boardExit = (cell: number, side: Dir) => layout.exits.find((e) => e.cell === cell && e.side === side) ?? null;
  let mismatches = 0;
  const loose: { cell: number; dir: Dir }[] = [];
  // union-find over nodes: `c:g` for piece groups, `s:n` for slots
  const parent = new Map<string, string>();
  const find = (a: string): string => {
    if (!parent.has(a)) parent.set(a, a);
    let r = a;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(a, r);
    return r;
  };
  const union = (a: string, b: string) => parent.set(find(a), find(b));
  for (const p of pieces) {
    const groups = exitsAt(p.cell)!;
    groups.forEach((grp, gi) => {
      find(`${p.cell}:${gi}`);
      for (const e of grp) {
        const n = nbr(p.cell, e.dir);
        const be = boardExit(p.cell, e.dir);
        if (be) {
          if (be.net !== e.net) mismatches++;
          else union(`${p.cell}:${gi}`, `s:${be.slot}`);
        }
        if (n === null) continue;
        const back = netFacing(n, ((e.dir + 2) % 4) as Dir);
        if (back === null) loose.push({ cell: p.cell, dir: e.dir });
        else if (back !== e.net) mismatches++;
        else {
          const og = exitsAt(n)!.findIndex((g2) => g2.some((x) => x.dir === (e.dir + 2) % 4));
          union(`${p.cell}:${gi}`, `${n}:${og}`);
        }
      }
    });
  }
  const comps = new Map<string, number[]>();
  for (const s of layout.exits) {
    const r = find(`s:${s.slot}`);
    comps.set(r, [...(comps.get(r) ?? []), s.slot]);
  }
  const networks = [...comps.values()].filter((e) => e.length >= 2).map((e) => e.sort((a, b) => a - b));
  return { mismatches, loose, networks, byCell, find, boardExit };
}

describe('places2', () => {
  it('has 5 rail and 5 road places with the names and icons of the plan', () => {
    expect(PLACE_IDS2).toHaveLength(10);
    expect(PLACE_IDS2.filter((p) => PLACES2[p].net === 'rail')).toHaveLength(5);
    expect(PLACE_IDS2.filter((p) => PLACES2[p].net === 'road')).toHaveLength(5);
    expect(PLACES2.platform).toEqual({ name: 'Платформа 9¾', net: 'rail', icon: 'depot' });
    expect(PLACES2.cauldron.icon).toBe('pub');
    expect(PLACES2.privet.name).toBe('Тисова вулиця, 4');
  });
});

describe('FIXTURE_LAYOUT', () => {
  const ex = FIXTURE_LAYOUT.exits;
  it('lists slots 0..9 in the order of the plan, on the SLOTS cells', () => {
    expect(ex.map((e) => e.place)).toEqual(['cauldron', 'hogsmeade', 'gringotts', 'burrow', 'diagon', 'shack', 'privet', 'platform', 'godric', 'quidditch']);
    ex.forEach((e, i) => {
      expect(e.slot).toBe(i);
      expect(e.cell).toBe(SLOTS[i].cell);
      expect(e.side).toBe(SLOTS[i].side);
      expect(e.net).toBe(PLACES2[e.place].net);
    });
  });
  it('satisfies the layout rules of PLAN-V2 2.1', () => {
    const net = (i: number) => ex[i].net;
    expect(ex.filter((e) => e.net === 'rail')).toHaveLength(5);
    for (const side of [[2, 3, 4], [7, 8, 9], [0, 1, 5, 6]]) expect(new Set(side.map(net)).size).toBe(2);
    expect(ex.some((e, i) => e.net === ex[(i + 1) % 10].net)).toBe(true);
    const side = (p: string) => ex.find((e) => e.place === p)!.side;
    expect(side('platform')).not.toBe(side('hogsmeade'));
    expect(side('cauldron')).not.toBe(side('privet'));
    expect(side('burrow')).not.toBe(side('quidditch'));
  });
});

describe('FIXTURE_BOARD', () => {
  const a = analyse(FIXTURE_LAYOUT, FIXTURE_BOARD);
  it('has about 16-20 pieces, one per cell, in canonical orientation', () => {
    expect(FIXTURE_BOARD.length).toBeGreaterThanOrEqual(16);
    expect(new Set(FIXTURE_BOARD.map((p) => p.cell)).size).toBe(FIXTURE_BOARD.length);
    for (const p of FIXTURE_BOARD) {
      const c = canonOrient(p.kind, p.rot, p.flip);
      expect({ rot: p.rot, flip: p.flip }).toEqual(c);
      expect(orientsOf(p.kind).some((o) => o.rot === p.rot && o.flip === p.flip)).toBe(true);
      expect(p.round).toBeGreaterThanOrEqual(1);
      expect(p.round).toBeLessThanOrEqual(7);
    }
  });
  it('has no mismatch anywhere', () => {
    expect(a.mismatches).toBe(0);
  });
  it('can be built in the stored order with the placing rule (at least one link per piece, no mismatch)', () => {
    const placed: Placed2[] = [];
    for (const p of FIXTURE_BOARD) {
      const trial = [...placed, p];
      const t = analyse(FIXTURE_LAYOUT, trial);
      expect(t.mismatches).toBe(0);
      const linked = exitsOf2(p.kind, p.rot, p.flip).some((g) => g.some((e) => {
        const be = t.boardExit(p.cell, e.dir);
        if (be && be.net === e.net) return true;
        const n = nbr(p.cell, e.dir);
        const q = n === null ? null : placed.find((x) => x.cell === n);
        return !!q && exitsOf2(q.kind, q.rot, q.flip).some((g2) => g2.some((x) => x.dir === (e.dir + 2) % 4 && x.net === e.net));
      }));
      expect(linked, `piece on cell ${p.cell}`).toBe(true);
      placed.push(p);
    }
  });
  it('respects the per-round limits: at most 4 dice pieces and 1 special', () => {
    for (let r = 1; r <= 7; r++) {
      const inRound = FIXTURE_BOARD.filter((p) => p.round === r);
      expect(inRound.filter((p) => !isSpecial(p.kind)).length).toBeLessThanOrEqual(4);
      expect(inRound.filter((p) => isSpecial(p.kind)).length).toBeLessThanOrEqual(1);
    }
    expect(FIXTURE_BOARD.filter((p) => isSpecial(p.kind)).length).toBeLessThanOrEqual(3);
  });
  it('contains both nets, two station pieces, a via and one special', () => {
    const nets = new Set<Net>();
    for (const p of FIXTURE_BOARD) for (const g of exitsOf2(p.kind, p.rot, p.flip)) for (const e of g) nets.add(e.net);
    expect([...nets].sort()).toEqual(['rail', 'road']);
    expect(FIXTURE_BOARD.filter((p) => isStationKind(p.kind)).length).toBe(2);
    expect(FIXTURE_BOARD.filter((p) => p.kind === 'via')).toHaveLength(1);
    expect(FIXTURE_BOARD.filter((p) => isSpecial(p.kind))).toHaveLength(1);
  });
  it('has exactly one loose end, where FIXTURE_LOOSE says', () => {
    expect(a.loose).toEqual([FIXTURE_LOOSE]);
  });
  it('has a 2-exit network and a 3-exit network (the via does not join rail and road)', () => {
    const sizes = a.networks.map((n) => n.length).sort();
    expect(sizes).toContain(2);
    expect(sizes).toContain(3);
    expect(a.networks).toContainEqual([1, 2]);
    expect(a.networks).toContainEqual([3, 4, 5]);
    expect(a.networks).toContainEqual([8, 9]);
  });
  it('lights castle cells 16 and 23', () => {
    for (const c of [16, 23]) {
      expect(CASTLE_CELLS).toContain(c);
      expect(a.byCell.has(c)).toBe(true);
    }
  });
});
