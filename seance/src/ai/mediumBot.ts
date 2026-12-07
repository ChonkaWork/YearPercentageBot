// A model of a human medium, for the sim and for autoPlay only (there is no bot medium in the shipped modes).
import { dreamOf } from '../engine/art.ts';
import { memory } from '../engine/ids.ts';
import { WEIGHTS } from '../content/features.ts';
import { parts } from '../engine/match.ts';
import type { GameView, Intent } from '../shared/types.ts';

export interface Reader {
  /** the chance to notice a likeness that is not an exact match (a neighbour colour, a shared tag) */
  notice: number;
  /** gaussian noise added to every card's total */
  noise: number;
}
export const READERS: Record<'sharp' | 'usual' | 'dreamy' | 'blind', Reader> = {
  sharp: { notice: 0.9, noise: 0.15 },
  usual: { notice: 0.5, noise: 0.45 },
  dreamy: { notice: 0.3, noise: 0.6 },
  blind: { notice: 0, noise: 100 },     // picks at random
};

const gauss = (rnd: () => number) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

export function choosePick(view: GameView, reader: Reader, rnd: () => number): Intent {
  const r = view.rounds[view.round];
  const sent = r.visions.map(dreamOf);
  let best = -Infinity; let card = -1;
  r.cards.forEach((id, i) => {
    if (r.out.includes(i)) return;
    const m = memory(id);
    let total = gauss(rnd) * reader.noise;
    for (const v of sent) {
      const p = parts(v, m);
      const seen = (x: number) => (x >= 1 || rnd() < reader.notice ? x : 0);
      total += WEIGHTS.motif * seen(p.motif) + WEIGHTS.palette * seen(p.palette) + WEIGHTS.manner * seen(p.manner);
    }
    if (total > best) { best = total; card = i; }
  });
  return { t: 'pick', card };
}
