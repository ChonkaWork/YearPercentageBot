// The dreams sent for this memory: thumbs 60 x 84, newest last and marked until the pick (docs/PLAN.md 3.5).
import { useEffect, useRef, type ReactElement } from 'react';
import { VisionCard } from '../../art/Cards.tsx';
import { fmt, UK } from '../../content/uk.ts';

export function DreamsStrip({ visions, markNewest, onTap, ghost }: { visions: string[]; markNewest: boolean; onTap: (n: number) => void; ghost?: boolean }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const count = useRef(visions.length);
  useEffect(() => {
    const el = ref.current;
    if (el && visions.length !== count.current) { try { el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' }); } catch { el.scrollLeft = el.scrollWidth; } }
    count.current = visions.length;
  }, [visions.length]);
  return (
    <div className={'dreams-strip' + (ghost ? ' ghostside' : '')} data-testid="dreams-strip" ref={ref} role="list" aria-label={UK.dreamsTitle}>
      {visions.length === 0 ? <div className="dream-ph" aria-hidden="true" /> : null}
      {visions.map((id, k) => {
        const fresh = markNewest && k === visions.length - 1;
        return (
          <button key={id} type="button" role="listitem" className={'dream' + (fresh ? ' fresh' : '')} data-testid={`dream-${k + 1}`} data-new={fresh ? 'true' : undefined}
            aria-label={fmt(UK.dreamAria, { n: k + 1 })} onClick={() => onTap(k)}>
            <VisionCard id={id} />
            {fresh ? <span className="pill">{UK.dreamNew}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
