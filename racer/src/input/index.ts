// WS0 stub. WS6 replaces the contents (keeping these exports and signatures).
import type { InputFrame, Settings } from '../shared/types';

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

export function createInput(_target: Window): InputManager {
  const touch: TouchState = { left: false, right: false, boost: false, brake: false, gas: false, slide: 0 };
  return {
    read(out) {
      out.steer = 0;
      out.throttle = 1;
      out.brake = 0;
      out.boost = false;
    },
    setScheme() {},
    setAutoAccel() {},
    setEnabled() {},
    onAction: () => () => {},
    dispose() {},
    touch,
  };
}
