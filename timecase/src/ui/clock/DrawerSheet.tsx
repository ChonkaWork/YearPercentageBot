// The drawer sheet (docs/PLAN.md 5.7): what lies in drawer A, the stash buttons of the past, the laboratory button of the present.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';

export function DrawerSheet({ v }: { v: GameView }): ReactElement {
  const closeSheet = useApp((s) => s.closeSheet);
  const setClockUi = useApp((s) => s.setClockUi);
  const c = v.clock;
  const past = c.side === 'past';
  const empty = !c.keyInDrawer && !c.drawerItem;
  const lab = v.lab;
  const shutDrawer = (): void => { setClockUi({ drawerOpen: false }); closeSheet(); };
  return (
    <Sheet testId="drawer-sheet" title={UK.partDrawer} onClose={closeSheet}>
      <div className="drawer-contents" data-testid="drawer-contents">
        <div className="what">
          {c.keyInDrawer ? <p data-testid="drawer-key">{UK.drawerKey}</p> : null}
          {c.drawerItem ? <p data-testid="drawer-item">{fmt(UK.drawerHolds, { item: c.drawerItem.name })}</p> : null}
          {empty ? <p data-testid="drawer-empty">{UK.drawerEmpty}</p> : null}
        </div>
        <button type="button" className="btn" data-testid="btn-drawer-close" onClick={shutDrawer}>{UK.btnDrawerClose}</button>
      </div>
      {past && v.tray ? (
        <div data-testid="drawer-tray">
          <h3>{UK.trayTitle}</h3>
          {v.tray.map((b) => (
            <div key={b.id} className="drawer-row">
              <span className="name">{b.name}{b.stashed ? ` · ${UK.stashedMark}` : ''}</span>
              {b.stashed
                ? <button type="button" className="btn" data-testid="btn-unstash" onClick={() => send({ t: 'stash', item: null })}>{UK.btnUnstash}</button>
                : <button type="button" className="btn" data-testid={`stash-${b.id}`} disabled={!v.canStash} onClick={() => send({ t: 'stash', item: b.id })}>{UK.btnStash}</button>}
            </div>
          ))}
          {!v.canStash ? <p className="note">{UK.stashNeedDrawer}</p> : <p className="note">{UK.stashOne}</p>}
        </div>
      ) : null}
      {!past && lab ? (
        <div data-testid="drawer-lab">
          <p className="note">{UK.labIntro}</p>
          {lab.canSend ? (
            <button type="button" className="btn primary" data-testid="btn-lab" onClick={() => send({ t: 'lab' })}>
              {lab.nextCost > 0 ? fmt(UK.btnLabCost, { n: lab.nextCost }) : UK.btnLab}
            </button>
          ) : c.drawerItem ? <p className="note">{UK.labAlready}</p> : <p className="note">{UK.labNothing}</p>}
        </div>
      ) : null}
    </Sheet>
  );
}
