// The circle strip (docs/PLAN.md 3.3): the moth, three big cards for sale, then the rest of the circle smaller and dimmed.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { pieceOf, RULES } from '../../content/pieces';
import { UK } from '../../content/uk';
import { pickCard } from '../../game/actions';
import { reducedMotion } from '../../platform';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Moth } from './Icons';
import { PieceCard } from './PieceCard';

export function Market({ v }: { v: GameView }): ReactElement {
  const placing = useApp((s) => s.placing);
  const shake = useApp((s) => s.shake);
  const me = v.players[v.you];
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef<string[]>(v.circle);
  const [gone, setGone] = useState<{ id: string; at: number } | null>(null);

  // a bought card collapses out of the strip; the strip starts from the moth again
  useEffect(() => {
    const before = prev.current;
    prev.current = v.circle;
    if (before.length === v.circle.length) return;
    const id = before.find((x) => !v.circle.includes(x));
    if (id && !reducedMotion()) {
      const at = before.indexOf(id);
      setGone({ id, at });
      const t = setTimeout(() => setGone(null), 260);
      ref.current?.scrollTo({ left: 0 });
      return () => clearTimeout(t);
    }
    ref.current?.scrollTo({ left: 0 });
  }, [v.circle]);

  const cards: ReactElement[] = v.circle.map((id, i) => {
    const big = i < RULES.window;
    const offer = big ? v.offers.find((o) => o.piece === id) : undefined;
    const def = pieceOf(id);
    return (
      <PieceCard key={id} def={def} big={big} offer={offer} missing={Math.max(0, def.cost - me.thread)}
        picked={placing?.kind === 'piece' && placing.piece === id} shaking={shake?.id === id && Date.now() - shake.t < 400}
        onTap={big ? pickCard : undefined} />
    );
  });
  if (gone) cards.splice(Math.min(gone.at, cards.length), 0, <div key={'gone-' + gone.id} className="card-gone" aria-hidden="true" />);

  return (
    <div className="market" data-testid="market" ref={ref}>
      <div className="moth" role="img" aria-label={UK.mothAria}><Moth size={30} /></div>
      {v.circle.length === 0 ? <p className="market-empty">{UK.marketEmpty}</p> : cards}
    </div>
  );
}
