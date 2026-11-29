import { describe, expect, it } from 'vitest';
import { HIREABLE } from '../content/cards';
import { fight, U } from '../engine/testkit';
import { rng } from '../shared/rng';
import type { BattleEvent, BattleRecord, BUnitSnap, Unit } from '../shared/types';
import { applyEvent, BEAT_MS, battleScript, type Beat } from './battleScript';

const snap = (uid: number, atk = 1, hp = 5): BUnitSnap => ({ uid, id: 'toby', gold: false, atk, hp, kw: [] });
function record(log: BattleEvent[], start: [BUnitSnap[], BUnitSnap[]] = [[snap(1), snap(2)], [snap(3)]]): BattleRecord {
  let rows = start;
  for (const e of log) rows = applyEvent(rows, e);
  return { round: 1, first: 0, floors: [1, 1], events: [[], []], start, log, final: rows, winner: 0, damage: 1, health: [40, 39] };
}
const kinds = (b: Beat[]): string[] => b.map((x) => x.kind);

describe('applyEvent', () => {
  const rows: [BUnitSnap[], BUnitSnap[]] = [[snap(1), snap(2)], [snap(3)]];
  it('hit, stat, kw, die and summon change the rows and never the input', () => {
    const before = JSON.stringify(rows);
    expect(applyEvent(rows, { t: 'hit', uid: 3, n: 2, blocked: false, hp: 3 })[1][0].hp).toBe(3);
    expect(applyEvent(rows, { t: 'stat', uid: 1, atk: 4, hp: 9 })[0][0]).toMatchObject({ atk: 4, hp: 9 });
    expect(applyEvent(rows, { t: 'kw', uid: 2, kw: ['shield'] })[0][1].kw).toEqual(['shield']);
    expect(applyEvent(rows, { t: 'die', uids: [1, 3] })).toEqual([[snap(2)], []]);
    const s = applyEvent(rows, { t: 'summon', seat: 0, at: 1, unit: snap(9) });
    expect(s[0].map((u) => u.uid)).toEqual([1, 9, 2]);
    expect(applyEvent(rows, { t: 'attack', uid: 1, target: 3, also: [] })).toEqual(rows);
    expect(JSON.stringify(rows)).toBe(before);
  });
  it('ignores events about units that are not there', () => {
    expect(applyEvent(rows, { t: 'hit', uid: 77, n: 1, blocked: false, hp: 1 })).toEqual(rows);
  });
});

describe('grouping', () => {
  it('starts with an intro and ends with the end beat', () => {
    const b = battleScript(record([{ t: 'end', winner: 0, damage: 1, health: [40, 39] }]));
    expect(kinds(b)).toEqual(['intro', 'end']);
    expect(b[0]).toMatchObject({ ms: 900, events: [] });
    expect(b[1].ms).toBe(1200);
  });
  it('an attack beat holds the lunge, the hits, the stats and a hurt trigger', () => {
    const log: BattleEvent[] = [
      { t: 'attack', uid: 1, target: 3, also: [] },
      { t: 'hit', uid: 3, n: 1, blocked: false, hp: 4 },
      { t: 'trigger', uid: 3, why: 'hurt' },
      { t: 'stat', uid: 3, atk: 3, hp: 4 },
      { t: 'hit', uid: 1, n: 1, blocked: false, hp: 4 },
      { t: 'attack', uid: 3, target: 1, also: [] },
      { t: 'end', winner: null, damage: 0, health: [40, 40] },
    ];
    const b = battleScript(record(log));
    expect(kinds(b)).toEqual(['intro', 'attack', 'attack', 'end']);
    expect(b[1].events).toHaveLength(5);
    expect(b[1].ms).toBe(700);
  });
  it('a die opens a deaths beat; fired and reborn open their own ability beats with their summons', () => {
    const log: BattleEvent[] = [
      { t: 'attack', uid: 1, target: 3, also: [] },
      { t: 'hit', uid: 3, n: 9, blocked: false, hp: -4 },
      { t: 'die', uids: [3] },
      { t: 'trigger', uid: 3, why: 'fired' },
      { t: 'summon', seat: 1, at: 0, unit: snap(8) },
      { t: 'trigger', uid: 3, why: 'reborn' },
      { t: 'summon', seat: 1, at: 1, unit: snap(9) },
      { t: 'end', winner: null, damage: 0, health: [40, 40] },
    ];
    const b = battleScript(record(log));
    expect(kinds(b)).toEqual(['intro', 'attack', 'deaths', 'ability', 'ability', 'end']);
    expect(b[2].ms).toBe(450);
    expect(b[3].events.map((e) => e.t)).toEqual(['trigger', 'summon']);
    expect(b[4].events.map((e) => e.t)).toEqual(['trigger', 'summon']);
  });
  it('friendFired stays in the deaths beat when it follows the die directly, else opens its own beat', () => {
    const direct = battleScript(record([
      { t: 'die', uids: [1] },
      { t: 'trigger', uid: 2, why: 'friendFired' },
      { t: 'stat', uid: 2, atk: 3, hp: 6 },
      { t: 'end', winner: 0, damage: 1, health: [40, 39] },
    ]));
    expect(kinds(direct)).toEqual(['intro', 'deaths', 'end']);
    expect(direct[1].events).toHaveLength(3);
    const after = battleScript(record([
      { t: 'die', uids: [1] },
      { t: 'trigger', uid: 1, why: 'fired' },
      { t: 'summon', seat: 0, at: 0, unit: snap(9) },
      { t: 'trigger', uid: 2, why: 'friendFired' },
      { t: 'stat', uid: 2, atk: 3, hp: 6 },
      { t: 'end', winner: 0, damage: 1, health: [40, 39] },
    ]));
    expect(kinds(after)).toEqual(['intro', 'deaths', 'ability', 'ability', 'end']);
  });
  it('a hurt trigger outside an attack (a start-of-battle hit) opens its own beat', () => {
    const b = battleScript(record([
      { t: 'trigger', uid: 1, why: 'start' },
      { t: 'hit', uid: 3, n: 1, blocked: false, hp: 4 },
      { t: 'trigger', uid: 3, why: 'hurt' },
      { t: 'stat', uid: 3, atk: 3, hp: 4 },
      { t: 'end', winner: null, damage: 0, health: [40, 40] },
    ]));
    expect(kinds(b)).toEqual(['intro', 'ability', 'ability', 'end']);
  });
  it('an event card opens an event beat holding its effects, up to the next boundary', () => {
    const b = battleScript(record([
      { t: 'event', seat: 0, card: 'party' },
      { t: 'stat', uid: 1, atk: 2, hp: 6 },
      { t: 'stat', uid: 2, atk: 2, hp: 6 },
      { t: 'event', seat: 1, card: 'reminder' },
      { t: 'stat', uid: 3, atk: 0, hp: 5 },
      { t: 'trigger', uid: 1, why: 'start' },
      { t: 'end', winner: null, damage: 0, health: [40, 40] },
    ]));
    expect(kinds(b)).toEqual(['intro', 'event', 'event', 'ability', 'end']);
    expect(b[1].events).toHaveLength(3);
    expect(b[1].ms).toBe(1000);
    expect(b[3].ms).toBe(650);
  });
  it('each beat carries the rows once it is over', () => {
    const b = battleScript(record([
      { t: 'attack', uid: 1, target: 3, also: [] },
      { t: 'hit', uid: 3, n: 5, blocked: false, hp: 0 },
      { t: 'die', uids: [3] },
      { t: 'end', winner: 0, damage: 1, health: [40, 39] },
    ]));
    expect(b[0].after[1].map((u) => u.uid)).toEqual([3]);
    expect(b[1].after[1][0].hp).toBe(0);
    expect(b[2].after[1]).toEqual([]);
    expect(b[3].after).toEqual(b[2].after);
  });
  it('does not mutate the record', () => {
    const r = record([{ t: 'attack', uid: 1, target: 3, also: [] }, { t: 'hit', uid: 3, n: 5, blocked: false, hp: 0 }, { t: 'die', uids: [3] }, { t: 'end', winner: 0, damage: 1, health: [40, 39] }]);
    const before = JSON.stringify(r);
    battleScript(r);
    expect(JSON.stringify(r)).toBe(before);
  });
});

describe('over real battles', () => {
  const rnd = rng(31337);
  const row = (): Unit[] => Array.from({ length: 1 + Math.floor(rnd() * 7) }, () => U(HIREABLE[Math.floor(rnd() * HIREABLE.length)].id, { gold: rnd() < 0.15 }));
  const evs = [['party'], ['reminder', 'firedrill'], ['deadline'], ['complaint'], []];
  const records: BattleRecord[] = [];
  for (let i = 0; i < 200; i++) {
    const pe = (n: number) => evs[(i + n) % evs.length].map((card) => ({ card, ally: i % 2 === 0 }));
    records.push(fight(row(), row(), { seed: i + 1, round: 1 + (i % 12), events: [pe(0), pe(2)] }));
  }
  it('after of the last beat equals final, over 200 seeded battles', () => {
    for (const r of records) {
      const b = battleScript(r);
      expect(b[b.length - 1].after).toEqual(r.final);
      expect(b[0].after).toEqual(r.start);
      expect(b[b.length - 1].kind).toBe('end');
    }
  });
  it('every log event lands in exactly one beat, in order', () => {
    for (const r of records) expect(battleScript(r).flatMap((x) => x.events)).toEqual(r.log);
  });
  it('durations are the table, one intro first and one end last, beats open as the plan says', () => {
    const open: Record<Beat['kind'], string[]> = { intro: [], event: ['event'], ability: ['trigger'], attack: ['attack'], deaths: ['die'], summon: ['summon'], end: ['end'] };
    for (const r of records) {
      const b = battleScript(r);
      expect(b.filter((x) => x.kind === 'intro')).toHaveLength(1);
      expect(b.filter((x) => x.kind === 'end')).toHaveLength(1);
      for (const x of b) {
        expect(x.ms).toBe(BEAT_MS[x.kind]);
        if (x.kind !== 'intro') expect(open[x.kind]).toContain(x.events[0].t);
        if (x.kind === 'attack') for (const e of x.events.slice(1)) expect(['hit', 'kw', 'stat', 'trigger']).toContain(e.t);
        if (x.kind === 'attack') for (const e of x.events) if (e.t === 'trigger') expect(e.why).toBe('hurt');
      }
    }
    expect(BEAT_MS).toMatchObject({ intro: 900, event: 1000, ability: 650, attack: 700, deaths: 450, end: 1200 });
  });
  it('is deterministic and covers every beat kind except summon in the sample', () => {
    const seen = new Set<string>();
    for (const r of records) { const b = battleScript(r); expect(battleScript(r)).toEqual(b); for (const x of b) seen.add(x.kind); }
    for (const k of ['intro', 'event', 'ability', 'attack', 'deaths', 'end']) expect(seen.has(k), k).toBe(true);
  });
});
