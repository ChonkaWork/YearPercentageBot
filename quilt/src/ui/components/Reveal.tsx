// The staged reveal (docs/PLAN.md 10), drawn from `frameAt(script, t)`.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { frameAt, revealScript } from '../../game/reveal';
import { revealControl } from '../../game/revealControl';
import { vibrate } from '../../platform';
import type { Cell, GameView, Seat } from '../../shared/types';
import { Cat, Moth, Rooster } from './Icons';
import { Quilt } from './Quilt';

export function holesOf(rows: readonly number[]): Cell[] {
  const out: Cell[] = [];
  rows.forEach((r, y) => { for (let x = 0; x < 8; x++) if (((r >> x) & 1) === 0) out.push([x, y]); });
  return out;
}

export function winnerLine(v: GameView, names: readonly (string | null)[], hotseat: boolean): string {
  const r = v.result!;
  const name = names[r.winner] ?? '';
  if (r.decidedBy === 'tie') return fmt(UK.revealTie, { name });
  return !hotseat && r.winner === v.you ? UK.revealWinnerYou : fmt(UK.revealWinner, { name });
}

export function Reveal({ v, names, hotseat, onDone }: { v: GameView; names: readonly (string | null)[]; hotseat: boolean; onDone: () => void }): ReactElement {
  const result = v.result!;
  const holes = useMemo(() => [holesOf(v.players[0].rows), holesOf(v.players[1].rows)] as const, [v]);
  const script = useMemo(() => revealScript(result, holes, v.cat), [result, holes, v.cat]);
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
  const prevTotals = useRef(false);
  useEffect(() => { if (f.totals && !prevTotals.current) { prevTotals.current = true; vibrate(winnerPhone ? [40, 60, 40] : 0); } }, [f.totals, winnerPhone]);

  const seats: Seat[] = [0, 1];
  const running = (s: Seat): number => {
    const sc = result.scores[s];
    if (f.totals) return sc.total;
    const base = Math.round(sc.thread * f.threadK);
    return base - (f.step === 'rooster' || f.step === 'quilts' ? 0 : f.bitten[s] * 2) + (f.catLanded && v.cat === s ? 6 : 0);
  };

  return (
    <div className="reveal" data-testid="reveal" onClick={finish}>
      <button type="button" className="btn btn-ghost reveal-skip" data-testid="btn-skip" onClick={(e) => { e.stopPropagation(); finish(); }}>{UK.revealSkip}</button>
      {f.step === 'rooster' ? (
        <div className="reveal-rooster"><Rooster size={96} className="rooster-rise" /><h2>{UK.revealRooster}</h2><p>{UK.revealRoosterSub}</p></div>
      ) : (
        <div className="reveal-stage">
          <h2 className="reveal-title">{f.totals ? winnerLine(v, names, hotseat) : f.step === 'quilts' ? UK.revealThread : f.step === 'moth' ? (holes[0].length + holes[1].length === 0 ? UK.revealMothNone : UK.revealMoth) : f.step === 'cat' ? (v.cat === null ? UK.revealCatNobody : UK.revealCat) : UK.revealTotal}</h2>
          <div className="reveal-quilts">
            {seats.map((s) => (
              <div key={s} className={'reveal-q' + (f.totals && result.winner === s ? ' win' : '')} data-testid={`reveal-q-${s}`}>
                <span className="rq-name">{names[s]}</span>
                <Quilt rows={v.players[s].rows} placed={v.players[s].placed} cell={18} bites={f.mothIn ? holes[s].slice(0, f.bitten[s]) : undefined} />
                <span className={'rq-total' + (f.totals ? ' pop' : '')} data-testid={`reveal-total-${s}`}>{running(s)}</span>
                {f.mothIn && f.step !== 'quilts' ? <span className="rq-line">{holes[s].length === 0 ? UK.revealMothNone : fmt(UK.revealMothLine, { holes: holes[s].length, n: holes[s].length * 2 })}</span> : null}
                {f.catLanded && v.cat === s ? <Cat size={34} className="cat-on" /> : null}
                {f.totals ? <span className="rq-title">{UK.quiltTitles[result.titles[s]]}</span> : null}
              </div>
            ))}
          </div>
          {f.mothIn && f.step === 'moth' ? <Moth size={44} className="moth-fly" /> : null}
          {f.step === 'cat' || f.step === 'total' ? (v.cat === null && f.catLanded ? <Cat size={40} className="cat-mid" /> : f.catK < 1 && v.cat !== null ? <Cat size={40} className="cat-walk" style={{ left: `${-10 + f.catK * 60}%` }} /> : null) : null}
        </div>
      )}
    </div>
  );
}
