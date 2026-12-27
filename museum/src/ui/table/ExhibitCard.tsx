// One exhibit on the table (docs/PLAN.md 4.5, 9.4). WS-A fills this in.
import type { Shown } from '../../engine/replay.ts';
import type { Spot } from '../../shared/types.ts';
export function ExhibitCard({ table, at }: { table: Shown; at: Spot }): null {
  void [table, at];
  return null;
}
