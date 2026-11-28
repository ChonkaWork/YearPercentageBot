// Process-wide game state that is not React state: the live controller, debug overrides and the session.
// The debug API and the e2e tests read this; production code only writes it from the game layer.
import type { CoopSession, NetTransport, RaceStartInfo } from '../net';
import type { Renderer as RendererT } from '../render';
import type { CarId, InputFrame, RaceState } from '../shared/types';
import type { GameLoop } from './loop';

export interface RaceController {
  readonly mode: 'solo' | 'coop';
  readonly race: RaceState;
  /** True once the race has produced a result and the screen is about to change. */
  readonly ended: boolean;
  tick(): void;
  render(alpha: number, nowMs: number): void;
  /** Pause menu open (solo: freezes the sim; co-op: the car gets neutral input). */
  setMenu(open: boolean): void;
  /** Rotate overlay up: same effect as the menu, but it is not the player's doing. */
  setSuspended(on: boolean): void;
  menuOpen(): boolean;
  finishNow(place?: number): void;
  dispose(): void;
}

export interface PendingCoop {
  info: RaceStartInfo;
  race: RaceState;
}

export interface RaceOptions {
  carId?: CarId;
  laps?: number;
  seed?: number;
}

export interface Runtime {
  session: CoopSession | null;
  transport: NetTransport | null;
  controller: RaceController | null;
  /** The race of the most recent controller; survives the move to the results screen. */
  lastRace: RaceState | null;
  loop: GameLoop | null;
  renderer: RendererT | null;
  autopilot: { on: boolean; skill: number };
  inputOverride: Partial<InputFrame> | null;
  timeScale: number;
  nextRace: RaceOptions | null;
  pendingCoop: PendingCoop | null;
  /** The last race's heap/frame stats survive controller changes. */
  drawCalls: number;
  quality: string;
  /** Debug/e2e: co-op reactions seen by this page (`n` counts all, sent and received). */
  reactions: { sent: number; received: number; n: number; last: { from: 'partner' | 'me'; kind: number; n: number } | null };
}

export const runtime: Runtime = {
  session: null,
  transport: null,
  controller: null,
  lastRace: null,
  loop: null,
  renderer: null,
  autopilot: { on: false, skill: 0.9 },
  inputOverride: null,
  timeScale: 1,
  nextRace: null,
  pendingCoop: null,
  drawCalls: 0,
  quality: '',
  reactions: { sent: 0, received: 0, n: 0, last: null },
};
