import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../shared/rng';
import type { Layout2, Placed2, QuestId } from '../shared/types2';
import { analyze2 } from './graph';
import { fixtureLayout } from './layout';
import { drawQuests, QUEST_GROUP, QUEST_IDS, questFulfilled, questProgress } from './quests';
import { applyTuning2 } from './tuning';
import {
  kingsThree, layoutWith, lineOf, pieceFor, piecesOf, railTwo, ringArc, ringPieces, serpentine, squareLoop, transferTwo, usePlanDefaults2,
} from './testkit';

usePlanDefaults2();
const L = fixtureLayout();

interface Case { id: QuestId; layout?: Layout2; yes: Placed2[]; no: Placed2[] }
/** A 2x2 loop of four transfers (corner transfers alternate rail and road along the loop). */
const fourStations = (): Placed2[] => [
  pieceFor(8, { 1: 'rail', 2: 'road' }), pieceFor(9, { 3: 'rail', 2: 'road' }),
  pieceFor(16, { 3: 'road', 0: 'rail' }), pieceFor(15, { 1: 'road', 0: 'rail' }),
];
const cases: Case[] = [
  { id: 'express', layout: layoutWith({ 1: 'shack', 5: 'hogsmeade' }), yes: railTwo(), no: railTwo().filter((p) => p.cell !== 38) },
  { id: 'nightBus', layout: layoutWith({ 0: 'burrow', 3: 'cauldron', 6: 'diagon', 4: 'privet' }),
    yes: piecesOf([['roadC', 27, 1], ['roadS', 34, 0], ['roadC', 41, 0]]), no: piecesOf([['roadC', 27, 1], ['roadC', 41, 0]]) },
  { id: 'crossTown', layout: layoutWith({ 7: 'quidditch', 8: 'burrow', 9: 'platform', 3: 'godric' }), yes: transferTwo(), no: transferTwo().filter((p) => p.cell !== 28) },
  { id: 'fiveStops', yes: ringArc(3, 5), no: ringArc(3, 4) },
  { id: 'fourSides', yes: ringArc(1, 7), no: ringArc(1, 6) },
  { id: 'heart', yes: serpentine('kingsX', 0), no: serpentine() },
  { id: 'threeTransfers', yes: fourStations(), no: fourStations().slice(0, 3) },
  { id: 'ring', yes: squareLoop(), no: squareLoop().filter((p) => p.cell !== 8) },
  { id: 'tidy', yes: squareLoop(), no: [...squareLoop().filter((p) => p.cell !== 8)] },
  { id: 'longBoth', yes: [...lineOf('rail', 14, 6, true), ...lineOf('road', 28, 6, true)], no: [...lineOf('rail', 14, 6, true), ...lineOf('road', 28, 5, true)] },
];

describe('every quest: just fulfilled and just failed', () => {
  for (const c of cases) {
    const layout = c.layout ?? L;
    it(`${c.id}: fulfils on the winning board`, () => {
      expect(questFulfilled(c.id, layout, c.yes)).toBe(true);
      expect(questProgress(c.id, layout, c.yes)).toBe(1);
    });
    it(`${c.id}: fails on the near miss and progress stays at or below 0.95`, () => {
      expect(questFulfilled(c.id, layout, c.no)).toBe(false);
      const p = questProgress(c.id, layout, c.no);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(0.95);
    });
    it(`${c.id}: is not fulfilled by an empty board`, () => {
      expect(questFulfilled(c.id, layout, [])).toBe(false);
      expect(questProgress(c.id, layout, [])).toBeLessThan(1);
    });
  }
  it('covers all ten quests', () => {
    expect(cases.map((c) => c.id).sort()).toEqual([...QUEST_IDS].sort());
  });
});

describe('quest details', () => {
  it('express ignores road: two rail exits joined only through a road stretch do not count', () => {
    const layout = layoutWith({ 7: 'platform', 9: 'hogsmeade', 1: 'quidditch' });
    const bridge = piecesOf([['railC', 35, 3], ['stS', 28, 2], ['roadS', 21, 0], ['stS', 14, 0], ['railC', 7, 2]]);
    expect(analyze2(layout, bridge).networks[0].exits).toEqual([7, 9]);   // one network in the full graph
    expect(questFulfilled('express', layout, bridge)).toBe(false);
  });
  it('crossTown needs one network, not two joined by a via', () => {
    const layout = layoutWith({ 7: 'quidditch', 8: 'burrow', 9: 'platform', 3: 'godric' });
    expect(questFulfilled('crossTown', layout, transferTwo())).toBe(true);
  });
  it('heart needs a station kind on cell 24 and a lit window', () => {
    expect(questFulfilled('heart', L, piecesOf([['kingsX', 24, 0]]))).toBe(false);   // not served
    expect(questFulfilled('heart', L, serpentine('stS', 1))).toBe(true);
    expect(questProgress('heart', L, piecesOf([['kingsX', 24, 0]]))).toBeGreaterThan(questProgress('heart', L, []));
  });
  it('threeTransfers counts only stations without a loose end', () => {
    const open = piecesOf([['stS', 3, 0], ['stS', 10, 0], ['stS', 17, 0]]);
    expect(questFulfilled('threeTransfers', L, open)).toBe(false);
  });
  it('tidy needs twelve pieces and no loose end', () => {
    expect(questFulfilled('tidy', L, [...squareLoop(), ...piecesOf([['railS', 0, 0]])])).toBe(false);
    expect(questFulfilled('tidy', L, ringPieces())).toBe(true);
  });
  it('quest numbers come from the tuning', () => {
    applyTuning2({ QUEST_N: { fiveStops: 3 } });
    expect(questFulfilled('fiveStops', L, ringArc(3, 3))).toBe(true);
    applyTuning2({ QUEST_N: { fiveStops: 5 } });
    expect(questFulfilled('fiveStops', L, ringArc(3, 3))).toBe(false);
  });
});

describe('questProgress', () => {
  it('grows as the board gets closer to the goal', () => {
    expect(questProgress('fiveStops', L, ringArc(3, 4))).toBeGreaterThan(questProgress('fiveStops', L, ringArc(3, 2)));
    expect(questProgress('longBoth', L, lineOf('rail', 14, 6, true))).toBeGreaterThan(questProgress('longBoth', L, lineOf('rail', 14, 2, true)));
  });
  it('is 1 exactly when fulfilled on a full ring and capped otherwise', () => {
    for (const id of QUEST_IDS) {
      for (const board of [ringPieces(), ringArc(0, 6), kingsThree(), serpentine(), squareLoop(), []]) {
        const p = questProgress(id, L, board);
        if (questFulfilled(id, L, board)) expect(p).toBe(1);
        else { expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(0.95); }
      }
    }
  });
});

describe('drawQuests', () => {
  const draws = Array.from({ length: 300 }, (_, i) => drawQuests(mulberry32(i + 1)));
  it('returns three distinct quests', () => {
    for (const d of draws) { expect(d).toHaveLength(3); expect(new Set(d).size).toBe(3); }
  });
  it('never returns two of one group', () => {
    for (const d of draws) {
      for (const grp of ['A', 'B']) expect(d.filter((q) => QUEST_GROUP[q] === grp).length).toBeLessThanOrEqual(1);
    }
  });
  it('is deterministic and varies', () => {
    expect(drawQuests(mulberry32(5))).toEqual(drawQuests(mulberry32(5)));
    expect(new Set(draws.map((d) => d.join())).size).toBeGreaterThan(50);
    for (const q of QUEST_IDS) expect(draws.some((d) => d.includes(q))).toBe(true);
  });
});
