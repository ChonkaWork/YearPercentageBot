// The staged reveal (docs/PLAN.md 12): both finished stoves, then the bonuses one by one (rows, columns, kinds), the totals and the winner.
// A tap anywhere or `btn-skip` jumps to the table. The picture at time t is `revealFrame` (pure, tested); this only drives the clock.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { UK } from '../../content/uk';
import { revealFrame, revealScript } from '../../game/reveal';
import { vibrate } from '../../platform';
import { useViewport } from '../../platform/useViewport';
import type { GameView, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { StoveMini } from './StoveMini';

export function Reveal({ v, onDone }: { v: GameView; onDone: () => void }): ReactElement {
  const names = useApp((s) => s.snap.names);
  const mode = useApp((s) => s.snap.mode);
  const vp = useViewport();
  const shared = mode === 'hotseat';
  const script = useMemo(() => revealScript(v, { names, viewer: v.you, shared }), [v, names, shared]);
  const [t, setT] = useState(0);
  useEffect(() => {
    vibrate(60);
    const t0 = performance.now();
    let raf = 0;
    let buzzed = false;
    const tick = (now: number): void => {
      const el = now - t0;
      setT(el);
      if (!buzzed && el >= (script.events.find((e) => e.k === 'total')?.at ?? 1e9)) {
        buzzed = true;
        if (script.winner !== null && script.winner === v.you && !shared) vibrate([60, 70, 60]);
      }
      if (el >= script.ms) { onDone(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [script]);   // eslint-disable-line react-hooks/exhaustive-deps
  const f = revealFrame(script, t);
  const cell = Math.max(20, Math.min(30, Math.floor((Math.min(vp.w, 520) - 24 - 16 - 24) / 10)));
  const order: Seat[] = [v.you, v.you === 0 ? 1 : 0];
  return (
    <main className="screen reveal" data-testid="reveal-screen" onClick={onDone}>
      <h1 className="rv-title">{UK.revealClose}</h1>
      <p className="rv-sub">{script.stuck ? UK.revealStuck : UK.revealCloseSub}</p>
      <div className="rv-stoves">
        {order.map((seat) => (
          <div key={seat} className={'rv-side' + (f.total && script.winner === seat ? ' win' : '')} data-testid={`reveal-side-${seat}`}>
            <p className="rv-name">{names[seat]}</p>
            <p className={'rv-score' + (f.total ? ' pop' : '')} data-testid={`reveal-score-${seat}`}>{f.score[seat]}</p>
            <StoveMini wall={script.seats[seat].wall} free={v.free} cell={cell} rows={f.rows[seat]} cols={f.cols[seat]}
              sweep={f.colorsLit[seat] ? script.seats[seat].colors : []} frame={f.total && script.winner === seat} />
            <p className="rv-text" key={f.text[seat] ?? ''}>{f.text[seat] ?? ''}</p>
          </div>
        ))}
      </div>
      <div className="rv-end" aria-live="polite">
        {f.total ? (
          <>
            <p className="rv-head" data-testid="reveal-headline">{script.headline}</p>
            {script.sub.map((l, i) => <p key={i} className="rv-sub2">{l}</p>)}
          </>
        ) : null}
      </div>
      <button type="button" className="btn rv-skip" data-testid="btn-skip" onClick={(e) => { e.stopPropagation(); onDone(); }}>{UK.revealSkip}</button>
    </main>
  );
}
