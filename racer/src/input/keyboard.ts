// Pure keyboard state. Key codes are KeyboardEvent.code values.
export interface KeyState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  boost: boolean;
}

export function createKeyState(): KeyState {
  return { left: false, right: false, up: false, down: false, boost: false };
}

export type KeyAction = 'pause' | 'fullscreen' | 'retry';

const HELD: Record<string, keyof KeyState> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'boost',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
};

const ACTIONS: Record<string, KeyAction> = {
  Escape: 'pause',
  KeyP: 'pause',
  KeyF: 'fullscreen',
  KeyR: 'retry',
};

/** Codes that should never scroll or otherwise act on the page while playing. */
export function isGameKey(code: string): boolean {
  return code in HELD || code in ACTIONS;
}

/** Returns true when the key is a held (steering/throttle/boost) key. */
export function applyKey(state: KeyState, code: string, down: boolean): boolean {
  const k = HELD[code];
  if (!k) return false;
  state[k] = down;
  return true;
}

export function actionForKey(code: string): KeyAction | null {
  return ACTIONS[code] ?? null;
}

/** Opposite keys cancel: -1, 0 or +1. */
export function keySteerTarget(state: KeyState): number {
  return (state.right ? 1 : 0) - (state.left ? 1 : 0);
}

export function clearKeys(state: KeyState): void {
  state.left = state.right = state.up = state.down = state.boost = false;
}
