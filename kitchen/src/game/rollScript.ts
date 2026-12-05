// The timeline of one action on the street (docs/PLAN.md 4.2). Pure: an action in, timed steps out.
import { rng } from '../shared/rng';
import type { Action } from '../shared/types';

export type Speed = 'normal' | 'instant';

export type Step =
  | { at: number; kind: 'tumble' }                       // the dice start to tumble
  | { at: number; kind: 'land' }                         // the dice land: sum, double, lit column, the throw line
  | { at: number; kind: 'event'; i: number; flights: number }   // chip pulse, coin flights, the event line
  | { at: number; kind: 'coins'; i: number }             // the coins land: display purses change, labels float
  | { at: number; kind: 'fade' }                         // the column light fades
  | { at: number; kind: 'drop' }                         // buy / build / pass: chip drops or pip fills, the log line
  | { at: number; kind: 'pay' };                         // buy / build: the purse counts down

export interface Script { steps: Step[]; end: number }

export const TIMING = { tumble: 700, firstEvent: 1000, flight: 350, fadeAfter: 300, buy: 500 } as const;

export const eventGap = (n: number): number => Math.min(550, Math.max(250, 2400 / Math.max(1, n)));

/** A throw script (`roll` and `keep`). `roll` tumbles first; a waiting throw ends at the landing. */
export function rollScript(a: Extract<Action, { act: 'roll' | 'keep' }>, speed: Speed = 'normal'): Script {
  const waits = a.act === 'roll' && a.waits;
  const n = a.events.length;
  if (speed === 'instant') {
    const steps: Step[] = [{ at: 0, kind: 'land' }];
    a.events.forEach((e, i) => { steps.push({ at: 0, kind: 'event', i, flights: 0 }, { at: 0, kind: 'coins', i }); void e; });
    return { steps, end: 0 };
  }
  const shift = a.act === 'keep' ? TIMING.tumble : 0;      // a keep starts at the landing row
  const t = (ms: number): number => Math.max(0, ms - shift);
  const steps: Step[] = [];
  if (a.act === 'roll') steps.push({ at: 0, kind: 'tumble' });
  steps.push({ at: t(TIMING.tumble), kind: 'land' });
  if (waits || n === 0) return { steps, end: t(TIMING.tumble) };
  const gap = eventGap(n);
  let last = 0;
  a.events.forEach((e, i) => {
    const at = t(TIMING.firstEvent + i * gap);
    last = at;
    steps.push({ at, kind: 'event', i, flights: Math.min(e.amount, 5) });
    steps.push({ at: at + TIMING.flight, kind: 'coins', i });
  });
  steps.push({ at: last + TIMING.fadeAfter, kind: 'fade' });
  steps.sort((x, y) => x.at - y.at);
  return { steps, end: last + TIMING.flight + 50 };
}

/** buy / build / pass: 500 ms. */
export function buyScript(a: Extract<Action, { act: 'buy' | 'build' | 'pass' }>, speed: Speed = 'normal'): Script {
  const steps: Step[] = [{ at: 0, kind: 'drop' }];
  if (a.act !== 'pass') steps.push({ at: speed === 'instant' ? 0 : TIMING.buy / 2, kind: 'pay' });
  return { steps, end: speed === 'instant' ? 0 : TIMING.buy };
}

export function scriptFor(a: Action, speed: Speed = 'normal'): Script {
  return a.act === 'roll' || a.act === 'keep' ? rollScript(a, speed) : buyScript(a, speed);
}

/** The face a die shows on tumble tick `tick`: the same on both phones, because it comes from the action's seq. */
export function tumbleFace(seq: number, tick: number, die: number): number {
  const r = rng((seq * 7919 + tick * 104729 + die * 1299709) >>> 0);
  r();
  return 1 + Math.floor(r() * 6);
}
