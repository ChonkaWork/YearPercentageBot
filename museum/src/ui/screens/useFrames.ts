// The clock of the small examples: which frame of a loop is on the screen. Under `prefers-reduced-motion` (and with
// `__museum.ui.motion(false)`) the last frame stands still. WS-B owns this file.
import { useEffect, useState } from 'react';
import { useApp } from '../../state/store.ts';

const QUERY = '(prefers-reduced-motion: reduce)';
const reduced = (): boolean => typeof matchMedia === 'function' && matchMedia(QUERY).matches;

export function useReducedMotion(): boolean {
  const [on, setOn] = useState(reduced);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(QUERY);
    const changed = (): void => setOn(m.matches);
    m.addEventListener('change', changed);
    return () => m.removeEventListener('change', changed);
  }, []);
  return on;
}

/** `ms[i]` = how long frame i stands. */
export function useFrames(ms: readonly number[]): number {
  const still = useReducedMotion() || !useApp((s) => s.motion);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (still) return;
    const id = setTimeout(() => setFrame((f) => (f + 1) % ms.length), ms[frame % ms.length]);
    return () => clearTimeout(id);
  }, [still, frame, ms]);
  return still ? ms.length - 1 : frame % ms.length;
}
