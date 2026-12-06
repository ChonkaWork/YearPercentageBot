// Draws the node `useApp(s => s.node)` of my view over everything: a card as `CardSheet`, a document as `DocViewer` (docs/PLAN.md 3.3, 4).
// Contract: `<NodeLayer />` takes no props and is mounted once in src/App.tsx via src/ui/slots.ts. The viewer and its art are a separate chunk.
import { lazy, Suspense, useEffect, type ReactElement } from 'react';
import { useApp } from '../../state/store';
import { CardSheet } from './CardSheet';

const DocViewer = lazy(() => import('./DocViewer').then((m) => ({ default: m.DocViewer })));

export function NodeLayer(): ReactElement | null {
  const id = useApp((s) => s.node);
  const view = useApp((s) => s.snap.view);
  const close = useApp((s) => s.closeNode);
  const setSeenRev = useApp((s) => s.setSeenRev);
  const inGame = view?.phase === 'play' || view?.phase === 'final' || view?.phase === 'done';
  // fetch the viewer chunk while the player is still reading the scene, so that the first paper opens at once
  useEffect(() => {
    if (!inGame) return;
    const w = window as unknown as { requestIdleCallback?: (cb: () => void) => void };
    const load = (): void => { void import('./DocViewer'); };
    if (w.requestIdleCallback) w.requestIdleCallback(load); else setTimeout(load, 800);
  }, [inGame]);
  const n = id && view ? view.opened.find((x) => x.id === id) : undefined;
  if (!n || !view) return null;
  const done = (): void => { if (n.kind === 'doc') setSeenRev(n.id, n.rev); close(); };
  const side = view.sides[view.side].name;
  if (n.kind === 'doc' && n.doc) return <Suspense fallback={null}><DocViewer key={n.id} n={n} side={side} onClose={done} /></Suspense>;
  return <CardSheet key={n.id} n={n} side={side} onClose={done} />;
}
