// The full-screen document viewer (docs/PLAN.md 4.2, 4.3): pan with one finger, pinch with two, double tap, wheel, buttons.
// The page is one 1440 px element moved with `transform: translate() scale()`; the maths is in zoom.ts.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { UK, fmt } from '../../content/uk';
import { debugHooks } from '../../game/debugApi';
import { send } from '../../game/sessionHost';
import type { DocView, OpenNode } from '../../shared/types';
import { useApp } from '../../state/store';
import { IconClose, IconMinus, IconPin, IconPlus } from '../common/Icons';
import { useBackClose } from '../common/Sheet';
import { blockKey, type Changed } from './blocks';
import { DocPage } from './DocPage';
import './fonts';
import {
  centerOn, clampPan, doubleTapTarget, fitScale, fitView, MAX_ZOOM, PAGE_W, pinch, softClampPan, STEP, zoomAround, type Size, type View,
} from './zoom';
import '../../styles/doc.css';

/** The last version of each document the player looked at in this session, to mark what history changed. */
const viewed = new Map<string, DocView>();

function flat(blocks: DocView['blocks'], out: Set<string>): Set<string> {
  for (const b of blocks) { if (b.k === 'cols') b.cols.forEach((c) => flat(c, out)); else out.add(blockKey(b)); }
  return out;
}
/** The blocks of `cur` that were not in `prev`. */
export function changedBlocks(prev: DocView, cur: DocView): Changed {
  const before = flat(prev.blocks, new Set());
  const now = flat(cur.blocks, new Set());
  return new Set([...now].filter((k) => !before.has(k)));
}

const reduced = (): boolean => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const ease = (t: number): number => 1 - (1 - t) ** 3;

export function DocViewer({ n, side, onClose }: { n: OpenNode; side: string; onClose: () => void }): ReactElement {
  const stageRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const view = useRef<View>({ scale: 0.25, tx: 0, ty: 0 });
  const stage = useRef<Size>({ w: 360, h: 480 });
  const pageH = useRef(1000);
  const anim = useRef(0);
  const settle = useRef(0);
  const [flags, setFlags] = useState({ atFit: true, atMax: false });
  const [hint, setHint] = useState(false);
  const seen = useRef(useApp.getState().seenRev[n.id]);
  const pinned = n.pinned;
  const doc = n.doc as DocView;

  useBackClose(true, onClose);

  const fit = (): number => fitScale(stage.current.w);
  const page = (): Size => ({ w: PAGE_W, h: pageH.current });

  const apply = useCallback((v: View) => {
    view.current = v;
    const w = wrapRef.current;
    if (w) w.style.transform = `translate(${v.tx}px, ${v.ty}px) scale(${v.scale})`;
    const f = fitScale(stage.current.w);
    const atFit = v.scale <= f * 1.001; const atMax = v.scale >= f * MAX_ZOOM * 0.999;
    setFlags((o) => (o.atFit === atFit && o.atMax === atMax ? o : { atFit, atMax }));
  }, []);

  /** will-change only while something moves, so that Chrome re-rasterises the text sharply at the new scale. */
  const moving = useCallback(() => {
    const w = wrapRef.current;
    if (!w) return;
    w.style.willChange = 'transform';
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => { if (wrapRef.current) wrapRef.current.style.willChange = ''; }, 150 + 40);
  }, []);

  const animateTo = useCallback((to: View, ms = 220) => {
    cancelAnimationFrame(anim.current);
    if (reduced() || ms <= 0) { apply(to); return; }
    const from = view.current; const t0 = performance.now();
    moving();
    const step = (now: number): void => {
      const k = Math.min(1, (now - t0) / ms); const e = ease(k);
      apply({ scale: from.scale + (to.scale - from.scale) * e, tx: from.tx + (to.tx - from.tx) * e, ty: from.ty + (to.ty - from.ty) * e });
      moving();
      if (k < 1) anim.current = requestAnimationFrame(step); else apply(to);
    };
    anim.current = requestAnimationFrame(step);
  }, [apply, moving]);

  // measuring: the stage and the page; a resize keeps the zoom relative to fit
  useLayoutEffect(() => {
    const st = stageRef.current; const pg = pageRef.current;
    if (!st || !pg) return;
    let first = true;
    const measure = (): void => {
      const oldFit = fitScale(stage.current.w);
      const r = st.getBoundingClientRect();
      stage.current = { w: r.width || stage.current.w, h: r.height || stage.current.h };
      pageH.current = pg.offsetHeight || pageH.current;
      const f = fit();
      const v = first ? fitView(stage.current, page(), f) : clampPan({ scale: (view.current.scale / oldFit) * f, tx: view.current.tx, ty: view.current.ty }, stage.current, page());
      first = false;
      apply(v);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(st); ro.observe(pg);
    return () => ro.disconnect();
  }, [apply]);

  // gestures
  useEffect(() => {
    const st = stageRef.current;
    if (!st) return;
    const pts = new Map<number, { x: number; y: number }>();
    let last: { d: number; mx: number; my: number } | null = null;
    let moved = 0; let downAt = 0; let lastTap: { t: number; x: number; y: number } | null = null; let multi = false;
    const local = (e: { clientX: number; clientY: number }): { x: number; y: number } => { const r = st.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const meas = (): { d: number; mx: number; my: number } => {
      const [a, b] = [...pts.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    };
    const down = (e: PointerEvent): void => {
      cancelAnimationFrame(anim.current);
      try { st.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) { moved = 0; downAt = performance.now(); multi = false; }
      if (pts.size === 2) { last = meas(); multi = true; }
      moving();
    };
    const move = (e: PointerEvent): void => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const np = local(e);
      if (pts.size === 1) {
        const dx = np.x - p.x; const dy = np.y - p.y;
        moved += Math.hypot(dx, dy);
        pts.set(e.pointerId, np);
        const v = view.current;
        apply(softClampPan({ scale: v.scale, tx: v.tx + dx, ty: v.ty + dy }, stage.current, page()));
      } else if (pts.size >= 2 && last) {
        pts.set(e.pointerId, np);
        const m = meas();
        apply(softClampPan(pinch(view.current, { x: last.mx, y: last.my }, { x: m.mx, y: m.my }, m.d / last.d, fit()), stage.current, page()));
        last = m;
        moved += 20;
      }
      moving();
    };
    const up = (e: PointerEvent): void => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      pts.delete(e.pointerId);
      try { st.releasePointerCapture(e.pointerId); } catch { /* already released */ }
      if (pts.size === 1) last = null;
      if (pts.size > 0) return;
      last = null;
      const now = performance.now();
      if (!multi && moved < 10 && now - downAt < 300 && e.type === 'pointerup') {
        const t = local(e);
        if (lastTap && now - lastTap.t < 300 && Math.hypot(t.x - lastTap.x, t.y - lastTap.y) < 24) {
          lastTap = null;
          animateTo(doubleTapTarget(view.current, t.x, t.y, stage.current, page(), fit()));
          return;
        }
        lastTap = { t: now, x: t.x, y: t.y };
      }
      animateTo(clampPan(view.current, stage.current, page()), 180);
    };
    const wheel = (e: WheelEvent): void => {
      e.preventDefault();
      cancelAnimationFrame(anim.current);
      const r = st.getBoundingClientRect();
      const z = zoomAround(view.current, Math.exp(-e.deltaY / 300), e.clientX - r.left, e.clientY - r.top, fit());
      apply(clampPan(z, stage.current, page()));
      moving();
    };
    st.addEventListener('pointerdown', down);
    st.addEventListener('pointermove', move);
    st.addEventListener('pointerup', up);
    st.addEventListener('pointercancel', up);
    st.addEventListener('wheel', wheel, { passive: false });
    return () => {
      st.removeEventListener('pointerdown', down); st.removeEventListener('pointermove', move);
      st.removeEventListener('pointerup', up); st.removeEventListener('pointercancel', up); st.removeEventListener('wheel', wheel);
      cancelAnimationFrame(anim.current);
    };
  }, [apply, animateTo, moving]);

  // the debug API (docs/PLAN.md 10.3)
  useEffect(() => {
    debugHooks.ui.doc = () => ({ scale: view.current.scale, fit: fit(), tx: view.current.tx, ty: view.current.ty });
    debugHooks.ui.zoomTo = (over, x, y) => { cancelAnimationFrame(anim.current); apply(centerOn(over * fit(), x, y, stage.current, page(), fit())); };
    return () => { debugHooks.ui.doc = () => null; debugHooks.ui.zoomTo = () => {}; };
  }, [apply]);

  // the first document of a game shows the hint once
  useEffect(() => {
    let t = 0;
    try {
      if (localStorage.getItem('timecase.docHint') === null) { localStorage.setItem('timecase.docHint', '1'); setHint(true); t = window.setTimeout(() => setHint(false), 4000); }
    } catch { /* no storage: no hint */ }
    return () => window.clearTimeout(t);
  }, []);

  // what history changed since I last looked at this paper
  const baseline = useRef(viewed.get(n.id));
  const changed = useMemo<Changed | undefined>(() => (baseline.current && seen.current !== undefined && seen.current !== n.rev ? changedBlocks(baseline.current, doc) : undefined), [n.rev, doc]);
  const badge = seen.current !== undefined && seen.current !== n.rev;
  useEffect(() => () => { viewed.set(n.id, doc); }, [n.id, doc]);

  const centre = (): { x: number; y: number } => ({ x: stage.current.w / 2, y: stage.current.h / 2 });
  const zoomBy = (f: number): void => { const c = centre(); animateTo(clampPan(zoomAround(view.current, f, c.x, c.y, fit()), stage.current, page()), 200); };

  return (
    <div className="doc-viewer overlay-doc" data-testid="doc-viewer" data-doc={n.id} data-rev={n.rev} role="dialog" aria-modal="true" aria-label={fmt(UK.docAria, { title: n.title })}>
      <header className="doc-bar">
        <h2 className="doc-title" data-testid="doc-title">{n.title}</h2>
        {badge ? <span className="doc-badge" data-testid="doc-changed">{UK.docChanged}</span> : null}
        <button type="button" className="doc-btn" data-testid="btn-doc-close" aria-label={UK.btnClose} onClick={onClose}><IconClose /></button>
      </header>
      <p className="doc-caption" data-testid="doc-caption">{n.text}</p>
      <div className="doc-stage" ref={stageRef} data-testid="doc-stage" data-side={side}>
        <div className="doc-page-wrap" ref={wrapRef}>
          <DocPage ref={pageRef} doc={doc} seed={n.id} modern={n.id.startsWith('a_lab')} changed={changed} />
        </div>
        {hint ? <div className="doc-hint" data-testid="doc-hint">{UK.docHint}</div> : null}
      </div>
      <footer className="doc-foot">
        <button type="button" className="doc-btn" data-testid="btn-doc-out" aria-label={UK.docZoomOut} disabled={flags.atFit} onClick={() => zoomBy(1 / STEP)}><IconMinus /></button>
        <button type="button" className="doc-btn wide" data-testid="btn-doc-fit" disabled={flags.atFit} onClick={() => animateTo(fitView(stage.current, page(), fit()))}>{UK.docReset}</button>
        <button type="button" className="doc-btn" data-testid="btn-doc-in" aria-label={UK.docZoomIn} disabled={flags.atMax} onClick={() => zoomBy(STEP)}><IconPlus /></button>
        <span className="spacer" />
        <button type="button" className={'doc-btn wide' + (pinned ? ' on' : '')} data-testid={pinned ? 'btn-unpin' : 'btn-pin'} aria-label={pinned ? UK.btnUnpin : UK.btnPin} onClick={() => send({ t: 'pin', node: n.id, on: !pinned })}>
          <IconPin /><span className="lbl">{pinned ? UK.pinnedMark : UK.btnPin}</span>
        </button>
      </footer>
    </div>
  );
}
