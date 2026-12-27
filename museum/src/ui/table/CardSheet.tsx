// A sheet over the table (docs/PLAN.md 4.7). WS-A fills this in.
import type { CardId } from '../../shared/types.ts';
export function CardSheet({ c }: { c: CardId }): null {
  void [c];
  return null;
}
