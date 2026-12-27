// The first-game hints (docs/PLAN.md 3.3): one small bubble beside the zone it talks about, each once per device. It never
// blocks input: only its own two buttons take touches, and a tap anywhere else dismisses it and goes through.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { RULES } from '../../content/cards';
import { UK, type TipId } from '../../content/theme/uk';
import { idleSel, previewOf } from '../../game/pick';
import { anchorIds, markSeen, TIP_ANCHOR, tipFor, type TipSide, type TipUi } from '../../game/tips';
import { useViewport } from '../../platform/useViewport';
import { useApp } from '../../state/store';
import '../../styles/tips.css';

interface Rect { left: number; top: number; width: number; height: number }

const SHOW_DELAY = 400;
const EDGE = 6;
const GAP = 9;

/** The ring sits 2 px outside its zone, but never leaves the screen: its sides would be cut off there. */
function ringStyle(r: Rect, w: number): Rect {
  const left = Math.max(2, r.left - 2);
  return { left, top: r.top - 2, width: Math.min(w - 2, r.left + r.width + 2) - left, height: r.height + 4 };
}

function findAnchor(ids: string[]): Rect | null {
  for (const id of ids) {
    const r = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect();
    if (r && r.width > 0) return { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  return null;
}

/** Above or below the subject, whichever the hint likes, as long as it does not lie on it. */
export function placeBubble(a: Rect, prefer: TipSide, h: number, vh: number): { top: number; side: TipSide } {
  const above = a.top - GAP - h;
  const below = a.top + a.height + GAP;
  const fitsAbove = above >= EDGE;
  const fitsBelow = below + h <= vh - EDGE;
  const side: TipSide = prefer === 'above' ? (fitsAbove || !fitsBelow ? 'above' : 'below') : (fitsBelow || !fitsAbove ? 'below' : 'above');
  const top = side === 'above' ? Math.max(EDGE, above) : Math.min(below, vh - h - EDGE);
  return { top: Math.round(top), side };
}

export function TipLayer(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const sel = useApp((s) => s.sel);
  const hints = useApp((s) => s.hints);
  const debug = useApp((s) => s.debug);
  const forced = useApp((s) => s.hintsForced);
  const sheet = useApp((s) => s.sheet);
  const shellSheet = useApp((s) => s.shellSheet);
  const playing = useApp((s) => s.play !== null);
  const vp = useViewport();
  const bubble = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<TipId | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [h, setH] = useState(140);
  const spentIn = useRef<string>('');           // at most one new hint per turn

  const view = snap.view;
  const allowed = snap.status === 'game' && !!view && !playing && !sheet && !shellSheet && (!debug || forced);
  const turnKey = view ? `${view.game}:${view.turnNo}:${view.you}` : '';
  let cand: TipId | null = null;
  if (allowed && view) {
    const effective = view.yourTurn ? sel ?? idleSel(RULES, view) : null;
    // a forced pass picked by itself is not «a move being picked»
    const ui: TipUi = { picked: !!sel && view.yourTurn, preview: effective ? previewOf(RULES, view, effective) : null, spent: false };
    if (shown) {
      // the shown one stays while its moment lasts
      const others = Object.keys(UK.tips).filter((t): t is TipId => t !== shown);
      cand = tipFor(view, ui, { off: hints.off, seen: others });
    } else cand = tipFor(view, { ...ui, spent: spentIn.current === turnKey }, hints);
  }

  const dismiss = useCallback((id: TipId) => {
    const st = useApp.getState();
    st.setHints(markSeen(st.hints, id));
    setShown(null);
  }, []);

  useEffect(() => {
    if (shown && cand === shown) return;
    // superseded or no longer wanted: it goes; seen if the moment passed, not if something merely covered it
    if (shown) { if (allowed) dismiss(shown); else setShown(null); return; }
    if (!cand) return;
    const id = setTimeout(() => { spentIn.current = turnKey; setShown(cand); }, SHOW_DELAY);
    return () => clearTimeout(id);
  }, [cand, shown, allowed, dismiss, turnKey]);

  useEffect(() => { useApp.getState().setTip(shown); }, [shown]);

  useEffect(() => {
    if (!shown) return;
    const born = Date.now();
    const on = (e: Event): void => {
      if (Date.now() - born < 250 || (e.target instanceof Element && e.target.closest('[data-tip]'))) return;
      dismiss(shown);
    };
    document.addEventListener('pointerdown', on, true);
    return () => document.removeEventListener('pointerdown', on, true);
  }, [shown, dismiss]);

  // the layout moves while a pick is made: keep the anchor fresh
  useLayoutEffect(() => {
    if (!shown) { setRect(null); return; }
    const read = (): void => {
      const r = findAnchor(anchorIds(shown, view));
      setRect((old) => (r && old && r.left === old.left && r.top === old.top && r.width === old.width && r.height === old.height ? old : r));
    };
    read();
    const id = setInterval(read, 200);
    return () => clearInterval(id);
  }, [shown, view, vp.w, vp.h]);
  useLayoutEffect(() => { const n = bubble.current?.offsetHeight; if (n && n !== h) setH(n); });

  if (!shown || !allowed || !rect) return null;
  // the oldest card carries its tag on its lower edge: the bubble has to clear that too, because it talks about it
  const zone = shown === 'rowFull' ? { ...rect, height: rect.height + 8 } : rect;
  const spot = placeBubble(zone, TIP_ANCHOR[shown].prefer, h, vp.h);
  const width = Math.min(vp.w - 16, 340);
  const left = Math.round((vp.w - width) / 2);
  const arrow = Math.max(18, Math.min(width - 18, rect.left + rect.width / 2 - left));
  const t = UK.tips[shown];
  return (
    <div className="tip-layer" aria-live="polite">
      <div className="tip-ring" style={ringStyle(rect, vp.w)} />
      <div className={'tip ' + spot.side} ref={bubble} data-tip="" data-testid={`tip-${shown}`} role="status"
        style={{ top: spot.top, left, width, ['--arrow' as string]: `${arrow}px` }}>
        <h3>{t.h}</h3>
        <p>{t.p}</p>
        <div className="tip-row">
          <button type="button" className="tip-ok" data-testid="btn-tip-ok" onClick={() => dismiss(shown)}>{UK.btnGotIt}</button>
          <button type="button" className="tip-off" data-testid="btn-tips-off" onClick={() => {
            const st = useApp.getState();
            st.setHints({ ...markSeen(st.hints, shown), off: true });
            st.pushToast(UK.tipsOffDone);
            setShown(null);
          }}>{UK.tipsOff}</button>
        </div>
      </div>
    </div>
  );
}
