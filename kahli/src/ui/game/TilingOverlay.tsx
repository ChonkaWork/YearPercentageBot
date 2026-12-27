// The end of a round, step by step (docs/PLAN.md 6): a full-screen layer over the table that tiles my stove, then the opponent's, saying
// every point in words while the neighbours it counts are outlined. Skippable at any moment. In the free stove it stops at the shelf
// that waits for a column and shows the chooser (5.3). Mounted by GameScreen and by ResultScreen (the last round ends in `done`).
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { Tile } from '../../art/Tile';
import { UK, fmt } from '../../content/uk';
import { vibrate, reducedMotion } from '../../platform';
import { useViewport } from '../../platform/useViewport';
import {
  OPEN_DELAY_MS, applyStep, boardTitle, boardsBefore, captionOf, stepKey, stepMs, type CaptionCtx, type TilingStep,
} from '../../game/tiling';
import { closeTiling, currentIndex, installTiling, isComplete, markPlayed, skipTiling, startBoards, syncFromLive, mySeats } from '../../game/tilingControl';
import type { Board, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { BoardView } from './BoardView';
import { PlaceChooser } from './PlaceChooser';
import { TipLayer } from './Tip';

installTiling();

interface Rect { x: number; y: number; w: number; h: number }
interface Geo { shelves: Rect[][]; cells: Rect[][]; floor: Rect[] }

/** Where the parts of a BoardView are, relative to its stage (measured, so the overlay does not depend on the board's own arithmetic). */
function measure(stage: HTMLElement): Geo | null {
  const o = stage.getBoundingClientRect();
  const rel = (el: Element): Rect => { const r = el.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
  const rows = Array.from(stage.querySelectorAll('.bv-rows > .bv-row'));
  if (rows.length < 5) return null;
  return {
    shelves: rows.map((r) => Array.from(r.querySelectorAll('.bv-sock')).map(rel)),
    cells: rows.map((r) => Array.from(r.querySelectorAll('.bv-stove-row > *')).map((c) => rel(c.querySelector('.bv-cell-in') ?? c))),
    floor: Array.from(stage.querySelectorAll('.bv-floor-slots .bv-sock')).map(rel),
  };
}

/** The sizes of the overlay's board from the screen: the biggest cell that keeps both halves of the board on the screen. */
export function boardSizes(w: number, h: number): { cell: number; pitch: number } {
  const byW = Math.floor((Math.min(w, 520) - 16 - 14) / 10) - 2;      // the same width rule as the game screen's board
  const byH = Math.floor((h - 300) / 6) - 5;
  const cell = Math.max(22, Math.min(34, byW, byH));
  return { cell, pitch: Math.max(cell + 6, 44) };   // rows are tap targets in the free-stove chooser: 44 px
}

/** A number that counts from `from` to `to` over `ms` (after `delay`); at once under reduced motion. */
function useCount(from: number, to: number, delay: number, ms: number): number {
  const [v, setV] = useState(reducedMotion() || from === to ? to : from);
  useEffect(() => {
    if (reducedMotion() || from === to) { setV(to); return; }
    setV(from);
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (now: number): void => {
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      setV(Math.round(from + (to - from) * k));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, delay, ms]);
  return v;
}

/** The run of set tiles through (row, col) on a wall: the cells of its row and of its column. */
function runs(wall: Board['wall'], row: number, col: number): { h: [number, number]; v: [number, number] } {
  let c0 = col, c1 = col, r0 = row, r1 = row;
  while (c0 > 0 && wall[row][c0 - 1] !== null) c0--;
  while (c1 < 4 && wall[row][c1 + 1] !== null) c1++;
  while (r0 > 0 && wall[r0 - 1][col] !== null) r0--;
  while (r1 < 4 && wall[r1 + 1][col] !== null) r1++;
  return { h: [c0, c1], v: [r0, r1] };
}

const box = (a: Rect, b: Rect, pad = 3): React.CSSProperties => {
  const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y), x1 = Math.max(a.x + a.w, b.x + b.w), y1 = Math.max(a.y + a.h, b.y + b.h);
  return { left: x0 - pad, top: y0 - pad, width: x1 - x0 + 2 * pad, height: y1 - y0 + 2 * pad };
};

/** One step on its stage: the board before it, then after it, with the extras drawn in a layer over the board. */
function StepStage({ step, before, free, cell, pitch, ctx }: { step: TilingStep; before: Board; free: boolean; cell: number; pitch: number; ctx: CaptionCtx }): ReactElement {
  const still = reducedMotion();
  const after = applyStep(before, step);
  const [swapped, setSwapped] = useState(still);
  const stage = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [gone, setGone] = useState<{ color: Board['shelves'][0]['color']; rect: Rect }[]>([]);
  useEffect(() => {
    if (still) return;
    const swapAt = step.k === 'tile' ? 260 : step.k === 'dump' ? 380 : step.k === 'floor' ? Math.round(stepMs(step) * 0.8) : 0;
    if (!swapAt) return;
    const id = setTimeout(() => setSwapped(true), swapAt);
    return () => clearTimeout(id);
  }, [step, still]);
  useLayoutEffect(() => {
    if (!stage.current) return;
    const g = measure(stage.current);
    setGeo(g);
    if (g && step.k === 'tile') {
      const sh = before.shelves[step.entry.row];
      const socks = g.shelves[step.entry.row];
      const cap = socks.length;
      const lastIdx = cap - 1;
      setGone(socks.map((rect, i) => ({ color: sh.color, rect, i })).filter((x) => x.i >= cap - sh.n && x.i !== lastIdx).map(({ color, rect }) => ({ color, rect })));
    }
  }, [cell, pitch, step]);

  const shown = swapped ? after : before;
  const row = step.k === 'tile' || step.k === 'dump' ? step.entry.row : null;
  let layer: ReactElement | null = null;
  if (geo) {
    if (step.k === 'tile') {
      const e = step.entry;
      const target = geo.cells[e.row][e.col];
      const from = geo.shelves[e.row][geo.shelves[e.row].length - 1];
      const { h, v } = runs(after.wall, e.row, e.col);
      layer = (
        <div className="tl-layer" aria-hidden="true">
          {!still && !swapped ? (
            <span className="tl-fly" style={{ left: from.x, top: from.y, width: from.w, height: from.h, ['--dx' as string]: `${target.x - from.x}px`, ['--dy' as string]: `${target.y - from.y}px` }}>
              <Tile kind={e.color} size={cell} seed={e.row * 5 + e.col} />
            </span>
          ) : null}
          {!still && swapped ? gone.map((g, i) => g.color ? (
            <span key={i} className="tl-slide" style={{ left: g.rect.x, top: g.rect.y, width: g.rect.w, height: g.rect.h, animationDelay: `${i * 40}ms` }}><Tile kind={g.color} size={cell} seed={i} /></span>
          ) : null) : null}
          {swapped ? (
            <>
              {e.h > 1 ? <span className="tl-run tl-run-h" style={box(geo.cells[e.row][h[0]], geo.cells[e.row][h[1]])}><b className="tl-run-n">{e.h}</b></span> : null}
              {e.v > 1 ? <span className="tl-run tl-run-v" style={box(geo.cells[v[0]][e.col], geo.cells[v[1]][e.col])}><b className="tl-run-n">{e.v}</b></span> : null}
              <span className="tl-glaze" style={{ left: target.x, top: target.y, width: target.w, height: target.h }} />
              <span className="tl-plus" style={{ left: target.x + target.w / 2, top: target.y }}>+{e.points}</span>
            </>
          ) : null}
        </div>
      );
    } else if (step.k === 'floor' && step.entry) {
      layer = (
        <div className="tl-layer" aria-hidden="true">
          {step.slots.map((_, i) => geo.floor[i] ? (
            <span key={i} className="tl-ring" style={{ left: geo.floor[i].x - 2, top: geo.floor[i].y - 2, width: geo.floor[i].w + 4, height: geo.floor[i].h + 4, animationDelay: still ? '0ms' : `${80 + i * Math.round(620 / Math.max(1, step.slots.length))}ms` }} />
          ) : null)}
        </div>
      );
    } else if (step.k === 'dump') {
      const n0 = before.floor.length;
      layer = (
        <div className="tl-layer" aria-hidden="true">
          {swapped ? after.floor.slice(n0).map((_, i) => geo.floor[n0 + i] ? (
            <span key={i} className="tl-ring" style={{ left: geo.floor[n0 + i].x - 2, top: geo.floor[n0 + i].y - 2, width: geo.floor[n0 + i].w + 4, height: geo.floor[n0 + i].h + 4 }} />
          ) : null) : null}
        </div>
      );
    }
  }
  void ctx;
  return (
    <div className="tl-stage" ref={stage}>
      <BoardView board={shown} free={free} cell={cell} pitch={pitch} readOnly litShelves={row !== null && !swapped ? [row] : undefined}
        pulseCell={step.k === 'tile' && !swapped ? { row: step.entry.row, col: step.entry.col } : null} />
      {layer}
    </div>
  );
}

export function TilingOverlay(): ReactElement | null {
  const t = useApp((s) => s.tiling);
  const tip = useApp((s) => s.tip);
  const snap = useApp((s) => s.snap);
  const pushToast = useApp((s) => s.pushToast);
  const vp = useViewport();
  const [armed, setArmed] = useState(false);
  const live = snap.view;
  const t0 = t ? t.t0 : -1;
  // a view that waits for a column with no playback behind it (a reload): show the choice
  useEffect(() => { if (!t) syncFromLive(snap); }, [t, snap]);
  // the overlay opens a moment after the last pick, so that its tiles can land
  useEffect(() => {
    if (t0 < 0) { setArmed(false); return; }
    const wait = Math.max(0, OPEN_DELAY_MS - (Date.now() - t0));
    if (wait === 0) { setArmed(true); return; }
    const id = setTimeout(() => setArmed(true), wait);
    return () => clearTimeout(id);
  }, [t0]);

  const idx = t ? currentIndex(t) : -1;
  const step = t && idx >= 0 ? t.script[idx] : null;
  const key = step ? stepKey(step) : '';
  const stepRef = useRef<string>('');

  // the time of a step; paused while a hint is open
  const remaining = useRef(0);
  useEffect(() => {
    if (!armed || !step || step.k === 'choose') return;
    if (stepRef.current !== key) { stepRef.current = key; remaining.current = stepMs(step); }
    if (tip) return;
    const t0 = Date.now();
    const id = setTimeout(() => markPlayed(key), remaining.current);
    return () => { clearTimeout(id); remaining.current = Math.max(0, remaining.current - (Date.now() - t0)); };
  }, [armed, key, tip]);   // eslint-disable-line react-hooks/exhaustive-deps

  // the next round starts: say who opens, over the refilled table
  useEffect(() => {
    if (armed && step?.k === 'next') {
      const mine = !(snap.mode === 'hotseat') && step.first === (live?.you ?? 0);
      pushToast(mine ? fmt(UK.tilingNextRoundYou, { n: step.round }) : fmt(UK.tilingNextRound, { n: step.round, name: snap.names[step.first] ?? '' }));
    }
  }, [armed, key]);   // eslint-disable-line react-hooks/exhaustive-deps
  // the tile that completes a row ends the game: say so when the overlay reaches it (docs/PLAN.md 9.3)
  useEffect(() => {
    if (armed && step?.k === 'tile' && t) {
      const e = step.entry;
      const next = t.view.log.find((x) => x.seq === e.seq + 1);
      if (next?.k === 'last') {
        const mine = snap.mode !== 'hotseat' && next.seat === (live?.you ?? 0);
        pushToast(mine ? UK.toastLastRoundYou : fmt(UK.toastLastRound, { name: snap.names[next.seat] ?? '' }));
        vibrate(40);
      }
    }
  }, [armed, key]);   // eslint-disable-line react-hooks/exhaustive-deps

  // everything has been shown and nobody waits for a column: close
  useEffect(() => {
    if (t && armed && idx < 0 && isComplete(t)) closeTiling();
  }, [t, armed, idx]);
  useEffect(() => { if (t && idx < 0 && !isComplete(t) && t.script.length === 0) closeTiling(); }, [t, idx]);

  if (!t || !armed || !step || !live) return null;
  const names = snap.names;
  const shared = snap.mode === 'hotseat';
  const viewer: Seat = live.you;
  const ctx: CaptionCtx = { names, viewer, shared };
  const seat: Seat = 'seat' in step ? step.seat : viewer;
  const start = startBoards(t);
  const boards = t.base ? boardsBefore(start, t.script, idx) : [live.players[0], live.players[1]] as [Board, Board];
  const before = boards[seat];
  const after = applyStep(before, step);
  const cap = captionOf(step, ctx);
  const { cell, pitch } = boardSizes(vp.w, vp.h);
  const choosing = step.k === 'choose' && mySeats(snap.mode, live).includes(step.seat);
  const waiting = step.k === 'choose' && !choosing;
  const nextStep = step.k === 'next';

  const score = <ScoreLine key={`score-${key}`} step={step} before={before} after={after} />;
  const caption = (
    <div className="tl-caption" data-testid="tiling-caption" role="status" onClick={() => skipTiling()}>
      {cap.lines.map((l, i) => <p key={`${key}-${i}`} className="tl-line" style={{ animationDelay: i === 1 && step.k === 'tile' ? '250ms' : undefined }}>{l}</p>)}
      {cap.gold ? <p className="tl-line tl-gold">{cap.gold}</p> : null}
    </div>
  );

  return (
    <div className={'tl' + (nextStep ? ' tl-leave' : '')} data-testid="tiling-overlay">
      <h2 className="tl-title">{fmt(UK.tilingTitle, { n: t.round })}</h2>
      <p className="tl-seat">{boardTitle(seat, ctx)}</p>
      {choosing && step.k === 'choose' ? (
        <PlaceChooser key={`pc-${key}`} seat={step.seat} req={step.req} board={before} free={live.free} cell={cell} pitch={pitch}>
          {caption}
          {score}
        </PlaceChooser>
      ) : (
        <>
          {nextStep ? <div className="tl-stage tl-stage-quiet"><BoardView board={before} free={live.free} cell={cell} pitch={pitch} readOnly /></div>
            : <StepStage key={`stage-${key}`} step={step} before={before} free={live.free} cell={cell} pitch={pitch} ctx={ctx} />}
          {caption}
          {score}
          <div className="tl-foot">
            {waiting ? null : <button type="button" className="btn tl-skip" data-testid="btn-skip" onClick={() => skipTiling()}>{UK.tilingSkip}</button>}
          </div>
        </>
      )}
      <TipLayer />
    </div>
  );
}

/** «12 → 16»: the score of the board on show, counting to the new number while its step plays. */
function ScoreLine({ step, before, after }: { step: TilingStep; before: Board; after: Board }): ReactElement {
  const from = step.k === 'tile' || step.k === 'floor' ? step.before : before.score;
  const shown = useCount(from, after.score, step.k === 'floor' ? 300 : 260, 400);
  const changes = from !== after.score && (step.k === 'tile' || step.k === 'floor');
  return (
    <p className={'tl-score' + (changes && after.score < from ? ' down' : '')} data-testid="tiling-score">
      {changes ? fmt(UK.tilingScore, { before: from, after: shown }) : after.score}
    </p>
  );
}
