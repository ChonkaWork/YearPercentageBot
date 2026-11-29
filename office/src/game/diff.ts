// Toasts derived by diffing two consecutive views (docs/PLAN.md 8).
import { emp } from '../content/cards';
import { fmt, UI } from '../content/uk';
import { RULES } from '../shared/constants';
import type { GameView } from '../shared/types';

export function diffToasts(prev: GameView | null, next: GameView | null, oppName: string): string[] {
  if (!prev || !next) return [];
  if (prev.phase !== 'recruit' || next.phase !== 'recruit') return [];
  const out: string[] = [];
  const sameRound = prev.round === next.round;
  if (sameRound) {
    const before = new Set(prev.me.board.map((u) => u.uid));
    const gold = next.me.board.find((u) => u.gold && !before.has(u.uid) && !prev.me.board.some((p) => p.gold && p.uid === u.uid));
    if (gold && next.me.board.filter((u) => u.gold).length > prev.me.board.filter((u) => u.gold).length) out.push(fmt(UI.toastGold, { name: emp(gold.id).name }));
    if (next.me.floor > prev.me.floor) out.push(fmt(UI.toastFloor, { n: next.me.floor }));
    if (!prev.opp.ready && next.opp.ready) out.push(fmt(UI.toastOppReady, { name: oppName }));
  } else if (next.round === RULES.pressureFrom && prev.round < RULES.pressureFrom) {
    out.push(UI.toastPressure);
  }
  return out;
}
