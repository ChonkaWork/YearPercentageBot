// The solo ghost (docs/PLAN.md 9): decides from its own view with the same likeness numbers the dealer uses.
import { dreamOf } from '../engine/art.ts';
import { memory } from '../engine/ids.ts';
import { compositions, score, type Dream } from '../engine/match.ts';
import type { BotLevel, GameView, Intent } from '../shared/types.ts';

/**
 * Picks the dream that, together with the dreams already sent for this memory, points at the target most clearly:
 * maximises (sum of scores for the target) - (the best sum of any other live card).
 * `kind` takes the best one; `sly` takes a random one of the three best (a stranger ghost, still fair).
 */
export function chooseDream(view: GameView, level: BotLevel, rnd: () => number): Intent {
  if (!view.hand) throw new Error('ghostBot: not the ghost');
  const r = view.rounds[view.round];
  if (r.target === null) throw new Error('ghostBot: no target in the view');
  const target = memory(r.cards[r.target]);
  const others = r.cards.map((id, i) => ({ id, i })).filter((c) => c.i !== r.target && !r.out.includes(c.i)).map((c) => memory(c.id));
  const sent = r.visions.map(dreamOf);
  const base = (m: typeof target) => sent.reduce((n, v) => n + score(v, m), 0);
  const tBase = base(target); const oBase = others.map(base);
  const ranked = compositions(view.hand).map((c: Dream) => {
    const worst = others.reduce((mx, o, k) => Math.max(mx, oBase[k] + score(c, o)), -Infinity);
    return { c, value: tBase + score(c, target) - (others.length ? worst : 0) };
  }).sort((a, b) => b.value - a.value);
  const pick = level === 'sly' ? ranked[Math.floor(rnd() * Math.min(3, ranked.length))] : ranked[0];
  const c = pick.c;
  if ('motifs' in c && c.art) return { t: 'sendArt', art: c.art, palette: c.palette };
  if ('motif' in c) return { t: 'send', motif: c.motif, palette: c.palette, manner: c.manner };
  throw new Error('ghostBot: a dream without a form');
}
