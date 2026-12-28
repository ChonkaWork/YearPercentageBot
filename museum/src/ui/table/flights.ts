// What flies over the table while an entry of the log happens (docs/PLAN.md 6, 9.8). The flights are pictures only: the numbers
// change when the playback puts the entry onto the shown table. Boxes are read from the page before the table changes.
import { create } from 'zustand';
import type { IconName } from '../../art/index.ts';
import { actorOf, onStage } from '../../game/playback.ts';
import type { Box } from '../../game/tips.ts';
import type { Shown, Step } from '../../engine/replay.ts';
import { other, type CardId, type Keeper, type LogEntry, type Seat } from '../../shared/types.ts';
import { boxAt } from './places.ts';

export type Cargo =
  | { k: 'chip'; icon: IconName; text: string; bad?: boolean }
  | { k: 'icon'; icon: IconName; size: number }
  | { k: 'card'; c: CardId; w: number; h: number; from?: Keeper };
export interface Flight { id: number; cargo: Cargo; at: Box; frames: Keyframe[]; delay: number; ms: number }

export const useFlights = create<{ list: Flight[] }>(() => ({ list: [] }));
export const landed = (id: number): void => useFlights.setState((s) => ({ list: s.list.filter((f) => f.id !== id) }));
export const clearFlights = (): void => { if (useFlights.getState().list.length > 0) useFlights.setState({ list: [] }); };

let ids = 0;
const mid = (b: Box): { x: number; y: number } => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
/** A box of that size around the middle of another one. */
const around = (b: Box, w: number, h: number): Box => { const m = mid(b); return { x: m.x - w / 2, y: m.y - h / 2, w, h }; };
const move = (at: Box, to: Box, scale: number, turn = 0): string => { const a = mid(at); const b = mid(to); return `translate(${Math.round(b.x - a.x)}px, ${Math.round(b.y - a.y)}px) rotate(${turn}deg) scale(${scale})`; };
const signed = (n: number): string => `${n < 0 ? '−' : '+'}${Math.abs(n)}`;

const CHIP = { w: 52, h: 26 };

/** Where played cards are held up for a moment: over the storeroom, in the middle. */
function middle(w: number, h: number): Box {
  const s = boxAt('store') ?? { x: 0, y: 300, w: 360, h: 80 };
  return around({ ...s, y: s.y + 20 }, w, h);
}

/** The partner's cards are held up above the bubble that says what they do (it is at most two lines high). */
function above(w: number, h: number): Box {
  const at = middle(w, h); const p = boxAt('person-0');
  return p ? { ...at, y: p.y - 58 - h } : at;
}

/** Where the consequences of a step come from. */
function sourceOf(step: Step, e: LogEntry): Box | null {
  const h = step.head;
  if ('by' in e && e.by.k === 'doze') return boxAt(`face-${e.by.seat}`);
  if ('by' in e && e.by.k === 'knack') return boxAt('stage-art') ?? boxAt(`face-${h.seat}`);
  if (h.k === 'act') return boxAt(`figure-${h.at}`);
  if (h.k === 'walk') return boxAt('figure-roam');
  if (h.k === 'play' || h.k === 'toss') return middle(60, 60);
  return onStage(step) ? boxAt('stage-art') : null;
}

export interface FlightContext { step: Step; shown: Shown; you: Seat; ms: number; factor: number }

/** `ms` = how long the entry flies before it counts. */
export function flightsOf(e: LogEntry, x: FlightContext): Flight[] {
  const out: Flight[] = [];
  const add = (cargo: Cargo, at: Box | null, frames: Keyframe[], ms: number, delay = 0): void => { if (at) out.push({ id: ++ids, cargo, at, frames, delay, ms }); };
  const actor = actorOf(x.step);
  const f = x.factor;

  switch (e.k) {
    case 'mess': {
      const from = sourceOf(x.step, e);
      if (e.n > 0) for (let i = 0; i < e.n; i++) {
        const cell = boxAt(`cell-${e.hall}-${e.now - e.n + i}`);
        if (!cell) continue;
        const at = around(cell, 34, 34);
        const start = from ?? { ...at, y: at.y + 120 };
        const high = { ...at, x: (mid(start).x + mid(cell).x) / 2 - 17, y: Math.min(start.y, at.y) - 6 };
        add({ k: 'icon', icon: 'mess', size: 34 }, at, [
          { transform: move(at, start, 0.5), opacity: 0 }, { transform: move(at, start, 1.25), opacity: 1, offset: 0.2 },
          { transform: move(at, high, 1.1, 14), opacity: 1, offset: 0.62 }, { transform: 'scale(.42)', opacity: 1 },
        ], x.ms + 40, i * 90);
      } else {
        const cell = boxAt(`cell-${e.hall}-${e.now}`);
        if (cell) for (let i = 0; i < Math.min(3, -e.n); i++) {
          const at = around({ ...cell, x: cell.x + i * 8 }, 26, 26);
          add({ k: 'icon', icon: 'mess', size: 26 }, at, [
            { transform: 'scale(.5)', opacity: 1 }, { transform: `translate(${i * 14 - 6}px, -16px) rotate(${20 + i * 30}deg) scale(1.1)`, opacity: 1, offset: 0.4 },
            { transform: `translate(${40 + i * 22}px, -34px) rotate(${70 + i * 40}deg) scale(.7)`, opacity: 0 },
          ], 620 * f, i * 110 * f);
        }
        const head = boxAt(`mess-${e.hall}`);
        if (head) { const at = around(head, CHIP.w, CHIP.h); add({ k: 'chip', icon: 'mess', text: signed(e.n) }, at, rise, 900 * Math.max(0.7, f)); }
      }
      break;
    }
    case 'pool': {
      const from = sourceOf(x.step, e);
      for (const [n, icon] of [[e.str, 'str'], [e.coins, 'coin']] as const) {
        const pool = boxAt(`pool-${icon}`);
        if (!n || !pool) continue;
        const at = around(pool, CHIP.w, CHIP.h);
        if (n > 0) add({ k: 'chip', icon, text: signed(n) }, at, [
          { transform: from ? move(at, from, 0.6) : 'translateY(-60px) scale(.6)', opacity: 0 }, { transform: from ? move(at, from, 1.1) : 'translateY(-50px) scale(1.1)', opacity: 1, offset: 0.25 }, { transform: 'scale(.8)', opacity: 1 },
        ], x.ms + 60);
        else add({ k: 'chip', icon, text: signed(n), bad: true }, at, [
          { transform: 'translateY(-8px) scale(.7)', opacity: 0 }, { transform: 'translateY(-26px) scale(1.25)', opacity: 1, offset: 0.35 }, { transform: 'translateY(-26px) scale(1.25) rotate(-4deg)', opacity: 1, offset: 0.75 },
          { transform: 'translateY(26px) rotate(24deg) scale(.8)', opacity: 0 },
        ], 1000);
      }
      break;
    }
    case 'play': {
      const own = boxAt(`card-${e.card.u}`);
      const me = e.seat === x.you;
      const from = own ?? boxAt(`person-${e.seat}`);
      if (!from) break;
      const at = me ? middle(83, 112) : above(83, 112);
      const aide = me ? null : boxAt(`person-${e.seat}`);
      add({ k: 'card', c: e.card.c, w: 83, h: 112 }, at, me
        ? [{ transform: move(at, from, 0.8), opacity: 1 }, { transform: 'scale(1)', opacity: 1, offset: 0.55 }, { transform: 'translateY(-14px) scale(.7)', opacity: 0 }]
        : [{ transform: move(at, aide ?? from, 0.3), opacity: 0.4 }, { transform: 'none', opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1, offset: 0.8 }, { transform: 'translateY(-14px) scale(.8)', opacity: 0 }],
      me ? 380 : 900);
      break;
    }
    case 'toss': {
      const from = boxAt(`card-${e.card.u}`) ?? boxAt(`person-${actor}`);
      if (!from) break;
      const at = actor === x.you ? middle(83, 112) : above(83, 112);
      add({ k: 'card', c: e.card.c, w: 83, h: 112, from: x.shown.players[actor].who }, at, [
        { transform: move(at, from, 0.4, -20), opacity: 0.6 }, { transform: 'translateY(-10px) rotate(6deg) scale(1.15)', opacity: 1, offset: 0.3 }, { transform: 'rotate(0deg) scale(1.1)', opacity: 1, offset: 0.8 },
        { transform: 'translateY(-14px) scale(.8)', opacity: 0 },
      ], 1200);
      break;
    }
    case 'drop': {
      const from = boxAt(`card-${e.card.u}`) ?? boxAt(`person-${e.who}`);
      const to = boxAt(`disc-${e.who}`);
      if (from && to) add({ k: 'card', c: e.card.c, w: 65, h: 92 }, around(from, 65, 92), [
        { transform: 'none', opacity: 1, filter: 'grayscale(0)' }, { transform: 'translateY(-22px) rotate(-5deg)', opacity: 1, filter: 'grayscale(1)', offset: 0.5 }, { transform: move(around(from, 65, 92), to, 0.2, 12), opacity: 0.3, filter: 'grayscale(1)' },
      ], 900);
      break;
    }
    case 'buy': {
      const from = boxAt(`store-${e.slot}`); const to = boxAt(`disc-${e.seat}`);
      if (from && to) add({ k: 'card', c: e.card.c, w: from.w, h: from.h }, from, [
        { transform: 'none', opacity: 1 }, { transform: 'translateY(-12px) scale(1.08)', opacity: 1, offset: 0.35 }, { transform: move(from, to, 0.2), opacity: 0.4 },
      ], 560);
      break;
    }
    case 'calm': {
      const bar = boxAt(`bar-${e.at}`); const pool = boxAt('pool-str');
      if (!bar || !pool) break;
      const [from, to] = e.n > 0 ? [pool, bar] : [bar, pool];
      const at = around(to, CHIP.w, CHIP.h);
      add({ k: 'chip', icon: 'str', text: signed(Math.abs(e.n)) }, at, [{ transform: move(at, from, 0.8), opacity: 0.6 }, { transform: move(at, { ...at, x: (mid(from).x + mid(to).x) / 2 - at.w / 2, y: (from.y + to.y) / 2 - 20 }, 1.2), opacity: 1, offset: 0.5 }, { transform: 'scale(.8)', opacity: 1 }], Math.max(220, x.ms + 40));
      break;
    }
    case 'rest': {
      const bar = boxAt(`bar-${e.at}`);
      if (bar) add({ k: 'chip', icon: 'str', text: signed(-e.n), bad: true }, around(bar, CHIP.w, CHIP.h), fall, 900);
      break;
    }
    case 'gift': {
      const to = boxAt(`face-${e.to}`);
      const from = boxAt(`person-${other(e.to)}`);
      if (to && from) { const at = around(to, CHIP.w, CHIP.h); add({ k: 'chip', icon: e.what === 'draw' ? 'card' : e.what, text: signed(e.n) }, at, [{ transform: move(at, middle(60, 60), 1.1), opacity: 0 }, { transform: move(at, middle(60, 60), 1.2), opacity: 1, offset: 0.3 }, { transform: 'scale(.8)', opacity: 1 }], x.ms + 80); }
      break;
    }
    case 'pep': {
      const face = boxAt(`face-${e.who}`);
      if (face && !onStage(x.step)) { const at = around(face, CHIP.w, CHIP.h); add({ k: 'chip', icon: 'bulb', text: signed(e.n), bad: e.n < 0 }, at, rise, 900); }
      break;
    }
    default: break;
  }
  return out;
}

const rise: Keyframe[] = [{ transform: 'translateY(4px) scale(.6)', opacity: 0 }, { transform: 'translateY(-4px) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translateY(-10px) scale(1)', opacity: 1, offset: 0.75 }, { transform: 'translateY(-20px) scale(.9)', opacity: 0 }];
const fall: Keyframe[] = [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translateY(-4px) scale(1.1)', opacity: 1, offset: 0.6 }, { transform: 'translateY(30px) rotate(20deg) scale(.8)', opacity: 0 }];
