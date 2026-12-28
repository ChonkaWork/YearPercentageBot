// One phone for two: it changes hands before the museum moves (docs/PLAN.md 5.4).
import type { ReactElement } from 'react';
import { Icon, Keeper } from '../../art/index.ts';
import { UK, fmt } from '../../content/uk.ts';
import type { Keeper as KeeperId } from '../../shared/types.ts';

export function HotseatPass({ name, who, onDone }: { name: string; who: KeeperId; onDone: () => void }): ReactElement {
  return (
    <div className="pass" data-testid="hotseat-pass" role="dialog" aria-modal="true" onClick={onDone}>
      <Keeper id={who} mood="glad" size={150} />
      <h2>{fmt(UK.hotseatPass, { name })}</h2>
      <button type="button" className="act gold glow" data-testid="btn-pass">{UK.btnSkip}<Icon name="arrow" size={18} /></button>
    </div>
  );
}
