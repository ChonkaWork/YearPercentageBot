import type { InputFrame, Settings } from '../shared/types';
import { createInputManager } from './inputManager';

export { TouchControls } from './TouchControls';

/** Shared mutable state the TouchControls component writes into. */
export interface TouchState {
  left: boolean;
  right: boolean;
  boost: boolean;
  brake: boolean;
  gas: boolean;
  /** slide scheme: steer in -1..1 from the pad, 0 when idle */
  slide: number;
}

export interface InputManager {
  read(out: InputFrame): void;
  setScheme(s: Settings['controlScheme']): void;
  setAutoAccel(on: boolean): void;
  setEnabled(on: boolean): void;
  onAction(cb: (a: 'pause' | 'fullscreen' | 'retry') => void): () => void;
  dispose(): void;
  touch: TouchState;
}

export function createInput(target: Window): InputManager {
  return createInputManager(target);
}

export { createInputManager } from './inputManager';
export type { InputOptions } from './inputManager';
