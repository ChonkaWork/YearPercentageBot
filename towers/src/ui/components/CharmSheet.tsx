// The charm sheet (docs/PLAN.md 4.7): name, rule, hint, once per game, ready or spent.
import type { ReactElement } from 'react';
import { POWERS } from '../../content/powers.ts';
import { fmt, UK } from '../../content/uk.ts';
import type { Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { CharmIcon } from './Icons.tsx';
import { Sheet } from './Sheet.tsx';

export function CharmSheet({ seat }: { seat: Seat }): ReactElement | null {
  const close = useApp((s) => s.openSheet);
  const snap = useApp((s) => s.snap);
  const v = snap.view;
  const id = v?.powers[seat];
  const def = POWERS.find((p) => p.id === id);
  if (!v || !id || !def) return null;
  const ready = v.charges[seat] > 0;
  const title = snap.mode === 'hotseat' ? fmt(UK.charmSheetTitle, { name: def.name }) : seat === v.you ? UK.charmSheetYours : UK.charmSheetTheirs;
  return (
    <Sheet testId="charm-sheet" title={title} onClose={() => close(null)}>
      <div className="charm-sheet-head">
        <span className="charm-icon big"><CharmIcon id={id} size={44} /></span>
        <div><h3 className="charm-name">{def.name}</h3><p className="soft">{snap.names[seat] ?? ''}</p></div>
        <span className={'state-pill' + (ready ? ' ready' : '')} data-testid="charm-state">{ready ? UK.charmReady : UK.charmSpent}</span>
      </div>
      <p className="charm-rule">{def.rule}</p>
      <p className="charm-hint">{def.hint}</p>
      <p className="soft">{UK.charmSheetOnce}</p>
    </Sheet>
  );
}
