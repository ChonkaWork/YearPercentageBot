// The visual viewport size, kept in React state (the address bar and the keyboard change it).
import { useEffect, useState } from 'react';

export interface Size { w: number; h: number }

function read(): Size {
  const vv = typeof window !== 'undefined' ? window.visualViewport : null;
  return { w: Math.round(vv?.width ?? window.innerWidth), h: Math.round(vv?.height ?? window.innerHeight) };
}

export function useViewport(): Size {
  const [size, setSize] = useState<Size>(read);
  useEffect(() => {
    const on = (): void => setSize((s) => { const n = read(); return n.w === s.w && n.h === s.h ? s : n; });
    window.addEventListener('resize', on);
    window.visualViewport?.addEventListener('resize', on);
    return () => { window.removeEventListener('resize', on); window.visualViewport?.removeEventListener('resize', on); };
  }, []);
  return size;
}

/** PLAN 3.3: cell = clamp(30, floor(min((W - 24) / 8, (H - 292 - extra) / 8)), 46). */
export function quiltCell(size: Size, extra = 0): number {
  return Math.max(30, Math.min(46, Math.floor(Math.min((size.w - 24) / 8, (size.h - 292 - extra) / 8))));
}
