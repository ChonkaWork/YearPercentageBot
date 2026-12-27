// A sheet over the table (docs/PLAN.md 4.7). WS-A fills this in.
import type { Seat } from '../../shared/types.ts';
export function PersonSheet({ seat }: { seat: Seat }): null {
  void [seat];
  return null;
}
