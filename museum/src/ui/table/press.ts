// A tap does something, a long press shows the thing big (docs/PLAN.md 4.7). The tap stays a click, so that keyboards,
// screen readers and tests reach it; after a long press the click that follows is swallowed.
import { useEffect, useMemo, useRef } from 'react';

const LONG_MS = 450;
const SLOP = 10;

export interface Press {
  onPointerDown(e: React.PointerEvent): void; onPointerMove(e: React.PointerEvent): void; onPointerUp(): void; onPointerCancel(): void;
  onClick(e: React.MouseEvent): void;
}

export function usePress(onTap: (e: React.MouseEvent) => void, onLong?: () => void): Press {
  const cb = useRef({ onTap, onLong });
  cb.current = { onTap, onLong };
  const s = useRef<{ timer: ReturnType<typeof setTimeout> | null; x: number; y: number; done: boolean }>({ timer: null, x: 0, y: 0, done: false });
  useEffect(() => () => { if (s.current.timer) clearTimeout(s.current.timer); }, []);
  return useMemo(() => {
    const stop = (): void => { if (s.current.timer) clearTimeout(s.current.timer); s.current.timer = null; };
    return {
      onPointerDown(e) {
        stop();
        s.current = { timer: null, x: e.clientX, y: e.clientY, done: false };
        if (cb.current.onLong) s.current.timer = setTimeout(() => { s.current.timer = null; s.current.done = true; cb.current.onLong?.(); }, LONG_MS);
      },
      onPointerMove(e) { if (Math.hypot(e.clientX - s.current.x, e.clientY - s.current.y) > SLOP) stop(); },
      onPointerUp: stop,
      onPointerCancel: stop,
      onClick(e) { if (s.current.done) { s.current.done = false; return; } cb.current.onTap(e); },
    };
  }, []);
}
