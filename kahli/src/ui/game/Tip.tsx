// The first-game hints (docs/PLAN.md 4.3): a small bubble anchored to the zone it talks about, one at a time, each once per device.
// GameScreen and TilingOverlay each render one <TipLayer />. Only one layer works at a time: the one inside the tiling overlay while
// the overlay is up, else the game's. A bubble never blocks input: it ignores touches except on its own two buttons, and any other
// tap dismisses it (and counts as seen).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { RULES } from '../../content/rules';
import { UK, type TipId } from '../../content/uk';
import { debugHooks } from '../../game/debugApi';
import { previewOf } from '../../game/pick';
import { anchorIds, markSeen, TIP_ANCHOR, tipFor, withHintsOn, type OverlayStep } from '../../game/tips';
import { lastRoundToast } from '../../game/toasts';
import { useViewport } from '../../platform/useViewport';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';

// ---- which layer works ------------------------------------------------------------------------------------------------------------
interface Layer { inOverlay: boolean; poke(): void }
const layers = new Set<Layer>();
const activeLayer = (): Layer | null => {
  let game: Layer | null = null;
  for (const l of layers) { if (l.inOverlay) return l; game = l; }
  return game;
};

// ---- the end-of-round playback, read through the store (WS-B's `tiling`), structurally ------------------------------------------------
interface StepLike { k: string; seat?: number; entry?: { seq: number; points?: number; penalty?: number } | null; req?: { row: number }; round?: number }
interface TilingLike { script: StepLike[]; played: string[]; view: GameView }

function keyOf(s: StepLike): string {
  switch (s.k) {
    case 'board': return `board:${s.seat}`;
    case 'tile': case 'dump': return `${s.k}:${s.entry?.seq}`;
    case 'none': case 'floor': return `${s.k}:${s.seat}`;
    case 'choose': return `choose:${s.seat}:${s.req?.row}`;
    case 'next': return `next:${s.round}`;
    default: return s.k;
  }
}

/** The step that is on show: the first one that has not been played. */
function currentStep(t: TilingLike | null): StepLike | null {
  if (!t || !Array.isArray(t.script)) return null;
  return t.script.find((s) => !t.played.includes(keyOf(s))) ?? null;
}

// ---- placement --------------------------------------------------------------------------------------------------------------------
interface Rect { left: number; top: number; width: number; height: number }
interface Spot { top: number; left: number; width: number; arrow: number | null; side: 'above' | 'below' | 'top'; ring: Rect }

function findAnchor(ids: string[]): Rect | null {
  for (const id of ids) {
    const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  return null;
}

export function placeBubble(a: Rect, prefer: 'above' | 'below' | 'top', h: number, vw: number, vh: number): Spot {
  const width = Math.min(vw - 16, 340);
  const left = Math.round((vw - width) / 2);
  const gap = 10;
  const edge = 6;
  const below = a.top + a.height + gap;
  const above = a.top - gap - h;
  const fitsBelow = below + h <= vh - edge;
  const fitsAbove = above >= edge;
  let side: Spot['side'];
  let top: number;
  if (prefer === 'top') { side = 'top'; top = 34; }
  else if ((prefer === 'below' && fitsBelow) || (prefer === 'above' && !fitsAbove && fitsBelow)) { side = 'below'; top = below; }
  else if (fitsAbove) { side = 'above'; top = above; }
  else { side = 'top'; top = 34; }
  top = Math.max(edge, Math.min(top, vh - h - edge));
  const cx = a.left + a.width / 2;
  const arrow = side === 'top' ? null : Math.max(18, Math.min(width - 18, cx - left));
  const pad = 3;
  return { top: Math.round(top), left, width, arrow, side, ring: { left: a.left - pad, top: a.top - pad, width: a.width + 2 * pad, height: a.height + 2 * pad } };
}

const SHOW_DELAY = 380;
const GAP_AFTER = 500;
let quietUntil = 0;                      // after a bubble goes away the next one waits a moment

export function TipLayer(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const sel = useApp((s) => s.sel);
  const hints = useApp((s) => s.hints);
  const debug = useApp((s) => s.debug);
  const forced = useApp((s) => s.hintsForced);
  const sheet = useApp((s) => s.sheet);
  const shellSheet = useApp((s) => s.shellSheet);
  const tiling = useApp((s) => s.tiling) as unknown as TilingLike | null;
  const setTip = useApp((s) => s.setTip);
  const setHints = useApp((s) => s.setHints);
  const vp = useViewport();
  const root = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const [inOverlay, setInOverlay] = useState(false);
  const [mine, setMine] = useState(true);                     // this layer is the one that works
  const [shown, setShown] = useState<TipId | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [h, setH] = useState(130);
  const [tick, setTick] = useState(0);
  const shownAt = useRef(0);
  const shownRef = useRef<TipId | null>(null);
  shownRef.current = shown;

  // register, and find out whether I sit inside the tiling overlay
  useLayoutEffect(() => {
    const layer: Layer = { inOverlay: !!root.current?.closest('[data-testid="tiling-overlay"]'), poke: () => setTick((n) => n + 1) };
    setInOverlay(layer.inOverlay);
    layers.add(layer);
    for (const l of layers) l.poke();
    return () => { layers.delete(layer); for (const l of layers) l.poke(); };
  }, []);
  useEffect(() => { setMine(activeLayer()?.inOverlay === inOverlay); }, [tick, inOverlay]);

  const view = snap.view;
  const step = inOverlay ? currentStep(tiling) : null;
  const overlay: OverlayStep | null = inOverlay ? { k: step?.k ?? 'board', points: step?.entry?.points, penalty: step?.entry?.penalty } : null;
  const pre = view && sel ? previewOf(RULES, view, sel) : null;
  const allowed = mine && (!debug || forced) && !sheet && !shellSheet && snap.status === 'game';
  const cand: TipId | null = allowed ? tipFor(view, { sel, broke: pre?.broke ?? 0, overlay }, hints) : null;

  const hide = useCallback((seen: boolean) => {
    const id = shownRef.current;
    if (!id) return;
    if (seen) { const st = useApp.getState(); st.setHints(markSeen(st.hints, id)); quietUntil = Date.now() + GAP_AFTER; }
    shownRef.current = null;
    setShown(null);
  }, []);

  // show the candidate after a short wait; a bubble that is superseded or no longer wanted goes away
  useEffect(() => {
    if (shown && cand === shown) return;
    if (shown) { hide(allowed); return; }
    if (!cand) return;
    const wait = Math.max(SHOW_DELAY, quietUntil - Date.now());
    const id = setTimeout(() => { shownAt.current = Date.now(); setShown(cand); }, wait);
    return () => clearTimeout(id);
  }, [cand, shown, allowed, hide]);

  // the store knows which tip is on screen (the tiling playback pauses while one is)
  useEffect(() => {
    if (!mine) return;
    setTip(shown);
    return () => { if (useApp.getState().tip === shown) setTip(null); };
  }, [shown, mine, setTip]);

  // any other tap dismisses it
  useEffect(() => {
    if (!shown) return;
    const on = (e: Event): void => {
      if (Date.now() - shownAt.current < 250) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest('[data-tip]')) return;
      hide(true);
      // inside the tiling playback a tap on the caption skips it: the tap that dismisses a hint must not
      if (inOverlay && !t?.closest('[data-testid="btn-skip"]')) {
        const eat = (c: Event): void => { c.stopPropagation(); c.preventDefault(); };
        document.addEventListener('click', eat, { capture: true, once: true });
        setTimeout(() => document.removeEventListener('click', eat, true), 700);
      }
    };
    document.addEventListener('pointerdown', on, true);
    return () => document.removeEventListener('pointerdown', on, true);
  }, [shown, hide, inOverlay]);

  // keep the anchor's rectangle fresh (the layout moves while a pick is made)
  useEffect(() => {
    if (!shown) { setRect(null); return; }
    const ids = anchorIds(shown, view);
    const read = (): void => {
      const r = findAnchor(ids);
      setRect((old) => (r && old && r.left === old.left && r.top === old.top && r.width === old.width && r.height === old.height ? old : r));
    };
    read();
    const id = setInterval(read, 200);
    return () => clearInterval(id);
  }, [shown, view, vp.w, vp.h]);
  useLayoutEffect(() => { const bh = bubble.current?.offsetHeight; if (bh && bh !== h) setH(bh); });

  // «the row is the last»: the toast comes when the playback reaches the tile that completed it
  const lastKey = useRef('');
  useEffect(() => {
    if (!inOverlay || !step || step.k !== 'tile' || !step.entry || !tiling?.view) return;
    const k = keyOf(step);
    if (lastKey.current === k) return;
    lastKey.current = k;
    const text = lastRoundToast(tiling.view, step.entry.seq, snap.names, snap.mode === 'hotseat');
    if (text) useApp.getState().pushToast(text);
  });

  const body = ((): ReactElement | null => {
    if (!shown || !mine) return null;
    const a = rect ?? { left: 0, top: vp.h * 0.4, width: vp.w, height: 1 };
    const spot = placeBubble(a, TIP_ANCHOR[shown].prefer, h, vp.w, vp.h);
    const t = UK.tips[shown];
    return (
      <>
        {rect && rect.height < vp.h * 0.6 ? <div className="tip-ring" style={spot.ring} /> : null}
        <div className={'tip ' + spot.side} ref={bubble} data-tip="" data-testid={`tip-${shown}`} role="status"
          style={{ top: spot.top, left: spot.left, width: spot.width, ['--arrow' as string]: spot.arrow === null ? undefined : `${spot.arrow}px` }}>
          <h3 className="tip-h">{t.h}</h3>
          <p className="tip-p">{t.p}</p>
          <div className="tip-row">
            <button type="button" className="tip-ok" data-testid="btn-tip-ok" onClick={() => hide(true)}>{UK.btnGotIt}</button>
            <button type="button" className="tip-off" data-testid="btn-tips-off" onClick={() => {
              const st = useApp.getState();
              hide(true);
              setHints(withHintsOn(useApp.getState().hints, false));
              st.pushToast(UK.tipsOffDone);
            }}>{UK.tipsOff}</button>
          </div>
        </div>
      </>
    );
  })();
  return <div className="tip-layer" ref={root} aria-live="polite">{body}</div>;
}

// `__kahli.ui.hints(true)`: the hints also show under ?debug
Object.assign(debugHooks.ui, { hints: (on: boolean): void => { useApp.getState().setHintsForced(on); } });
