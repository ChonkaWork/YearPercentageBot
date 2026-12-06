// The game frame (docs/PLAN.md 3.3): header, the tab content, the sync card, the solo strip and the tab bar. The tabs come from src/ui/slots.ts.
import type { ReactElement } from 'react';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Header } from '../game/Header';
import { Notebook } from '../game/Notebook';
import { SoloStrip } from '../game/SoloStrip';
import { SyncCard } from '../game/SyncCard';
import { TabBar } from '../game/TabBar';
import { ClockTab, PapersTab, SceneTab } from '../slots';

export function GameScreen({ v }: { v: GameView }): ReactElement {
  const tab = useApp((s) => s.tab);
  return (
    <main className="screen game" data-testid="game-screen" data-side={v.side}>
      <Header v={v} />
      <section className="tab-body" data-testid="tab-body" data-tab={tab}>
        <div className="tab-scroll">
          {tab === 'scene' ? <SceneTab v={v} /> : tab === 'clock' ? <ClockTab v={v} /> : tab === 'papers' ? <PapersTab v={v} /> : <Notebook v={v} />}
        </div>
        {!v.synced && tab === 'scene' ? <SyncCard v={v} /> : null}
      </section>
      <SoloStrip inline />
      <TabBar />
    </main>
  );
}
