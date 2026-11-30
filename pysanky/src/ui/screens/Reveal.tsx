// The staged reveal at the end of the game (docs/PLAN.md 12), drawn from `frameAt(script, t)`.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { PatronFace } from '../../art/PatronFace';
import { UK } from '../../content/uk';
import { frameAt, revealScript } from '../../game/reveal';
import { revealControl } from '../../game/revealControl';
import { vibrate } from '../../platform';
import type { GameView, Seat } from '../../shared/types';
import { EggGrid, loserLine, Visitors, winnerLine } from './parts';

export function Reveal({ v, names, hotseat, onDone }: { v: GameView; names: readonly (string | null)[]; hotseat: boolean; onDone: () => void }): ReactElement {
  const result = v.result!;
  const script = useMemo(() => revealScript(v), [v]);
  const [t, setT] = useState(0);
  const done = useRef(false);
  const finish = (): void => { if (done.current) return; done.current = true; onDone(); };

  useEffect(() => {
    vibrate(60);
    const t0 = performance.now();
    const id = setInterval(() => {
      const el = performance.now() - t0;
      setT(el);
      if (el >= script.totalMs) finish();
    }, 40);
    revealControl.set(finish);
    return () => { clearInterval(id); revealControl.set(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script]);

  const f = frameAt(script, t);
  const winnerPhone = !hotseat && result.winner === v.you;
  const buzzed = useRef(false);
  useEffect(() => { if (f.totals && !buzzed.current) { buzzed.current = true; if (winnerPhone) vibrate([40, 60, 40]); } }, [f.totals, winnerPhone]);

  const seats: Seat[] = [0, 1];
  const title = f.step === 'cards' ? UK.revealCards : f.step === 'patrons' ? UK.revealPatrons : UK.revealTotal;
  const sub = f.totals ? loserLine(v, hotseat) : null;
  return (
    <div className={'reveal step-' + f.step} data-testid="reveal" onClick={finish}>
      <div className="reveal-edge top embroidery" aria-hidden="true" />
      <div className="reveal-edge bottom embroidery" aria-hidden="true" />
      <button type="button" className="btn btn-ghost reveal-skip" data-testid="btn-skip" onClick={(e) => { e.stopPropagation(); finish(); }}>{UK.revealSkip}</button>
      {f.step === 'close' ? (
        <div className="reveal-close" data-testid="reveal-close"><h2>{UK.revealClose}</h2><p>{UK.revealCloseSub}</p></div>
      ) : (
        <div className="reveal-stage">
          <h2 className={'reveal-title' + (f.totals ? ' win-line' : '')} data-testid="reveal-title">{f.totals ? winnerLine(v, names, hotseat) : title}</h2>
          <p className="reveal-sub">{sub ?? ' '}</p>
          <div className="reveal-cols">
            {seats.map((s) => {
              const won = f.totals && result.winner === s;
              const none = f.step === 'patrons' && script.noPatrons;
              return (
                <section key={s} className={'reveal-col' + (won ? ' win' : '')} data-testid={`reveal-col-${s}`}>
                  <h3 className="rc-name">{names[s]}</h3>
                  <p className="rc-title">{f.totals ? UK.masterTitles[result.titles[s]] : ' '}</p>
                  <EggGrid cards={f.dropped[s].map((d) => d.card)} size={30} />
                  <div className="rc-visitors">
                    {f.arrived[s].length ? <Visitors ids={f.arrived[s].map((w) => w.patron)} size={36} className="pop" /> : none || (f.totals && v.players[s].patrons.length === 0) ? <p className="rc-none">{UK.revealNoPatrons}</p> : null}
                  </div>
                  <p className={'rc-total' + (f.totals ? ' pop' : '')} data-testid={`reveal-total-${s}`}>{f.totals ? result.scores[s].points : f.renown[s]}</p>
                </section>
              );
            })}
            {f.walking ? <span key={f.walking.walk.patron} className={'walker to-' + f.walking.walk.seat} aria-hidden="true"><PatronFace id={f.walking.walk.patron} size={40} /></span> : null}
          </div>
        </div>
      )}
    </div>
  );
}
