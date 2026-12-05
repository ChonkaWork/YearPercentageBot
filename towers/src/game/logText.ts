// The turn log as text (docs/PLAN.md 9.4). Pure.
import { cellName, fmt, UK } from '../content/uk.ts';
import type { StepDone, TurnRecord } from '../shared/types.ts';

function stepText(s: StepDone): string {
  switch (s.k) {
    case 'place': return fmt(UK.logPlace, { to: cellName(s.to) });
    case 'move': {
      const v = { from: cellName(s.from), to: cellName(s.to) };
      if (s.jump) return fmt(UK.logJump, v);
      return fmt(s.toLevel > s.fromLevel ? UK.logMoveUp : s.toLevel < s.fromLevel ? UK.logMoveDown : UK.logMove, v);
    }
    case 'build': {
      const at = cellName(s.at);
      if (s.level >= 4) return fmt(UK.logPumpkin, { at });
      return fmt(s.self ? UK.logFloorSelf : UK.logFloor, { level: UK.logLevels[s.level - 1], at });
    }
    case 'butt': return fmt(UK.logButt, { from: cellName(s.from), to: cellName(s.to) });
    case 'raze': return fmt(UK.logRaze, { at: cellName(s.at) });
    case 'web': return fmt(UK.logWeb, { at: cellName(s.at) });
  }
}

/** `12. Андрій: Б2 → В3 ↑, другий поверх на Г4`. */
export function logText(r: TurnRecord, names: readonly (string | null)[]): string {
  const what = r.steps.map(stepText).join(UK.logSep) + (r.win ? ' ' + UK.logWin : '');
  return fmt(UK.logLine, { n: r.n, name: names[r.seat] ?? '', what });
}
