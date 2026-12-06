// STUB (step 0). WS-A replaces it (docs/PLAN.md 3.3): header, tab bar with dots, sync card, toasts, notebook. The tabs come from src/ui/slots.ts.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import type { GameView } from '../../shared/types';
import { useApp, type Tab } from '../../state/store';
import { Notebook } from '../game/Notebook';
import { ClockTab, PapersTab, SceneTab } from '../slots';

const TABS: { id: Tab; label: string }[] = [
  { id: 'scene', label: UK.tabScene }, { id: 'clock', label: UK.tabClock }, { id: 'papers', label: UK.tabPapers }, { id: 'notebook', label: UK.tabNotebook },
];

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const tab = useApp((s) => s.tab);
  const setTab = useApp((s) => s.setTab);
  const dots = useApp((s) => s.dots);
  return (
    <main className="screen" data-testid="game-screen" data-side={v.side}>
      <header data-testid="game-header">
        <strong>{v.sides[v.side].name}</strong> {fmt(UK.headerMine, v.mine)} · {fmt(UK.headerPartner, { side: v.sides[v.side === 'past' ? 'present' : 'past'].name, n: v.partner.opened, total: v.partner.total })}
        <button type="button" className="btn" data-testid="header-hint" onClick={() => setTab('notebook')}>{UK.headerHint}</button>
      </header>
      {!v.synced ? <p data-testid="sync-card"><strong>{UK.syncTitle}</strong> {v.side === 'past' ? UK.syncPast : UK.syncPresent}</p> : null}
      <section data-testid={`tab-${tab}-content`}>
        {tab === 'scene' ? <SceneTab v={v} /> : tab === 'clock' ? <ClockTab v={v} /> : tab === 'papers' ? <PapersTab v={v} /> : <Notebook v={v} />}
      </section>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={'btn' + (tab === t.id ? ' on' : '')} data-testid={`tab-${t.id}`} onClick={() => setTab(t.id)}>
            {t.label}{t.id !== 'scene' && dots[t.id] ? ' ●' : ''}
          </button>
        ))}
      </nav>
    </main>
  );
}
