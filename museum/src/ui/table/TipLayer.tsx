// The tips of the first nights (docs/PLAN.md 3.4): one cream note at a time beside the place it talks about, with a ring around
// that place. The game waits behind it. A tap anywhere else closes it too, and counts as the tap it was.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { UK, type TipId } from '../../content/uk.ts';
import { markSeen, placeTip, ringBox, tipFor, tipSpot, union, type Box, type TipSide } from '../../game/tips.ts';
import { useViewport } from '../../platform/useViewport.ts';
import { useApp } from '../../state/store.ts';
import { forecastOf, guideOf } from './data.ts';
import { boxAt } from './places.ts';
import { countTip, drawnView, tipsAllowed, tipsGiven } from './playbackControl.ts';

/** The table stands still for a moment before a note comes. */
const SHOW_DELAY = 450;

function close(id: TipId, off = false): void {
  const s = useApp.getState();
  s.setHints({ ...markSeen(s.hints, id), off: off || s.hints.off });
  if (off) s.pushToast(UK.tipsOffDone);
  s.setTip(null);
}

export function TipLayer(): ReactElement | null {
  const s = useApp();
  const vp = useViewport();
  const { tip } = s;
  const v = s.snap.status === 'game' ? s.snap.view : null;

  // when nothing plays and nothing is chosen, perhaps a tip belongs to this moment
  const idle = v !== null && v.phase === 'play' && s.queue.length === 0 && !s.sheet && !s.help && !s.chosen && !s.warned && !tip && s.passTo === null && s.snap.link !== 'reconnecting' && tipsAllowed(s);
  const want = idle ? tipFor({ at: 'idle', view: v, guide: v.yourTurn ? guideOf(v) : null, forecast: forecastOf(v), given: tipsGiven(v) }, s.hints) : null;
  useEffect(() => {
    if (!want || !v) return;
    const id = setTimeout(() => { countTip(v); useApp.getState().setTip(want); }, SHOW_DELAY);
    return () => clearTimeout(id);
  }, [want, v]);

  // the moment is over: another player has gone on, or the game was left
  useEffect(() => { if (tip && (!v || v.phase === 'setup' || v.phase === 'intro')) useApp.getState().setTip(null); }, [tip, v]);

  useEffect(() => {
    if (!tip) return;
    const born = Date.now();
    const on = (e: Event): void => {
      if (Date.now() - born < 300 || (e.target instanceof Element && e.target.closest('[data-tip]'))) return;
      close(tip);
    };
    document.addEventListener('pointerdown', on, true);
    return () => document.removeEventListener('pointerdown', on, true);
  }, [tip]);

  if (!tip || !v) return null;
  return <Note key={tip} id={tip} W={vp.w} H={vp.h} />;
}

/** `at`: what the arrow points at; `by`: that and the larger thing it belongs to. */
interface Spots { at: Box; by: Box; rings: Box[]; clear: Box[]; prefer: TipSide }

function Note({ id, W, H }: { id: TipId; W: number; H: number }): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  const [spots, setSpots] = useState<Spots | null>(null);
  // things may still settle for a moment: look again while the note stands
  useLayoutEffect(() => {
    const read = (): void => {
      const s = useApp.getState(); const v = drawnView(s);
      if (!v) return;
      const spot = tipSpot(id, v, v.yourTurn && s.queue.length === 0 ? guideOf(v) : null, forecastOf(v), s.queue[0] ?? null);
      const boxes = (list: string[]): Box[] => list.map(boxAt).filter((b): b is Box => b !== null);
      const [at] = boxes(spot.ids);
      if (!at) return;
      const next: Spots = { at, by: boxes(spot.beside).reduce(union, at), rings: [at, ...boxes(spot.ring)], clear: boxes(spot.clear), prefer: spot.prefer };
      setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    read();
    const timer = setInterval(read, 200);
    return () => clearInterval(timer);
  }, [id, W, H]);
  useLayoutEffect(() => { const n = ref.current?.offsetHeight ?? 0; if (n !== h) setH(n); });

  const spot = spots && h > 0 ? placeTip(spots.by, spots.clear, h, H, spots.prefer) : null;
  const width = Math.min(W - 12, 348);
  const left = Math.round((W - width) / 2);
  const arrow = spots ? Math.max(20, Math.min(width - 20, spots.at.x + spots.at.w / 2 - left)) : 0;
  // when the note cannot stand right beside its place, a stem leads there
  const gap = spot && spots ? (spot.side === 'above' ? spots.at.y - (spot.top + h) : spot.top - (spots.at.y + spots.at.h)) : 0;
  const t = UK.tips[id];
  return (
    <div className="tip-layer">
      {spots?.rings.map((b, i) => { const r = ringBox(b, W, H); return <div key={i} className="tip-ring" style={{ left: r.x, top: r.y, width: r.w, height: r.h }} />; })}
      {spot && spots && gap > 16 ? <div className={'tip-stem ' + spot.side} style={{ left: left + arrow - 2, top: spot.side === 'above' ? spot.top + h : spots.at.y + spots.at.h + 6, height: gap - 6 }} /> : null}
      <div className={'tip ' + (spot?.side ?? '')} ref={ref} data-tip="" data-testid={`tip-${id}`} role="dialog" aria-label={t.h} style={{ top: spot?.top ?? 0, left, width, visibility: spot ? undefined : 'hidden', ['--arrow' as string]: `${arrow}px` }}>
        <h3>{t.h}</h3>
        <p>{t.p}</p>
        <div className="tip-row">
          <button type="button" className="tip-off" data-testid="btn-tips-off" onClick={() => close(id, true)}>{UK.tipsOff}</button>
          <button type="button" className="tip-ok" data-testid="btn-tip-ok" onClick={() => close(id)}>{UK.btnGotIt}</button>
        </div>
      </div>
    </div>
  );
}
