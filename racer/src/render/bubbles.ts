// Speech bubbles for the co-op reactions. The 5 sprites are pre-rendered once per scene (`build`); `draw` only
// blits them, so a frame allocates nothing. Per-slot state lives in typed arrays sized once.
import { CAM_BACK } from './projection';
import { FIELD_SIZE } from '../shared/constants';
import { clamp } from '../shared/math';
import { REACTION_COUNT, REACTION_EMOJI, REACTION_SHOW_MS } from '../shared/reactions';
import type { RaceState } from '../shared/types';
import type { MakeCanvas } from './sprites/atlas';

export const BUBBLE_LIFE_MS = REACTION_SHOW_MS;
const POP_MS = 200;
const FADE_MS = 450;
const RISE_PX = 22;
export const SPRITE_W = 96;
export const SPRITE_H = 112;
/** A car further ahead than this (metres) is too small to carry a bubble: use the HUD banner instead. */
export const BUBBLE_FAR_M = 160;
const NEAR_M = 1.5;
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

export interface BubbleLook {
  scale: number;
  rise: number; // 0..1 fraction of the full float
  alpha: number;
}

/** Pure animation curve. `reduced`: no pop and no float, only the fade. */
export function bubbleLook(elapsedMs: number, reduced: boolean, out: BubbleLook = { scale: 1, rise: 0, alpha: 1 }): BubbleLook {
  const t = elapsedMs < 0 ? 0 : elapsedMs;
  if (reduced) {
    out.scale = 1;
    out.rise = 0;
  } else {
    const p = clamp(t / POP_MS, 0, 1);
    const c1 = 1.70158;
    const back = 1 + (c1 + 1) * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
    out.scale = 0.25 + 0.75 * back;
    const r = clamp(t / BUBBLE_LIFE_MS, 0, 1);
    out.rise = 1 - (1 - r) * (1 - r);
  }
  const left = BUBBLE_LIFE_MS - t;
  out.alpha = left >= FADE_MS ? 1 : left <= 0 ? 0 : left / FADE_MS;
  return out;
}

/** Is `slot`'s car drawn in the 3D view (in front of the camera and not too far)? The local car always is. */
export function carOnScreen(race: RaceState, slot: number): boolean {
  const me = race.cars[race.cfg.localSlot];
  const car = race.cars[slot];
  if (!me || !car) return false;
  if (slot === race.cfg.localSlot) return true;
  const len = race.track.length;
  let d = (car.s - (me.s - CAM_BACK)) % len;
  if (d > len / 2) d -= len;
  else if (d < -len / 2) d += len;
  return d >= NEAR_M && d < BUBBLE_FAR_M;
}

function paintBubble(c: CanvasRenderingContext2D, emoji: string): void {
  const x = 4;
  const y = 4;
  const w = SPRITE_W - 8;
  const h = 86;
  const r = 24;
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.lineTo(SPRITE_W / 2 + 12, y + h);
  c.lineTo(SPRITE_W / 2, SPRITE_H - 4);
  c.lineTo(SPRITE_W / 2 - 12, y + h);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  c.fillStyle = 'rgba(255,255,255,0.96)';
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = 'rgba(11,10,20,0.85)';
  c.stroke();
  c.font = `50px ${EMOJI_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#000';
  c.fillText(emoji, SPRITE_W / 2, y + h / 2 + 3);
}

export interface BubbleLayer {
  /** Set by the renderer each frame. */
  reduced: boolean;
  /** How many times the sprites were built (1 per scene). */
  readonly builds: number;
  readonly sprites: readonly HTMLCanvasElement[];
  build(make: MakeCanvas): void;
  /** Start (or restart) a bubble for `slot`; it begins at the next draw. Unknown slot or kind: ignored. */
  show(slot: number, kind: number): void;
  active(slot: number): boolean;
  /**
   * Blit the slot's bubble above a car whose top is at `topY`; `lift` is the name-tag height already stacked there.
   * `z` is the car's depth. Returns 1 when drawn.
   */
  draw(ctx: CanvasRenderingContext2D, slot: number, sx: number, topY: number, lift: number, W: number, z: number, nowMs: number): number;
}

export function createBubbleLayer(): BubbleLayer {
  const kind = new Int8Array(FIELD_SIZE).fill(-1);
  const start = new Float64Array(FIELD_SIZE);
  const pending = new Uint8Array(FIELD_SIZE);
  const look: BubbleLook = { scale: 1, rise: 0, alpha: 1 };
  const sprites: HTMLCanvasElement[] = [];
  let builds = 0;
  const layer: BubbleLayer = {
    reduced: false,
    get builds() {
      return builds;
    },
    sprites,
    build(make) {
      sprites.length = 0;
      for (let k = 0; k < REACTION_COUNT; k++) {
        const cv = make(SPRITE_W, SPRITE_H);
        const c = cv.getContext('2d') as CanvasRenderingContext2D | null;
        if (c) paintBubble(c, REACTION_EMOJI[k]);
        sprites.push(cv);
      }
      builds++;
    },
    show(slot, k) {
      if (!Number.isInteger(slot) || slot < 0 || slot >= FIELD_SIZE) return;
      if (!Number.isInteger(k) || k < 0 || k >= REACTION_COUNT) return;
      kind[slot] = k;
      pending[slot] = 1;
    },
    active: (slot) => slot >= 0 && slot < FIELD_SIZE && kind[slot] >= 0,
    draw(ctx, slot, sx, topY, lift, W, z, nowMs) {
      const k = kind[slot];
      if (k < 0 || k >= sprites.length) return 0;
      if (pending[slot]) {
        pending[slot] = 0;
        start[slot] = nowMs;
      }
      const el = nowMs - start[slot];
      if (el >= BUBBLE_LIFE_MS) {
        kind[slot] = -1;
        return 0;
      }
      bubbleLook(el, layer.reduced, look);
      const ts = clamp(W / 1100, 0.8, 1.7) * clamp(110 / z, 0.55, 1);
      const s = ts * 0.78 * look.scale;
      const dw = SPRITE_W * s;
      const dh = SPRITE_H * s;
      const bottom = topY - (lift > 0 ? (lift + 4) * ts : 0) - 2 * ts - look.rise * RISE_PX * ts;
      ctx.globalAlpha = look.alpha;
      ctx.drawImage(sprites[k], sx - dw * 0.5, bottom - dh, dw, dh);
      ctx.globalAlpha = 1;
      return 1;
    },
  };
  return layer;
}
