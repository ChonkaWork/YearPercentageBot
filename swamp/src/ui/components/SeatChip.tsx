import type { ReactElement } from 'react';
import type { Seat } from '../../shared/types';

/** A seat is never shown by colour alone: the chip carries the first letter of the name. */
export function SeatChip({ seat, name, className = '' }: { seat: Seat; name: string | null; className?: string }): ReactElement {
  const letter = (name ?? '?').trim().charAt(0).toUpperCase() || '?';
  return <span className={`chip seat-${seat} ${className}`} aria-hidden="true">{letter}</span>;
}
