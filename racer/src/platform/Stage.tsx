// WS0 stub. WS6 replaces this with the real stage (rotate overlay, play sideways, safe areas).
import type { ReactNode } from 'react';

export function Stage(props: {
  requireLandscape: boolean;
  forceRotate: boolean;
  onForceRotate(on: boolean): void;
  children: ReactNode;
}): JSX.Element {
  return (
    <div
      data-testid="stage"
      style={{
        position: 'fixed',
        inset: 0,
        overflow: 'hidden',
        background: '#0b0a14',
        color: '#f4f1ff',
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      {props.children}
    </div>
  );
}

export function useStageSize(): { w: number; h: number; rotated: boolean; portrait: boolean } {
  const w = typeof window === 'undefined' ? 0 : window.innerWidth;
  const h = typeof window === 'undefined' ? 0 : window.innerHeight;
  return { w, h, rotated: false, portrait: h > w };
}
