// The table (docs/PLAN.md 4.5, 5): one screen of fixed heights. It always draws the shown table of the playback, never the
// newest view, until everything has been shown.
import type { ReactElement } from 'react';
import { useViewport } from '../../platform/useViewport.ts';
import { useApp } from '../../state/store.ts';
import { ActionBar } from './ActionBar.tsx';
import { tap } from './actions.ts';
import { DangerStage } from './DangerStage.tsx';
import { tableOf } from './data.ts';
import { Halls } from './Halls.tsx';
import { Hand } from './Hand.tsx';
import { HintLine } from './HintLine.tsx';
import { HotseatPass } from './HotseatPass.tsx';
import { People } from './People.tsx';
import { FLOOR } from './places.ts';
import { passDone } from './playbackControl.ts';
import { RoamStrip } from './RoamStrip.tsx';
import { TableSheets } from './Sheets.tsx';
import { Store } from './Store.tsx';
import { TopBar } from './TopBar.tsx';

export function TableScreen(): ReactElement | null {
  const s = useApp();
  const vp = useViewport();
  const t = tableOf(s, vp.w, vp.h);
  if (!t) return null;
  const { L } = t; const won = t.beat?.step.head.k === 'won';
  return (
    <>
    <main className={['table', t.stage ? 'night' : '', won ? 'won' : '', t.choosing ? 'choosing' : ''].filter(Boolean).join(' ')} data-testid="table-screen" data-play-area=""
      data-playing={t.beat?.step.head.k ?? ''} style={{ width: L.W, height: L.H, gap: L.gap, backgroundImage: FLOOR }} onClick={(e) => { if (e.target === e.currentTarget) tap.floor(); }}>
      <TopBar t={t} />
      <Halls t={t} />
      {L.roamH > 0 ? <RoamStrip t={t} /> : null}
      <div className={'low' + (t.beat && t.stage ? ' staged' : '')} style={{ height: L.stageH, gap: L.gap }}>
        <Store t={t} />
        <People t={t} />
        <DangerStage t={t} />
      </div>
      <Hand t={t} />
      <HintLine t={t} />
      <ActionBar t={t} />
    </main>
    {/* outside the play area: there nothing scrolls */}
      {s.passTo !== null ? <HotseatPass name={t.names[s.passTo]} who={t.v.players[s.passTo].who} onDone={passDone} /> : null}
      <TableSheets t={t} />
    </>
  );
}
