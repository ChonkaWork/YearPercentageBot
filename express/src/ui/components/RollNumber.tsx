import { useEffect, useRef, useState } from 'react';

/** A number that rolls up to its new value (the ticket-shaped score badge). */
export function RollNumber({ value, instant = false }: { value: number; instant?: boolean }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const raf = useRef(0);
  useEffect(() => {
    if (instant || value === from.current) { from.current = value; setShown(value); return; }
    const a = from.current, b = value, t0 = performance.now(), dur = 600;
    const step = (t: number): void => {
      const k = Math.min(1, (t - t0) / dur);
      setShown(Math.round(a + (b - a) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf.current = requestAnimationFrame(step);
      else from.current = b;
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [value, instant]);
  return <span>{shown}</span>;
}
