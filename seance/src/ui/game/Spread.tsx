// The 3 x 2 spread of memories (docs/PLAN.md 3.4, 3.5), for both roles, with the staged reveal drawn on it.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk.ts';
import type { RunningReveal } from '../../game/gameUi.ts';
import { MemoryCard } from './MemoryCard.tsx';

export interface SpreadProps {
  role: 'ghost' | 'medium';
  cards: string[];
  out: number[];                    // face down now
  target: number | null;            // ghost only
  eye: number | null;               // ghost only, never in hot seat
  prevEye: number | null;
  mediumName: string;
  selected: number | null;
  rv: RunningReveal | null;
  dealKey: string;
  onTap: (i: number) => void;
}

export function Spread(p: SpreadProps): ReactElement {
  const rv = p.rv;
  const stage = rv?.stage;
  const hit = rv?.plan.hit;
  const picked = rv ? rv.plan.card : -1;
  const eyeFor = (i: number) => {
    if (p.role !== 'ghost' || p.eye !== i) return null;
    const from = p.prevEye ?? i;
    return { dx: (from % 3) - (i % 3), dy: Math.floor(from / 3) - Math.floor(i / 3), title: fmt(UK.ghostEye, { name: p.mediumName }) };
  };
  const cls = ['spread', rv ? `rv rv-${stage} ${hit ? 'rv-hit' : 'rv-miss'}` : ''].join(' ').trim();
  return (
    <div className="spread-box" key={p.dealKey}>
    <div className={cls} data-testid="spread" data-role={p.role}>
      {p.cards.map((id, i) => {
        const isPicked = i === picked;
        const settled = stage === 'settle';
        return (
          <MemoryCard key={i} i={i} id={id} role={p.role} down={p.out.includes(i)}
            selected={!rv && p.selected === i}
            target={p.role === 'ghost' && p.target === i}
            eye={rv ? null : eyeFor(i)}
            picked={isPicked && !!rv}
            dim={!!rv && !isPicked && (!settled || !!hit)}
            lift={!!rv && isPicked && stage !== 'settle'}
            tremble={!!rv && isPicked && stage === 'lift'}
            shake={!!rv && isPicked && !hit && stage === 'verdict'}
            burst={!!rv && isPicked && !!hit && stage !== 'lift'}
            develop={!!rv && isPicked && !!hit && stage !== 'lift'}
            dealIndex={i}
            onTap={p.onTap} />
        );
      })}
    </div>
    </div>
  );
}
