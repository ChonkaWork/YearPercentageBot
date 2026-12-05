// A charm chip under a player's name in the header: the charm's name and a dot (filled = ready, hollow = spent).
import type { ReactElement } from 'react';
import { POWERS } from '../../content/powers.ts';
import { UK } from '../../content/uk.ts';
import type { GameView, Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { CharmIcon } from './Icons.tsx';

export function CharmChip({ v, seat }: { v: GameView; seat: Seat }): ReactElement | null {
  const open = useApp((s) => s.openSheet);
  const id = v.powers[seat];
  const def = POWERS.find((p) => p.id === id);
  if (!id || !def) return null;
  const ready = v.charges[seat] > 0;
  return (
    <button type="button" className={'chip-charm s' + seat + (ready ? ' ready' : ' spent')} data-testid={`chip-charm-${seat}`} data-state={ready ? 'ready' : 'spent'}
      aria-label={`${def.name}: ${ready ? UK.charmReady : UK.charmSpent}`} onClick={() => open({ k: 'charm', seat })}>
      <span className="pill">
        <CharmIcon id={id} size={14} />
        <span className="cname">{def.name}</span>
        <span className={'cdot' + (ready ? ' on' : '')} aria-hidden="true" />
      </span>
    </button>
  );
}
