// STUB (step 0). WS-C replaces this file with the illustrated scenes, hotspots, chips and the spot sheet (docs/PLAN.md 3.3, 11).
// Contract: `<SceneTab v={view} />`, rendered by src/ui/slots.ts for the 'scene' tab. It renders its own sheets from `useApp(s => s.sheet)` ('spot' | 'index').
import type { ReactElement } from 'react';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';

export function SceneTab({ v }: { v: GameView }): ReactElement {
  const showNode = useApp((s) => s.showNode);
  return (
    <div data-testid="scene">
      <p>{v.sides[v.side].scene}</p>
      <div>
        {v.spots.map((s) => <span key={s.id} data-testid={`spot-${s.id}`}>{s.name}; </span>)}
      </div>
      <div>
        {v.available.map((n) => <button key={n.id} type="button" className="btn" data-testid={`node-${n.id}`} onClick={() => showNode(n.id)}>{n.title} ({n.at})</button>)}
      </div>
      <pre className="placeholder-view">{JSON.stringify({ tray: v.tray, lab: v.lab, index: v.index, canStash: v.canStash }, null, 1)}</pre>
    </div>
  );
}
