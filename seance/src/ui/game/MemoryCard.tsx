// One memory on the table, a photograph that can lie face down. A button: the medium selects, the ghost zooms.
import { memo, type CSSProperties, type ReactElement } from 'react';
import { MemoryCard as MemoryArt } from '../../art/Cards.tsx';
import { fmt, UK } from '../../content/uk.ts';

export interface MemoryCardProps {
  i: number;
  id: string;
  down: boolean;                    // face down for good
  selected?: boolean;               // the medium's choice (gold ring, lifted)
  target?: boolean;                 // the ghost's target ring and badge (the ghost's DOM only)
  eye?: { dx: number; dy: number; title: string } | null;      // the medium looks here (ghost only); dx/dy: where it came from, in cards
  role: 'ghost' | 'medium';
  dim?: boolean; picked?: boolean; lift?: boolean; shake?: boolean; tremble?: boolean; burst?: boolean; develop?: boolean;
  dealIndex?: number;
  onTap: (i: number) => void;
}

export const MemoryCard = memo(function MemoryCard(p: MemoryCardProps): ReactElement {
  const cls = ['mc', p.i % 2 ? 'tilt-b' : 'tilt-a'];
  if (p.down) cls.push('is-down');
  if (p.selected) cls.push('sel');
  if (p.target) cls.push('is-target');
  for (const k of ['dim', 'picked', 'lift', 'shake', 'tremble', 'burst', 'develop'] as const) if (p[k]) cls.push(k);
  const label = p.down ? fmt(UK.memoryOutAria, { n: p.i + 1 }) : p.target ? `${fmt(UK.memoryAria, { n: p.i + 1 })}. ${UK.ghostTargetAria}` : fmt(UK.memoryAria, { n: p.i + 1 });
  const style = { '--deal': `${(p.dealIndex ?? p.i) * 80}ms` } as CSSProperties;
  return (
    <button type="button" className={cls.join(' ')} style={style} data-testid={`memory-${p.i}`} aria-label={label}
      aria-pressed={p.role === 'medium' ? !!p.selected : undefined} {...(p.target ? { 'data-target': 'true' } : {})} {...(p.down ? { 'data-out': 'true', disabled: true } : {})}
      onClick={() => p.onTap(p.i)}>
      <span className="deal">
        <span className="flip">
          <span className="face front"><MemoryArt id={p.id} /></span>
          <span className="face back"><MemoryArt id={p.id} back /></span>
        </span>
      </span>
      <span className="ring" aria-hidden="true" />
      {p.target ? <span className="badge" aria-hidden="true">{UK.ghostTargetBadge}</span> : null}
      {p.eye ? (
        <span className="eye-mark" data-testid="eye-mark" title={p.eye.title} role="img" aria-label={p.eye.title}
          style={{ '--ex': p.eye.dx, '--ey': p.eye.dy } as CSSProperties}>
          <svg viewBox="-14 -9 28 18" aria-hidden="true"><path d="M-12 0Q0 -11 12 0Q0 11 -12 0Z" fill="#f6eedd" stroke="#2a2233" strokeWidth="1.6" /><circle r="4.6" fill="#2a2233" /><circle cx="1.6" cy="-1.6" r="1.4" fill="#ffd98a" /></svg>
        </span>
      ) : null}
    </button>
  );
});
