import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { tileOf } from '../../content/tiles';
import { gridOf } from '../../engine/land';
import { leaveGame, partnerSeat, send } from '../../game/sessionHost';
import type { GameView, RevealStep, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { Board, reducedMotion } from '../board/Board';
import { cellKey, landWindow } from '../board/window';
import { Frame } from '../components/Frame';
import { SeatChip } from '../components/SeatChip';
import { endReveal, revealDue, setActiveReveal } from '../reveal/revealFlow';
import { finalFrame, regionEdges, revealFrame, totalMs } from '../reveal/revealFrame';

const BoardMemo = memo(Board);
const SEAT_COLOR = ['#f2a24a', '#b295ff'] as const;

function captionOf(v: GameView, step: RevealStep): string {
  const r = v.result!;
  if (step.k === 'region') {
    const reg = r.regions[step.seat][step.region];
    return fmt(UK.revealRegion, { terrain: UK.terrains[reg.terrain], size: reg.size, wisps: reg.wisps, points: reg.points });
  }
  if (step.k === 'bonus') return fmt(UK.revealBonus, { bonus: UK.bonuses[step.bonus], points: step.points });
  return fmt(UK.revealHead, { points: step.points });
}

interface Focus { seat: Seat; region: number }

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const result = v.result!;
  const me = v.seat;
  const other = partnerSeat(snap);
  const hotseat = snap.mode === 'hotseat';
  const names = snap.names;
  const order: [Seat, Seat] = [me, other];
  const steps = result.steps;
  const total = useMemo(() => totalMs(steps), [steps]);

  // the reveal plays only for a client that saw play -> done; otherwise the final table shows at once
  const [t0, setT0] = useState<number | null>(() => (revealDue(v.game) && !reducedMotion() ? performance.now() : null));
  const [elapsed, setElapsed] = useState(0);
  const [focus, setFocus] = useState<Focus | null>(null);
  const playing = t0 !== null && elapsed < total;

  useEffect(() => { if (revealDue(v.game) && reducedMotion()) endReveal(v.game); }, [v.game]);
  useEffect(() => {
    if (t0 === null) return;
    let raf = 0;
    const tick = (): void => {
      const e = performance.now() - t0;
      setElapsed(e);
      if (e < total) raf = requestAnimationFrame(tick);
      else endReveal(v.game);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [t0, total, v.game]);

  const frame = useMemo(() => (t0 === null ? finalFrame(steps) : revealFrame(steps, elapsed)), [t0, steps, elapsed]);
  const skip = useCallback(() => { setT0(null); endReveal(v.game); }, [v.game]);
  const replay = useCallback(() => { setFocus(null); setElapsed(0); setT0(performance.now()); }, []);
  const frameIndex = useRef(frame.index);
  frameIndex.current = t0 === null ? steps.length : frame.index;
  useEffect(() => {
    setActiveReveal({ step: () => frameIndex.current, skip, replay });
    return () => setActiveReveal(null);
  }, [skip, replay]);

  const done = frame.finished;
  const step = frame.index >= 0 && frame.index < steps.length ? steps[frame.index] : null;

  const grids = useMemo(() => order.map((s) => gridOf(v.lands[s], tileOf)), [v.lands, me]);   // eslint-disable-line react-hooks/exhaustive-deps
  const wins = useMemo(() => grids.map((g) => landWindow(g, v.rules.size)), [grids, v.rules.size]);

  // what is lit on each land: the region of the current step, or the focused region after the reveal
  const lightOf = (s: Seat): { lit: Set<string> | null; outline: { edges: [number, number, number, number][]; color: string } | null; hut: boolean; land: string | null } => {
    const none = { lit: null, outline: null, hut: false, land: null };
    let st: { seat: Seat; region?: number; k: string } | null = null;
    if (step) st = { seat: step.seat, region: step.k === 'region' ? step.region : undefined, k: step.k };
    else if (done && focus) st = { seat: focus.seat, region: focus.region, k: 'region' };
    if (!st) return none;
    if (st.k === 'region' && st.region !== undefined) {
      const reg = result.regions[st.seat][st.region];
      // both lands dim; only the owner's land has a lit region
      if (s !== st.seat) return { lit: new Set<string>(), outline: null, hut: false, land: null };
      return { lit: new Set(reg.cells.map(([x, y]) => cellKey(x, y))), outline: { edges: regionEdges(reg.cells), color: SEAT_COLOR[st.seat] }, hut: false, land: null };
    }
    if (st.k === 'bonus' && step && step.k === 'bonus') {
      if (s !== step.seat) return { lit: new Set<string>(), outline: null, hut: false, land: null };
      return step.bonus === 'cosy' ? { lit: new Set<string>(), outline: null, hut: true, land: null } : { lit: null, outline: null, hut: false, land: SEAT_COLOR[s] };
    }
    if (st.k === 'head' && step && step.k === 'head') {
      return s === step.seat ? { lit: new Set<string>(), outline: null, hut: true, land: null } : { lit: new Set<string>(), outline: null, hut: false, land: null };
    }
    return none;
  };

  const running = done ? result.totals : frame.running;
  const winner = result.winner;
  const banner = winner === null ? UK.resultDraw
    : hotseat ? fmt(UK.resultWinHotseat, { name: names[winner] ?? '' })
      : winner === me ? UK.resultWinYou : fmt(UK.resultWinPartner, { name: names[winner] ?? '' });

  const lines = (s: Seat): { r: number; text: string; points: number }[] =>
    result.regions[s].map((reg, r) => ({ r, reg })).filter((x) => x.reg.points > 0).sort((a, b) => b.reg.points - a.reg.points)
      .map(({ r, reg }) => ({ r, text: fmt(UK.resultRegionLine, { terrain: UK.terrains[reg.terrain], size: reg.size, wisps: reg.wisps }), points: reg.points }));

  const bonusRows = (['cosy', 'frugal'] as const).filter((b) => result.bonuses[0][b] > 0 || result.bonuses[1][b] > 0);
  const headRow = result.headStart[0] > 0 || result.headStart[1] > 0;
  const votedMe = v.again[me], votedOther = v.again[other];
  const cols = order;

  const land = (s: Seat, i: number): ReactElement => {
    const L = lightOf(s);
    return (
      <div className="reveal-land" key={s} data-testid={`reveal-land-${s}`}>
        <BoardMemo placed={v.lands[s]} win={wins[i]} allowed={null} lit={L.lit} outline={L.outline} hutGlow={L.hut} landGlow={L.land} className="small-board" testId={`reveal-board-${s}`}
          label={names[s] ?? ''} />
      </div>
    );
  };

  return (
    <Frame testId="result-screen">
      <h1 className="reveal-title" data-testid="reveal-title">{UK.revealTitle}</h1>
      <div className="reveal-names">
        {cols.map((s) => (
          <div className={`reveal-who seat-${s}`} key={s}><SeatChip seat={s} name={names[s]} /><span className="who-name">{names[s]}</span><b className="counter" data-testid={`counter-${s}`}>{running[s]}</b></div>
        ))}
      </div>
      <div className="reveal-lands">{cols.map((s, i) => land(s, i))}</div>
      <div className="reveal-caption" data-testid="reveal-caption" aria-live="polite">{step ? captionOf(v, step) : ''}</div>
      {playing ? <button type="button" className="btn" data-testid="btn-skip" onClick={skip}>{UK.btnSkip}</button> : null}
      {done ? (
        <section className="final" data-testid="final-table">
          <div className="banner-win" data-testid="winner-banner"><h2>{banner}</h2><span className="final-score">{fmt(UK.resultScore, { a: result.totals[me], b: result.totals[other] })}</span></div>
          {result.decidedBy !== 'score' ? <p className="decided">{UK.decidedBy[result.decidedBy]}</p> : null}
          <div className="table" role="table">
            <div className="trow thead"><span>{UK.resultRegions}</span>{cols.map((s) => <span key={s} className="num">{names[s]}</span>)}</div>
            {cols.flatMap((s) => lines(s).map((l) => (
              <button type="button" key={`${s}-${l.r}`} className={`trow line${focus && focus.seat === s && focus.region === l.r ? ' on' : ''}`} data-testid={`line-${s}-${l.r}`}
                onClick={() => setFocus(focus && focus.seat === s && focus.region === l.r ? null : { seat: s, region: l.r })}>
                <span className="lbl"><SeatChip seat={s} name={names[s]} />{l.text}</span>
                {cols.map((c) => <span key={c} className="num">{c === s ? l.points : ''}</span>)}
              </button>
            )))}
            {bonusRows.length || headRow ? <div className="trow thead"><span>{UK.resultBonuses}</span><span /><span /></div> : null}
            {bonusRows.map((b) => (
              <div className="trow" key={b}><span className="lbl">{UK.bonuses[b]}</span>{cols.map((s) => <span key={s} className="num">{result.bonuses[s][b] > 0 ? `+${result.bonuses[s][b]}` : ''}</span>)}</div>
            ))}
            {headRow ? <div className="trow"><span className="lbl">{UK.headStart}</span>{cols.map((s) => <span key={s} className="num">{result.headStart[s] > 0 ? `+${result.headStart[s]}` : ''}</span>)}</div> : null}
            <div className="trow total"><span className="lbl">{UK.resultTotal}</span>{cols.map((s) => <span key={s} className="num" data-testid={`total-${s}`}>{result.totals[s]}</span>)}</div>
          </div>
          <p className="muted small">{fmt(UK.minutesLine, { n: result.minutes })}</p>
          <button type="button" className="btn small" data-testid="btn-replay" onClick={replay}>{UK.btnReplayReveal}</button>
          <button type="button" className={`btn primary${votedMe ? ' on' : ''}`} data-testid="btn-again" onClick={() => send({ t: 'again', on: !votedMe })}>{UK.btnAgain}</button>
          <p className="ready-line">{votedMe && !votedOther ? UK.againYou : votedOther && !votedMe ? fmt(UK.againPartner, { name: names[other] ?? '' }) : ''}</p>
          <button type="button" className="btn" data-testid="btn-title" onClick={leaveGame}>{UK.btnToTitle}</button>
        </section>
      ) : null}
    </Frame>
  );
}
