// Mounts the clock: the 3D scene (lazy, so the Title does not pay for three.js) or the flat clock (docs/PLAN.md 5.8). Falls back to the flat clock on
// `?flat`, when the scene cannot load or throws (no WebGL), and when WebGL is lost for good, without a reload. Also owns the debug hooks of the clock.
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { UK } from '../content/uk';
import { debugHooks } from '../game/debugApi';
import { urlParams } from '../game/sessionHost';
import { useApp } from '../state/store';
import '../styles/clock.css';
import type { ClockHandle, ClockProps, PartId } from './api';
import { ClockFlat } from './ClockFlat';

/** What the host adds to the contract of ./api: the tilt of the 2026 clock (the ui state lives in the store) and a failure report. */
export interface HostExtras { onTilt?(tilted: boolean): void; onFail?(reason: string): void }

const Clock3D = lazy(() => import('./Clock3D'));

class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  componentDidCatch(): void { this.props.onError(); }
  render(): ReactNode { return this.state.failed ? null : this.props.children; }
}

/** The default for `onTilt`: the store. Lying down closes the back, which would otherwise swing through the table. */
function storeTilt(tilted: boolean): void {
  useApp.getState().setClockUi(tilted ? { tilted: true, backOpen: false } : { tilted: false });
}

export function ClockHost(props: ClockProps & HostExtras): ReactElement {
  const [flat, setFlat] = useState(() => urlParams().has('flat'));
  const alive = useRef(true);
  const latest = useRef(props);
  latest.current = props;
  const handle = useRef<(ClockHandle & { press?(p: PartId): void }) | null>(null);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const fail = useCallback((): void => { if (alive.current) setFlat(true); }, []);
  const forward = useCallback((h: ClockHandle | null): void => {
    handle.current = h;
    latest.current.onHandle?.(h);
  }, []);
  const onTilt = props.onTilt ?? storeTilt;

  // the debug hooks of `window.__timecase.clock` follow the live handle
  useEffect(() => {
    const prev = { ...debugHooks.clock };
    debugHooks.clock = {
      kind: () => handle.current?.kind ?? null,
      tap: (part) => { const h = handle.current; if (h?.press) h.press(part as PartId); else latest.current.onTap(part as PartId); },
      point: (part) => handle.current?.partPoint(part as PartId) ?? null,
      pick: (x, y) => handle.current?.pick(x, y) ?? null,
      camera: () => handle.current?.camera() ?? null,
      setCamera: (c) => handle.current?.setCamera(c),
      stats: () => handle.current?.stats() ?? null,
    };
    return () => { debugHooks.clock = prev; };
  }, []);

  const p = { ...props, onHandle: forward, onTilt, onFail: fail };
  if (flat) return <ClockFlat key={`flat-${props.model.side}`} {...p} />;
  return (
    <Boundary onError={fail}>
      <Suspense fallback={<div className="clock-root" data-testid="clock-loading" data-side={props.model.side}><p className="note">{UK.clockLoading}</p></div>}>
        <Clock3D {...p} />
      </Suspense>
    </Boundary>
  );
}
