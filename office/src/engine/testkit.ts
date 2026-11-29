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

// ---------- engine helpers ----------
import { applyIntentMut, newGame } from './engine';
import type { GameState, Intent, IntentError, Seat } from '../shared/types';

/** A game in round 1 of the recruit phase. */
export function started(seed = 1): GameState {
  const s = newGame(seed);
  applyIntentMut(s, 0, { t: 'start', on: true });
  applyIntentMut(s, 1, { t: 'start', on: true });
  return s;
}
/** Puts a fresh employee on a board (uid from the game state). */
export function put(s: GameState, seat: Seat, id: string, o: Partial<Unit> = {}): Unit {
  const u = { ...U(id), uid: s.uid++, ...o };
  s.players[seat].board.push(u);
  return u;
}
export function ok(s: GameState, seat: Seat, it: Intent): void {
  const err = applyIntentMut(s, seat, it);
  if (err) throw new Error(`${JSON.stringify(it)} -> ${err}`);
}
export const err = (s: GameState, seat: Seat, it: Intent): IntentError | null => applyIntentMut(s, seat, it);
/** Both seats press ready: the battle runs and the next round (or the end) starts. */
export function bothReady(s: GameState): void {
  ok(s, 0, { t: 'ready', on: true });
  ok(s, 1, { t: 'ready', on: true });
}
export const count = (a: string[], id: string): number => a.filter((x) => x === id).length;

// ---------- bot helpers ----------
import { botStep, type BotLevel } from '../ai/bots';
import { viewFor } from './view';

export interface BotGame { winner: Seat | 'draw'; rounds: number; maxTurn: number; state: GameState }
/** Plays a whole game bot against bot through the real engine and the real views; throws on a refused intent. */
export function playBots(seed: number, levels: [BotLevel, BotLevel]): BotGame {
  const s = newGame(seed);
  applyIntentMut(s, 0, { t: 'start', on: true });
  applyIntentMut(s, 1, { t: 'start', on: true });
  let maxTurn = 0;
  while (s.phase === 'recruit') {
    const round = s.round;
    for (const seat of [0, 1] as Seat[]) {
      for (let n = 0; ; n++) {
        if (s.round !== round || s.phase !== 'recruit') break;
        if (n > 150) throw new Error(`bot ${levels[seat]} took more than 150 intents in round ${round}`);
        const v = viewFor(s, seat);
        if (v.battle) { applyIntentMut(s, seat, { t: 'seen' }); continue; }
        const it = botStep(v, levels[seat]);
        const e = applyIntentMut(s, seat, it);
        if (e) throw new Error(`bot ${levels[seat]} sent ${JSON.stringify(it)} -> ${e}`);
        maxTurn = Math.max(maxTurn, n + 1);
        if (it.t === 'ready') break;
      }
    }
  }
  return { winner: s.winner ?? 'draw', rounds: s.round, maxTurn, state: s };
}
