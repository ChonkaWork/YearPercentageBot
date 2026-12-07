// The seam between the debug API and the screens (`window.__seance`, docs/PLAN.md 7.3). It holds no game code, so the screens
// can import it without pulling the engine and the bots (debugApi.ts) into the entry chunk.
import type { Snapshot } from '../shared/session';
import type { BotLevel, Deck, GameView, Intent, MannerId, MotifId, PaletteId, Seat } from '../shared/types';

export type ComposeChoice = Partial<{ motif: MotifId; palette: PaletteId; manner: MannerId }>;
export type ZoomTarget = { memory: number } | { dream: number } | null;

export interface SeanceDebug {
  state(): Snapshot;
  view(): GameView | null;
  /** Resolves on the next snapshot of this client (state or rejection), 3 s timeout. */
  send(intent: Intent): Promise<void>;
  /** If it is my turn: the ghost sends chooseDream(view, 'kind'), the medium picks choosePick(view, READERS.sharp); returns it. */
  auto(): Promise<Intent | null>;
  /** Repeats auto() while it is my turn or the game is local, until 'done'; returns the number of intents. Hot seat: switches the seat itself. It does not vote `again`. */
  autoPlay(): Promise<number>;
  /** view.rounds[view.round].target: a number for the ghost, null for the medium. */
  target(): number | null;
  ui: { compose(c: ComposeChoice): void; select(card: number | null): void; zoom(what: ZoomTarget): void; state(): unknown };
  local: { start(mode: 'solo' | 'hotseat', level?: BotLevel, seed?: number, deck?: Deck): Promise<void>; seat(seat: Seat): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}

/**
 * Hooks the other workstreams fill in; step 0 leaves harmless stubs.
 * WS-A (src/ui/game) sets `ui` and `revealSkip` from its module (a side effect of importing GameScreen is enough);
 * WS-B hooks the finale into `revealSkip` as well (call the previous one, then yours).
 */
export const debugHooks: { ui: SeanceDebug['ui']; revealSkip: () => void } = {
  ui: { compose: () => {}, select: () => {}, zoom: () => {}, state: () => null },
  revealSkip: () => {},
};

