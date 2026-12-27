// A sheet over the table (docs/PLAN.md 4.7). WS-A fills this in.
import type { Hall } from '../../shared/types.ts';
export function HallSheet({ hall }: { hall: Hall }): null {
  void [hall];
  return null;
}
