// Picking charms (docs/PLAN.md 4.3). Minimal in WS1: a list of the cards; a tap opens one, «Беру» takes it. WS3 restyles it.
import { useState, type ReactElement } from 'react';
import { POWERS } from '../../content/powers.ts';
import { fmt, UK } from '../../content/uk.ts';
import { send } from '../../game/sessionHost.ts';
import type { GameView, PowerId, Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { CharmIcon } from '../components/Icons.tsx';

export function PickScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const [open, setOpen] = useState<PowerId | null>(null);
  const mine = v.yourTurn;
  const takenBy = (id: PowerId): Seat | null => (v.powers[0] === id ? 0 : v.powers[1] === id ? 1 : null);
  const ids: PowerId[] = [...v.powers.filter((p): p is PowerId => p !== null), ...v.offer];
  return (
    <main className="screen pick" data-testid="pick-screen">
      <h1>{UK.pickTitle}</h1>
      <p className="note center" data-testid="pick-sub">{mine ? UK.pickYours : fmt(UK.pickTheirs, { name: snap.names[v.turn] ?? '' })}</p>
      {ids.map((id) => {
        const def = POWERS.find((p) => p.id === id)!;
        const by = takenBy(id);
        return (
          <div key={id} className={'panel pick-card' + (by !== null ? ' taken' : '')} data-testid={`card-${id}`} style={by !== null ? { opacity: 0.55 } : undefined}>
            <button type="button" className="btn ghost pick-card" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
              <b><CharmIcon id={id} size={26} /> {def.name}{by !== null ? ` · ${fmt(UK.pickTaken, { name: snap.names[by] ?? '' })}` : ''}</b>
              <small>{def.short}</small>
            </button>
            {open === id ? <p className="note soft">{def.rule} {def.hint}</p> : null}
            {mine && by === null ? <button type="button" className="btn primary" data-testid={`btn-pick-${id}`} onClick={() => send({ t: 'pick', power: id })}>{UK.btnPick}</button> : null}
          </div>
        );
      })}
      <p className="note soft">{UK.pickOrder} {UK.pickUses}</p>
    </main>
  );
}
