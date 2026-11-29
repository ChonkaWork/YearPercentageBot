import { fmt, UK } from '../content/uk';

/** One candle mark is a quarter of an hour (case.json: minutesPerMark; the view does not carry it). */
export const MINUTES_PER_MARK = 15;

export function marksToMin(marks: number): number { return marks * MINUTES_PER_MARK; }

export function costText(cost: number): string {
  return cost <= 0 ? UK.costFree : fmt(UK.costLine, { min: marksToMin(cost) });
}

/** "До світанку 5 год 45 хв" or "До світанку 45 хв". */
export function leftText(budget: number, spent: number): string {
  const min = Math.max(0, budget - spent) * MINUTES_PER_MARK;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? fmt(UK.clockLeft, { h, m }) : fmt(UK.clockLeftMin, { m });
}

export function isDawn(budget: number, spent: number): boolean { return spent > budget; }
