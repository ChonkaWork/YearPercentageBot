// Picking charms (docs/PLAN.md 4.3): three cards; a tap opens one, «Беру» takes it. The cards can be read while the other picks.
import { useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk.ts';
import { send } from '../../game/sessionHost.ts';
import type { GameView, PowerId, Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { CharmCard } from '../components/CharmCard.tsx';

export function PickScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const [open, setOpen] = useState<PowerId | null>(null);
  const mine = v.yourTurn;
  const takenBy = (id: PowerId): Seat | null => (v.powers[0] === id ? 0 : v.powers[1] === id ? 1 : null);
  const ids: PowerId[] = [...v.powers.filter((p): p is PowerId => p !== null), ...v.offer];
  return (
    <main className="screen pick" data-testid="pick-screen">
      <header className="pick-head">
        <h1>{UK.pickTitle}</h1>
        <p className={'pick-sub' + (mine ? ' mine' : '')} data-testid="pick-sub">{mine ? UK.pickYours : fmt(UK.pickTheirs, { name: snap.names[v.turn] ?? '' })}</p>
      </header>
      <div className="pick-list">
        {ids.map((id) => {
          const by = takenBy(id);
          return <CharmCard key={id} id={id} takenBy={by === null ? null : snap.names[by] ?? ''} open={open === id} canPick={mine}
            onToggle={() => setOpen(open === id ? null : id)} onPick={() => send({ t: 'pick', power: id })} />;
        })}
      </div>
      <p className="note soft pick-foot">{UK.pickOrder} {UK.pickUses}</p>
    </main>
  );
}
