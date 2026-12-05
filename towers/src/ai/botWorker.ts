// The bot in a module worker (docs/PLAN.md 8): { id, state, seat, level } in, { id, intent } out. Pure; no DOM.
import type { BotLevel, GameState, Intent, Seat } from '../shared/types.ts';
import { chooseIntent } from './bot.ts';

interface Request { id: number; state: GameState; seat: Seat; level: BotLevel }
interface WorkerScope { onmessage: ((e: { data: Request }) => void) | null; postMessage(m: { id: number; intent: Intent }): void }

const scope = self as unknown as WorkerScope;
scope.onmessage = (e) => {
  const { id, state, seat, level } = e.data;
  scope.postMessage({ id, intent: chooseIntent(state, seat, level) });
};
