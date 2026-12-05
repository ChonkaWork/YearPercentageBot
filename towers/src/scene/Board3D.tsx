// The 3D board (docs/PLAN.md 5): a three.js scene behind the BoardProps contract. Loaded with React.lazy by BoardHost.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { BoardProps } from './api.ts';
import { UK, cellName, fmt } from '../content/uk.ts';
import { SceneEngine } from './engine.ts';

const HIDDEN: React.CSSProperties = { position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0 };

function cellLabel(props: BoardProps, c: number): string {
  const m = props.model;
  const lv = m.board[c];
  const parts: string[] = [];
  if (lv >= 4) parts.push(UK.cellPumpkin);
  else if (lv > 0) parts.push(UK.cellFloors[lv - 1]);
  else parts.push(UK.cellGround);
  for (let s = 0; s < 2; s++) for (let w = 0; w < 2; w++) if (m.witches[s][w] === c) parts.push(s === m.viewer ? UK.cellWitchMine : UK.cellWitchTheirs);
  return fmt(UK.cellAria, { cell: cellName(c), what: parts.join(', ') || '—' });
}

/** Thrown from render so the nearest error boundary (BoardHost) can fall back to the flat board. */
export class WebglFailure extends Error { constructor(reason: string) { super('webgl: ' + reason); this.name = 'WebglFailure'; } }

export function Board3D(props: BoardProps) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<SceneEngine | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [failure, setFailure] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    let eng: SceneEngine;
    try {
      eng = new SceneEngine(el, { onFail: (r) => setFailure(r) });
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

  // Every render passes the new props on; the engine diffs them itself.
  useEffect(() => {
    engine.current?.update(props);
  });

  if (failure) throw new WebglFailure(failure);

  return (
    <div ref={host} data-testid="board" data-board-kind="3d" style={{ position: 'relative', width: '100%', height: '100%', minHeight: 0, overflow: 'hidden' }}>
      <ul style={{ ...HIDDEN, listStyle: 'none' }}>
        {Array.from({ length: 25 }, (_, c) => (
          <li key={c}>
            <button type="button" tabIndex={-1} data-testid={`cell-${c}`} aria-label={cellLabel(props, c)} onClick={() => props.onTap(c, true)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Board3D;
