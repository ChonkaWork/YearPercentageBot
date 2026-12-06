// STUB (step 0). WS-C replaces this file: it draws the node `useApp(s => s.node)` of my view over everything, as `CardSheet` or `DocViewer`
// (docs/PLAN.md 3.3, 4). Contract: `<NodeLayer />` takes no props and is mounted once in src/App.tsx via src/ui/slots.ts.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import { useApp } from '../../state/store';

export function NodeLayer(): ReactElement | null {
  const id = useApp((s) => s.node);
  const view = useApp((s) => s.snap.view);
  const close = useApp((s) => s.closeNode);
  const setSeenRev = useApp((s) => s.setSeenRev);
  const n = id ? view?.opened.find((x) => x.id === id) : undefined;
  if (!n) return null;
  const done = (): void => { if (n.kind === 'doc') setSeenRev(n.id, n.rev); close(); };
  return (
    <div className="overlay" data-testid={n.kind === 'doc' ? 'doc-viewer' : 'card-sheet'}>
      <button type="button" className="btn" data-testid={n.kind === 'doc' ? 'btn-doc-close' : 'btn-card-close'} onClick={done}>{UK.btnClose}</button>
      <h2>{n.title}</h2>
      <p data-testid="node-text">{n.text}</p>
      {n.doc ? <pre className="placeholder-view" data-testid="node-doc">{JSON.stringify(n.doc, null, 1)}</pre> : null}
      <button type="button" className="btn" data-testid={n.pinned ? 'btn-unpin' : 'btn-pin'} onClick={() => send({ t: 'pin', node: n.id, on: !n.pinned })}>
        {n.pinned ? UK.btnUnpin : UK.btnPin}
      </button>
    </div>
  );
}
