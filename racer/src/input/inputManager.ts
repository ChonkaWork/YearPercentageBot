import type { InputFrame, Settings } from '../shared/types';
import { createPadFrame, readPad, type PadFrame, type PadLike } from './gamepad';
import { actionForKey, applyKey, clearKeys, createKeyState, isGameKey, keySteerTarget } from './keyboard';
import type { InputManager, TouchState } from './index';

export const KEY_EASE_IN = 6;
export const KEY_EASE_OUT = 10;
export const TOUCH_EASE_IN = 7;
export const TOUCH_EASE_OUT = 12;

/** Move `cur` toward `target`: `rate` per second while heading away from centre, `back` when the target is 0. */
export function ease(cur: number, target: number, dt: number, rate: number, back: number): number {
  const step = (target === 0 ? back : rate) * dt;
  if (cur < target) return Math.min(target, cur + step);
  if (cur > target) return Math.max(target, cur - step);
  return cur;
}

export interface InputOptions {
  now?: () => number;
  getGamepads?: () => ArrayLike<PadLike | null> | null;
  /** Override touch-device detection (tests). */
  hasTouch?: boolean;
}

type Action = 'pause' | 'fullscreen' | 'retry';

function typing(t: EventTarget | null): boolean {
  const el = t as { tagName?: string; isContentEditable?: boolean } | null;
  const n = el?.tagName;
  return n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || !!el?.isContentEditable;
}

export function createInputManager(target: Window, opts: InputOptions = {}): InputManager {
  const now = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const touch: TouchState = { left: false, right: false, boost: false, brake: false, gas: false, slide: 0 };
  const keys = createKeyState();
  const pad: PadFrame = createPadFrame();
  const listeners = new Set<(a: Action) => void>();
  let scheme: Settings['controlScheme'] = 'buttons';
  let autoAccel = false;
  let enabled = true;
  let keyboardUsed = false;
  let last = -1;
  let keySteer = 0;
  let touchSteer = 0;
  let padStart = false;

  const hasTouch = (): boolean => opts.hasTouch ?? (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0);
  const emit = (a: Action): void => {
    for (const cb of [...listeners]) cb(a);
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (enabled && isGameKey(e.code)) e.preventDefault();
    if (applyKey(keys, e.code, true)) keyboardUsed = true;
    if (e.repeat) return;
    const a = actionForKey(e.code);
    if (a) emit(a);
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    if (applyKey(keys, e.code, false) && enabled && isGameKey(e.code)) e.preventDefault();
  };
  const reset = (): void => {
    clearKeys(keys);
    keySteer = 0;
    touchSteer = 0;
  };
  const onBlur = (): void => reset();
  const onVis = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') reset();
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis);

  function pollPad(): PadLike | null {
    const list = opts.getGamepads ? opts.getGamepads() : typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    if (!list) return null;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p && p.connected !== false && p.mapping === 'standard') return p;
    }
    return null;
  }

  return {
    touch,
    setScheme(s) {
      scheme = s;
    },
    setAutoAccel(on) {
      autoAccel = on;
    },
    setEnabled(on) {
      enabled = on;
      if (!on) {
        reset();
        last = -1;
      }
    },
    onAction(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    read(out: InputFrame) {
      const t = now();
      const dt = last < 0 ? 0 : Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      const got = readPad(pollPad(), pad);
      if (got && pad.start && !padStart) emit('pause');
      padStart = got && pad.start;
      if (!enabled) {
        out.steer = 0;
        out.throttle = 0;
        out.brake = 0;
        out.boost = false;
        return;
      }
      keySteer = ease(keySteer, keySteerTarget(keys), dt, KEY_EASE_IN, KEY_EASE_OUT);
      let touchAnalog = 0;
      if (scheme === 'slide') {
        touchSteer = 0;
        touchAnalog = touch.slide;
      } else {
        const tt = (touch.right ? 1 : 0) - (touch.left ? 1 : 0);
        touchSteer = ease(touchSteer, tt, dt, TOUCH_EASE_IN, TOUCH_EASE_OUT);
      }
      // Largest magnitude wins so a stray source never cancels the one being used.
      let steer = keySteer;
      if (Math.abs(touchSteer) > Math.abs(steer)) steer = touchSteer;
      if (Math.abs(touchAnalog) > Math.abs(steer)) steer = touchAnalog;
      if (Math.abs(pad.steer) > Math.abs(steer)) steer = pad.steer;
      out.steer = steer < -1 ? -1 : steer > 1 ? 1 : steer;

      const brake = Math.max(keys.down || touch.brake ? 1 : 0, pad.brake);
      const auto = autoAccel && (!hasTouch() || !keyboardUsed);
      const manual = Math.max(keys.up || touch.gas ? 1 : 0, pad.throttle);
      out.brake = brake;
      out.throttle = auto ? (brake > 0 ? 0 : 1) : manual;
      out.boost = keys.boost || touch.boost || pad.boost;
    },
    dispose() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', onBlur);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis);
      listeners.clear();
    },
  };
}
