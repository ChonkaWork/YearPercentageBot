// The spot sheet (docs/PLAN.md 3.3): what is at one hotspot: papers to open, and for the tray and the laboratory their own controls.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { entriesAt, type Entry } from './spots';

function Rows({ entries }: { entries: Entry[] }): ReactElement {
  const showNode = useApp((s) => s.showNode);
  return (
    <ul className="spot-list">
      {entries.map((e) => (
        <li key={e.id}>
          <button type="button" className={'row-btn' + (e.opened ? '' : ' fresh')} data-testid={`node-${e.id}`} data-opened={e.opened ? '1' : '0'} onClick={() => showNode(e.id)}>
            <span className="row-title">{e.title}</span>
            <span className="row-act">{e.opened ? UK.btnReread : e.kind === 'doc' ? UK.btnRead : UK.btnLook}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Tray({ v }: { v: GameView }): ReactElement | null {
  const push = useApp((s) => s.pushToast);
  if (!v.tray) return null;
  return (
    <section className="spot-extra" data-testid="tray-section">
      <h3>{UK.trayTitle}</h3>
      <ul className="spot-list">
        {v.tray.map((i) => (
          <li key={i.id} className="tray-row" data-testid={`tray-${i.id}`}>
            <span className="row-title">{i.name}{i.stashed ? <em className="mark">{UK.stashedMark}</em> : null}</span>
            {i.stashed
              ? <button type="button" className="mini-btn" data-testid="btn-unstash" disabled={!v.canStash} onClick={() => { send({ t: 'stash', item: null }); push(fmt(UK.unstashDone, { item: i.name })); }}>{UK.btnUnstash}</button>
              : <button type="button" className="mini-btn" data-testid={`stash-${i.id}`} disabled={!v.canStash} onClick={() => { send({ t: 'stash', item: i.id }); push(fmt(UK.stashDone, { item: i.name })); }}>{UK.btnStash}</button>}
          </li>
        ))}
      </ul>
      {!v.canStash ? <p className="note" data-testid="stash-need">{UK.stashNeedDrawer}</p> : null}
      <p className="note">{UK.stashOne}</p>
    </section>
  );
}

function Lab({ v, reports }: { v: GameView; reports: Entry[] }): ReactElement | null {
  const lab = v.lab;
  if (!lab) return null;
  const item = v.clock.drawerItem;
  const seen = item ? lab.done.includes(item.id) : false;
  return (
    <>
      <section className="spot-extra" data-testid="lab-section">
        <p>{UK.labIntro}</p>
        <p className="lab-item" data-testid="lab-item">
          {item ? fmt(UK.drawerHolds, { item: item.name }) : v.clock.drawer === 'unlocked' ? UK.labNothing : UK.labNeedDrawer}
        </p>
        {seen ? <p className="note">{UK.labAlready}</p> : null}
        <button type="button" className="btn primary wide" data-testid="btn-lab" disabled={!lab.canSend} onClick={() => send({ t: 'lab' })}>
          {lab.nextCost > 0 ? fmt(UK.btnLabCost, { n: lab.nextCost }) : UK.btnLab}
        </button>
        {lab.nextCost > 0 ? <p className="note">{fmt(UK.labCostNote, { n: lab.nextCost })}</p> : null}
      </section>
      {reports.length > 0 ? <section className="spot-extra"><h3>{UK.labReports}</h3><Rows entries={reports} /></section> : null}
    </>
  );
}

export function SpotSheet({ v, spot, name, onClose }: { v: GameView; spot: string; name: string; onClose: () => void }): ReactElement {
  const entries = entriesAt(v, spot);
  const isLab = spot === 'lab';
  return (
    <Sheet testId="spot-sheet" title={name} onClose={onClose}>
      <div className="spot-body" data-spot={spot}>
        {!isLab && entries.length > 0 ? <Rows entries={entries} /> : null}
        {spot === 'cabinet' && entries.length === 0 ? <p data-testid="cabinet-locked">{UK.spotLockedCabinet}</p> : null}
        {spot === 'tray' ? <Tray v={v} /> : null}
        {isLab ? <Lab v={v} reports={entries} /> : null}
        {!isLab && spot !== 'cabinet' && entries.length === 0 && !(spot === 'tray' && v.tray) ? <p className="note" data-testid="spot-empty">{UK.spotEmpty}</p> : null}
      </div>
    </Sheet>
  );
}
