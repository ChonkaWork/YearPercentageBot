// STUB (step 0). WS-C replaces this file (docs/PLAN.md 3.3, Papers tab): every opened node grouped by where it was found, with the «змінилося» badge.
// Contract: `<PapersTab v={view} />`, rendered by src/ui/slots.ts for the 'papers' tab.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';

export function PapersTab({ v }: { v: GameView }): ReactElement {
  const showNode = useApp((s) => s.showNode);
  const seen = useApp((s) => s.seenRev);
  return (
    <div data-testid="papers">
      <h2>{UK.papersTitle}</h2>
      <p className="note">{UK.papersSub}</p>
      {v.opened.length === 0 ? <p>{UK.papersEmpty}</p> : null}
      {v.opened.map((n) => (
        <button key={n.id} type="button" className="btn" data-testid={`paper-${n.id}`} onClick={() => showNode(n.id)}>
          {n.title}{n.kind === 'doc' && seen[n.id] !== undefined && seen[n.id] !== n.rev ? ` (${UK.docChanged})` : ''}
        </button>
      ))}
    </div>
  );
}
