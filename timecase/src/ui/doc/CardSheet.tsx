// A card (docs/PLAN.md 3.3): a short text on paper, with the notebook pin.
import { useMemo, type CSSProperties, type ReactElement } from 'react';
import { UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { OpenNode } from '../../shared/types';
import { IconClose } from '../common/Icons';
import { useBackClose } from '../common/Sheet';
import { paperGrain } from './textures';
import '../../styles/doc.css';

export function CardSheet({ n, side, onClose }: { n: OpenNode; side: string; onClose: () => void }): ReactElement {
  useBackClose(true, onClose);
  const grain = useMemo(() => paperGrain(false), []);
  return (
    <div className="card-root">
      <div className="card-backdrop" onClick={onClose} aria-hidden="true" data-testid="card-sheet-backdrop" />
      <section className="card-sheet" data-testid="card-sheet" data-card={n.id} role="dialog" aria-modal="true" aria-label={n.title} style={{ '--cgrain': grain ? `url(${grain})` : 'none' } as CSSProperties}>
        <header className="card-head">
          <h2><span data-testid="card-title">{n.title}</span><span className="sub">{side}</span></h2>
          <button type="button" className="card-x" data-testid="btn-card-close" aria-label={UK.btnClose} onClick={onClose}><IconClose /></button>
        </header>
        <div className="card-body"><p data-testid="node-text">{n.text}</p></div>
        <footer className="card-foot">
          <p className="card-tell">{UK.cardTell}</p>
          <button type="button" className={'card-pin' + (n.pinned ? ' on' : '')} data-testid={n.pinned ? 'btn-unpin' : 'btn-pin'} onClick={() => send({ t: 'pin', node: n.id, on: !n.pinned })}>
            {n.pinned ? UK.btnUnpin : UK.btnPin}
          </button>
        </footer>
      </section>
    </div>
  );
}
