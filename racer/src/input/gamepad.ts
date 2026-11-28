// Standard-mapping gamepads only (1.10). Pure: takes anything shaped like a Gamepad.
export interface PadLike {
  mapping?: string;
  connected?: boolean;
  axes: ArrayLike<number>;
  buttons: ArrayLike<{ pressed: boolean; value: number }>;
}

export interface PadFrame {
  steer: number;
  throttle: number;
  brake: number;
  boost: boolean;
  start: boolean;
}

export const PAD_DEAD_ZONE = 0.15;

/** Dead zone with rescale so the output still reaches +-1. */
export function deadZone(v: number, dz = PAD_DEAD_ZONE): number {
  const a = Math.abs(v);
  if (!(a > dz)) return 0;
  const r = (Math.min(a, 1) - dz) / (1 - dz);
  return v < 0 ? -r : r;
}

function btn(pad: PadLike, i: number): number {
  const b = pad.buttons[i];
  if (!b) return 0;
  return b.value > 0 ? b.value : b.pressed ? 1 : 0;
}

export function createPadFrame(): PadFrame {
  return { steer: 0, throttle: 0, brake: 0, boost: false, start: false };
}

/** Writes into `out`; returns false (and zeroes it) if the pad is unusable. */
export function readPad(pad: PadLike | null | undefined, out: PadFrame): boolean {
  out.steer = 0;
  out.throttle = 0;
  out.brake = 0;
  out.boost = false;
  out.start = false;
  if (!pad || pad.connected === false || pad.mapping !== 'standard') return false;
  out.steer = deadZone(pad.axes[0] ?? 0);
  out.throttle = Math.max(btn(pad, 0), btn(pad, 7));
  out.brake = Math.max(btn(pad, 1), btn(pad, 6));
  out.boost = btn(pad, 2) > 0.3 || btn(pad, 5) > 0.3;
  out.start = btn(pad, 9) > 0.5;
  return true;
}
