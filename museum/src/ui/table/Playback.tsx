// The flights over the table (docs/PLAN.md 6). Pictures only: no test ids, hidden from screen readers, gone when they land.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { CardArt, Icon, Keeper } from '../../art/index.ts';
import { cardLine, cardName } from '../../content/uk.ts';
import { useApp } from '../../state/store.ts';
import { useBackClose } from '../common/Sheet.tsx';
import { tap } from './actions.ts';
import { landed, useFlights, type Flight } from './flights.ts';
import './playbackControl.ts';
import { Words } from './Words.tsx';

function Cargo({ f }: { f: Flight }): ReactElement {
  const x = f.cargo;
  switch (x.k) {
    case 'icon': return <Icon name={x.icon} size={x.size} />;
    case 'chip': return <span className={'fly-chip ' + x.icon + (x.bad ? ' bad' : '')}>{x.text}<Icon name={x.icon} size={16} /></span>;
    case 'card': return (
      <span className="fly-card" style={{ width: x.w, height: x.h }}>
        <b>{cardName(x.c)}</b><CardArt id={x.c} w={Math.min(54, x.w - 12)} /><small><Words text={cardLine(x.c)} /></small>
        {x.from ? <span className="fly-from"><Keeper id={x.from} mood="glad" size={30} /></span> : null}
      </span>
    );
  }
}

function Fly({ f }: { f: Flight }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const gone = (): void => landed(f.id);
    // the timer is the one that counts: an animation in a hidden tab may never finish
    const id = setTimeout(gone, f.delay + f.ms + 30);
    try { el?.animate(f.frames, { delay: f.delay, duration: f.ms, fill: 'both', easing: 'ease-in-out' }); } catch { gone(); }
    return () => clearTimeout(id);
  }, [f]);
  return <span ref={ref} className="fly" style={{ left: f.at.x, top: f.at.y, width: f.at.w, height: f.at.h }}><Cargo f={f} /></span>;
}

/** The back gesture at the table puts a chosen card down, else it opens the help, where the ways out are; it never just leaves the
 *  game. Here and not in TableScreen, and for a moment longer than the table: going back and opening again at once would cross. */
function useTableBack(): void {
  const up = useApp((s) => s.snap.status === 'game' && s.snap.view?.phase === 'play');
  const [on, setOn] = useState(up);
  useEffect(() => {
    if (up) { setOn(true); return; }
    const id = setTimeout(() => setOn(false), 600);
    return () => clearTimeout(id);
  }, [up]);
  useBackClose(on, () => {
    const s = useApp.getState();
    if (s.snap.status !== 'game' || s.snap.view?.phase !== 'play') return;
    if (s.chosen || s.warned) tap.cancel(); else s.openHelp(true);
  });
}

export function Playback(): ReactElement | null {
  useTableBack();
  const list = useFlights((s) => s.list);
  return list.length === 0 ? null : <div className="flights" aria-hidden="true">{list.map((f) => <Fly key={f.id} f={f} />)}</div>;
}
