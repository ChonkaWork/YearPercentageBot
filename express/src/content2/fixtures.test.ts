import { describe, expect, it } from 'vitest';
import { canonOrient, KINDS2 } from '../engine2/pieces';
import { FIXTURE_BOARD, FIXTURE_LAYOUT } from './fixtures';
import { PLACE_IDS2, PLACES2 } from './places2';

describe('places2', () => {
  it('has 6 rail and 6 road places, the two new ones in the same style', () => {
    expect(PLACE_IDS2).toHaveLength(12);
    expect(PLACE_IDS2.filter((p) => PLACES2[p].net === 'rail')).toHaveLength(6);
    expect(PLACE_IDS2.filter((p) => PLACES2[p].net === 'road')).toHaveLength(6);
    expect(PLACES2.platform).toEqual({ name: 'Платформа 9¾', net: 'rail', icon: 'depot' });
    expect(PLACES2.cauldron.icon).toBe('pub');
    expect(PLACES2.privet.name).toBe('Тисова вулиця, 4');
    expect(PLACES2.hagrid.net).toBe('rail');
    expect(PLACES2.honey.net).toBe('road');
    expect(new Set(PLACE_IDS2.map((p) => PLACES2[p].name)).size).toBe(12);
  });
});

describe('FIXTURE_LAYOUT', () => {
  it('lists the twelve exits with the nets of their places', () => {
    expect(FIXTURE_LAYOUT.exits).toHaveLength(12);
    for (const e of FIXTURE_LAYOUT.exits) expect(e.net).toBe(PLACES2[e.place].net);
    expect(new Set(FIXTURE_LAYOUT.exits.map((e) => e.place)).size).toBe(12);
  });
});

describe('FIXTURE_BOARD', () => {
  it('has 19 pieces, one per cell, in canonical orientation, in rounds 1 to 5', () => {
    expect(FIXTURE_BOARD).toHaveLength(19);
    expect(new Set(FIXTURE_BOARD.map((p) => p.cell)).size).toBe(19);
    for (const p of FIXTURE_BOARD) {
      expect(KINDS2).toContain(p.kind);
      expect(canonOrient(p.kind, p.rot, p.flip)).toEqual({ rot: p.rot, flip: p.flip });
      expect(p.round).toBeGreaterThanOrEqual(1);
      expect(p.round).toBeLessThanOrEqual(5);
    }
  });
});
