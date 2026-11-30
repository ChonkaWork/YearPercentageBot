// The contract between the game UI and the board renderers (docs/PLAN.md 5.9).
// Two components implement BoardProps: scene/Board3D.tsx (three.js) and ui/components/Board2D.tsx (plain DOM, the fallback).
// The board is dumb: it draws the model, plays the cue, reports taps. All rules stay in the engine and the composer.
import type { Cell, Seat, StepDone, WitchIx } from '../shared/types.ts';

/** What a highlighted cell offers. One mark per cell at most. */
export type MarkKind =
  | 'place'      // setup: a free cell
  | 'witch'      // one of my witches that can act (the mark sits on her cell)
  | 'move'       // the selected witch may step here
  | 'build'      // she may build here
  | 'charm'      // a step only my charm allows (shown while the charm switch is on)
  | 'last';      // where the opponent's last turn moved and built (no tap)
export interface Mark { cell: Cell; kind: MarkKind }

/** A build, a raze or a web that the player has chosen but not confirmed yet. Drawn translucent. */
export interface Ghost { cell: Cell; kind: 'build' | 'raze' | 'web' | 'witch'; level: number; seat: Seat }

export interface BoardModel {
  board: number[];                              // 25 levels as confirmed by the hub: 0..3, 4 = pumpkin
  witches: [[Cell, Cell], [Cell, Cell]];        // where to draw them: the confirmed position plus my unconfirmed steps; -1 = not placed
  web: [Cell, Cell];
  viewer: Seat;                                 // whose side is near in the default view
  selected: { seat: Seat; w: WitchIx } | null;
  marks: Mark[];
  ghosts: Ghost[];
  winner: { seat: Seat; w: WitchIx } | null;    // done by a climb: this witch has flown away
}

/** "Animate these steps, then show the model." A new `id` starts the animation; the same id never replays. */
export interface Cue { id: number; seat: Seat; steps: StepDone[] }

export type CameraMode = 'orbit' | 'top';

export interface BoardProps {
  model: BoardModel;
  cue: Cue | null;
  camera: CameraMode;
  reducedMotion: boolean;
  /** A tap resolved to a cell (see PLAN 5.6). `exact` is false when the cell was guessed from a near miss. */
  onTap(cell: Cell, exact: boolean): void;
  /** Called once when the board can draw and again with null when it is gone. */
  onHandle?(handle: BoardHandle | null): void;
  /** Called while a cue plays (true) and when it has finished (false): the UI ignores taps meanwhile. */
  onBusy?(busy: boolean): void;
}

export interface CameraState { azimuth: number; polar: number; distance: number; mode: CameraMode }
export interface SceneStats { kind: '3d' | 'flat'; frames: number; drawCalls: number; triangles: number; lastFrameMs: number; idle: boolean; shadows: boolean; pixelRatio: number }

/** What the debug API and the game screen may ask of a mounted board. */
export interface BoardHandle {
  kind: '3d' | 'flat';
  resetView(): void;
  /** Client coordinates of the middle of the top of a cell (for tests that tap), or null when it is off screen. */
  cellPoint(cell: Cell): { x: number; y: number } | null;
  /** The cell a tap at these client coordinates would pick, as onTap would report it. */
  pick(x: number, y: number): { cell: Cell; exact: boolean } | null;
  camera(): CameraState;
  setCamera(c: Partial<CameraState>): void;
  stats(): SceneStats;
}
