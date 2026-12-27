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
