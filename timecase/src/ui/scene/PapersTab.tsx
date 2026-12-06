// The Papers tab (docs/PLAN.md 3.3): every opened node of mine grouped by where it was found, oldest first, with the «змінилося» badge.
// Contract: `<PapersTab v={view} />`, rendered by src/ui/slots.ts for the 'papers' tab.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import type { GameView, OpenNode } from '../../shared/types';
import { useApp } from '../../state/store';
import '../../styles/scene.css';

interface Group { key: string; name: string; first: number; nodes: OpenNode[] }

function groupsOf(v: GameView): Group[] {
  const spotName = new Map(v.spots.map((s) => [s.id, s.name]));
  const by = new Map<string, Group>();
  for (const n of [...v.opened].sort((a, b) => a.seq - b.seq)) {
    const key = n.at === 'intro' ? 'intro' : n.at.startsWith('part:') ? 'clock' : n.at;
    const name = key === 'intro' ? UK.papersIntro : key === 'clock' ? UK.papersClock : spotName.get(n.at.replace(/^spot:/, '')) ?? n.at;
    let g = by.get(key);
    if (!g) { g = { key, name, first: n.seq, nodes: [] }; by.set(key, g); }
    g.nodes.push(n);
  }
  return [...by.values()].sort((a, b) => a.first - b.first);
}

export function PapersTab({ v }: { v: GameView }): ReactElement {
  const showNode = useApp((s) => s.showNode);
  const seen = useApp((s) => s.seenRev);
  const groups = groupsOf(v);
  return (
    <div className="papers-tab" data-testid="papers">
      <h2>{UK.papersTitle}</h2>
      <p className="note">{UK.papersSub}</p>
      {v.opened.length === 0 ? <p data-testid="papers-empty">{UK.papersEmpty}</p> : null}
      {groups.map((g) => (
        <section key={g.key} className="paper-group" data-testid={`paper-group-${g.key}`}>
          <h3>{g.name}</h3>
          <ul className="spot-list">
            {g.nodes.map((n) => {
              const changed = n.kind === 'doc' && seen[n.id] !== undefined && seen[n.id] !== n.rev;
              return (
                <li key={n.id}>
                  <button type="button" className="row-btn" data-testid={`paper-${n.id}`} data-kind={n.kind} data-changed={changed ? '1' : '0'} onClick={() => showNode(n.id)}>
                    <span className={'kind-ico ' + n.kind} aria-hidden="true" />
                    <span className="row-title">{n.title}</span>
                    {changed ? <span className="badge" data-testid={`changed-${n.id}`}>{UK.docChanged}</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
