// The 3D clock (docs/PLAN.md 5): a three.js scene behind the ClockProps contract. Loaded with React.lazy by ClockHost. When WebGL cannot start, or is
// lost for good, it throws (render) or calls `onFail`, and ClockHost shows the flat clock instead.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import type { ClockProps, PartId } from './api';
import { PartButtons, TimeChip, ViewButtons } from './Chrome';
import { ClockEngine, type EngineHandle } from './engine';
import type { HostExtras } from './ClockHost';

/** Thrown from render so that the nearest error boundary (ClockHost) can fall back to the flat clock. */
export class WebglFailure extends Error { constructor(reason: string) { super('webgl: ' + reason); this.name = 'WebglFailure'; } }

export function Clock3D(props: ClockProps & HostExtras): ReactElement {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<ClockEngine | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [failure, setFailure] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    let eng: ClockEngine;
    try {
      eng = new ClockEngine(el, latest.current.model.side, { onFail: (r) => { setFailure(r); latest.current.onFail?.(r); } });
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'webgl');
      return;
    }
    engine.current = eng;
    eng.update(latest.current);
    latest.current.onHandle?.(eng.handle());
    return () => {
      latest.current.onHandle?.(null);
      engine.current = null;
      eng.dispose();
    };
  }, []);

  // every render passes the props on; the engine diffs the model itself, so an equal model costs nothing
  useEffect(() => { engine.current?.update(props); });

  if (failure) throw new WebglFailure(failure);

  const tap = (p: PartId): void => { const h = engine.current; if (h) h.firePart(p); else props.onTap(p); };
  return (
    <div className="clock-root" data-testid="clock" data-kind="3d" data-side={props.model.side}>
      <div ref={host} className="clock-canvas" />
      <TimeChip model={props.model} />
      <ViewButtons model={props.model} onView={(w) => engine.current?.resetView(w)} onTilt={props.onTilt} />
      <PartButtons onTap={tap} />
    </div>
  );
}

export type { EngineHandle };
export default Clock3D;
