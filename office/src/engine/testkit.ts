// Helpers shared by the unit tests (not part of the app bundle: nothing imports this from src/main).
import { emp } from '../content/cards';
import type { BattleRecord, BUnitSnap, Floor, Keyword, PendingEvent, Unit } from '../shared/types';
import { runBattle } from './battle';

let nextUid = 100;
export function U(id: string, o: Partial<Unit> & { gold?: boolean } = {}): Unit {
  const d = emp(id);
  const m = o.gold ? 2 : 1;
  return { uid: nextUid++, id, gold: !!o.gold, atk: d.atk * m, hp: d.hp * m, kw: [...d.kw], temp: [], ...o };
}
export interface FightOpts { seed?: number; floors?: [Floor, Floor]; health?: [number, number]; events?: [PendingEvent[], PendingEvent[]]; round?: number }
export function fight(a: Unit[], b: Unit[], o: FightOpts = {}): BattleRecord {
  return runBattle({
    round: o.round ?? 3, seed: o.seed ?? 1, boards: [a, b], floors: o.floors ?? [1, 1], health: o.health ?? [40, 40],
    events: o.events ?? [[], []], uidFrom: 5000,
  }).record;
}
export const snapIds = (row: BUnitSnap[]): string[] => row.map((u) => u.id);
export const hasKw = (u: BUnitSnap | undefined, k: Keyword): boolean => !!u && u.kw.includes(k);
/** A plain vanilla body: atk/hp as given, no keywords, no ability (borrowing Meredith's id then overriding the numbers). */
export const body = (atk: number, hp: number, kw: Keyword[] = []): Unit => U('meredith', { atk, hp, kw });
export const logOf = (r: BattleRecord, t: string) => r.log.filter((e) => e.t === t);
