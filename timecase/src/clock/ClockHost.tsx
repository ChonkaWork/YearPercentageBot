// STUB (step 0): a list of part buttons (`part-<id>`) that call `onTap`. WS-B replaces this file with the 3D clock behind a flat fallback
// (docs/PLAN.md 5); keep the default export-free named export `ClockHost` and the `ClockProps` contract of ./api.
import { useEffect, useRef, type ReactElement } from 'react';
import { fmt, timeText, UK } from '../content/uk';
import type { ClockHandle, ClockProps, PartId } from './api';

const PARTS: PartId[] = ['dial', 'rosette0', 'rosette1', 'rosette2', 'rosette3', 'drawer', 'backdoor', 'plate', 'bflap', 'letter', 'under'];

export function ClockHost({ model, onTap, onHandle }: ClockProps): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!onHandle) return;
    const handle: ClockHandle = {
      kind: 'flat',
      resetView: () => {},
      partPoint: (part) => {
        const el = root.current?.querySelector(`[data-testid="part-${part}"]`);
        const r = el?.getBoundingClientRect();
        return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
      },
      pick: () => null,
      camera: () => ({ azimuth: 0, polar: 0, distance: 0, target: [0, 0, 0] }),
      setCamera: () => {},
      stats: () => ({ kind: 'flat', frames: 0, drawCalls: 0, triangles: 0, lastFrameMs: 0, idle: true, pixelRatio: 1 }),
    };
    onHandle(handle);
    return () => onHandle(null);
  }, [onHandle]);
  const h = model.preview ?? model.hands;
  return (
    <div ref={root} data-testid="clock" data-kind="flat">
      <p data-testid="clock-time">{fmt(UK.clockTime, { time: timeText(h.h, h.m) })}</p>
      <p className="note">{UK.clockFlatNote}</p>
      <div className="parts">
        {PARTS.map((p) => <button key={p} type="button" className="btn" data-testid={`part-${p}`} onClick={() => onTap(p)}>{p}</button>)}
      </div>
      <pre className="placeholder-view" data-testid="clock-model">{JSON.stringify(model)}</pre>
    </div>
  );
}
