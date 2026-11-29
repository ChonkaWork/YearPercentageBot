// Pointer-event drag for board tiles and market tiles (no library). A press of 150 ms starts a drag; a tap stays a tap.
import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';

export const HOLD_MS = 150;
const MOVE_SLOP = 10;

export interface DragState {
  kind: 'board' | 'market';
  index: number;        // board index or market slot
  uid?: number;
  x: number; y: number; // pointer offset from the press point
  over: number;         // the board slot the pointer is over (nearest centre), or -1 when outside the board row
}

interface Opts {
  /** Returns the board slot rects (left to right) at drag start, plus the row rect. */
  measure(): { slots: DOMRect[]; row: DOMRect } | null;
  onDrop(d: DragState): void;
  enabled: boolean;
}

export function useDrag({ measure, onDrop, enabled }: Opts): {
  drag: DragState | null;
  bind(kind: DragState['kind'], index: number, uid?: number): { onPointerDown(e: RPointerEvent<HTMLElement>): void; onPointerMove(e: RPointerEvent<HTMLElement>): void; onPointerUp(e: RPointerEvent<HTMLElement>): void; onPointerCancel(e: RPointerEvent<HTMLElement>): void };
  consumeClick(): boolean;
} {
  const [drag, setDrag] = useState<DragState | null>(null);
  const press = useRef<{ id: number; x: number; y: number; timer: ReturnType<typeof setTimeout> | null; active: boolean; el: HTMLElement; geo: { slots: DOMRect[]; row: DOMRect } | null; kind: DragState['kind']; index: number; uid?: number } | null>(null);
  const clicked = useRef(false);
  const latest = useRef<DragState | null>(null);
  const put = (d: DragState | null): void => { latest.current = d; setDrag(d); };

  const nearest = (p: NonNullable<typeof press.current>, px: number, py: number): number => {
    const g = p.geo;
    if (!g) return -1;
    const tall = g.row.height;
    if (py < g.row.top - tall * 0.6 || py > g.row.bottom + tall * 0.6) return -1;
    let best = 0, bd = Infinity;
    g.slots.forEach((r, i) => { const d = Math.abs(px - (r.left + r.width / 2)); if (d < bd) { bd = d; best = i; } });
    return best;
  };

  const end = useCallback((commit: boolean) => {
    const p = press.current;
    if (!p) return;
    if (p.timer) clearTimeout(p.timer);
    press.current = null;
    if (p.active) {
      clicked.current = true;
      setTimeout(() => { clicked.current = false; }, 60);
      const d = latest.current;
      put(null);
      if (d && commit) onDrop(d);
    }
  }, [onDrop]);

  const bind: ReturnType<typeof useDrag>['bind'] = (kind, index, uid) => ({
    onPointerDown(e) {
      if (!enabled || e.button > 0) return;
      const el = e.currentTarget;
      const p = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: null as ReturnType<typeof setTimeout> | null, active: false, el, geo: null as { slots: DOMRect[]; row: DOMRect } | null, kind, index, uid };
      press.current = p;
      p.timer = setTimeout(() => {
        if (press.current !== p) return;
        p.active = true;
        p.geo = measure();
        try { el.setPointerCapture(p.id); } catch { /* not capturable */ }
        put({ kind, index, uid, x: 0, y: 0, over: kind === 'board' ? index : -1 });
      }, HOLD_MS);
    },
    onPointerMove(e) {
      const p = press.current;
      if (!p || p.id !== e.pointerId) return;
      if (!p.active) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > MOVE_SLOP && p.timer) { clearTimeout(p.timer); press.current = null; }
        return;
      }
      e.preventDefault();
      const over = nearest(p, e.clientX, e.clientY);
      put({ kind: p.kind, index: p.index, uid: p.uid, x: e.clientX - p.x, y: e.clientY - p.y, over: p.kind === 'board' && over < 0 ? p.index : over });
    },
    onPointerUp() { end(true); },
    onPointerCancel() { end(false); },
  });

  return { drag, bind, consumeClick: () => { const c = clicked.current; clicked.current = false; return c; } };
}
