// `prefers-reduced-motion` as a hook: the clock's tweens take 0 ms when it is on (docs/PLAN.md 5.8).
import { useEffect, useState } from 'react';

const query = (): MediaQueryList | null => { try { return window.matchMedia('(prefers-reduced-motion: reduce)'); } catch { return null; } };

export function useReducedMotion(): boolean {
  const [on, setOn] = useState(() => query()?.matches ?? false);
  useEffect(() => {
    const q = query();
    if (!q) return;
    const f = (): void => setOn(q.matches);
    q.addEventListener?.('change', f);
    return () => q.removeEventListener?.('change', f);
  }, []);
  return on;
}
