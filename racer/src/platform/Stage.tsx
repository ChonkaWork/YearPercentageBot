import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { orientationMode, setRotatedNow, viewportSize } from './orientation';
import './stage.css';

export interface StageSize {
  w: number;
  h: number;
  rotated: boolean;
  portrait: boolean;
}

const StageSizeContext = createContext<StageSize | null>(null);

function useViewport(): { w: number; h: number } {
  const [vp, setVp] = useState(viewportSize);
  useEffect(() => {
    const update = (): void => {
      const n = viewportSize();
      setVp((p) => (p.w === n.w && p.h === n.h ? p : n));
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      vv?.removeEventListener('resize', update);
    };
  }, []);
  return vp;
}

export function Stage(props: {
  requireLandscape: boolean;
  forceRotate: boolean;
  onForceRotate(on: boolean): void;
  children: ReactNode;
}): JSX.Element {
  const vp = useViewport();
  const portrait = vp.h > vp.w;
  const mode = orientationMode({ portrait, requireLandscape: props.requireLandscape, forceRotate: props.forceRotate });
  const size: StageSize = mode.rotated
    ? { w: vp.h, h: vp.w, rotated: true, portrait: false }
    : { w: vp.w, h: vp.h, rotated: false, portrait };

  useLayoutEffect(() => {
    setRotatedNow(mode.rotated);
    return () => setRotatedNow(false);
  }, [mode.rotated]);

  const style = { '--stage-w': `${vp.w}px`, '--stage-h': `${vp.h}px` } as CSSProperties;
  return (
    <div className={`stage${mode.rotated ? ' stage--rotated' : ''}`} data-testid="stage" style={style}>
      <div className={`stage__content${mode.rotated ? ' stage__content--rotated' : ''}`} data-stage-rotated={mode.rotated ? 'true' : 'false'}>
        <StageSizeContext.Provider value={size}>{props.children}</StageSizeContext.Provider>
      </div>
      {mode.overlay && (
        <div className="rotate-overlay" data-testid="rotate-overlay" role="dialog" aria-label="Rotate your phone">
          <svg className="rotate-overlay__phone" viewBox="0 0 64 64" aria-hidden="true">
            <rect x="20" y="8" width="24" height="48" rx="5" />
            <line x1="28" y1="13" x2="36" y2="13" />
            <circle cx="32" cy="50" r="1.6" />
          </svg>
          <p className="rotate-overlay__text">Rotate your phone</p>
          <button type="button" className="rotate-overlay__btn" data-testid="rotate-sideways-btn" onClick={() => props.onForceRotate(true)}>
            My screen is locked - play sideways
          </button>
        </div>
      )}
    </div>
  );
}

/** Logical stage size: swapped and `rotated: true` while play sideways is active. */
export function useStageSize(): StageSize {
  const ctx = useContext(StageSizeContext);
  const [vp, setVp] = useState(viewportSize);
  useEffect(() => {
    if (ctx) return;
    const update = (): void => setVp(viewportSize());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [ctx]);
  return ctx ?? { w: vp.w, h: vp.h, rotated: false, portrait: vp.h > vp.w };
}
