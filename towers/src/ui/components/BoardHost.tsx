// Mounts the board: the 3D scene (lazy, so the Title does not pay for three.js) or the flat board. Falls back to the flat board
// on `?flat`, when the scene cannot load or throws, and when it reports that WebGL is gone (see below).
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { UK } from '../../content/uk.ts';
import { urlParams } from '../../game/sessionHost.ts';
import type { BoardHandle, BoardProps } from '../../scene/api.ts';
import { useApp } from '../../state/store.ts';
import { Board2D } from './Board2D.tsx';

const Board3D = lazy(() => import('../../scene/Board3D.tsx'));

class Boundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } { return { failed: true }; }
  componentDidCatch(): void { this.props.onError(); }
  render(): ReactNode { return this.state.failed ? null : this.props.children; }
}

/**
 * api.ts has no failure callback, so the contract with Board3D is this: it fails by throwing (render or effect, also a failed
 * module load) or, once it has reported a handle, by calling `onHandle(null)` while it is still mounted (WebGL context lost for
 * good). Both make BoardHost show Board2D with the toast `noWebgl`. Unmounting the whole host also calls `onHandle(null)`;
 * that is told apart because the host is unmounting too.
 */
export function BoardHost(props: BoardProps): ReactElement {
  const flatParam = urlParams().has('flat');
  const [flat, setFlat] = useState(flatParam);
  const alive = useRef(true);
  const pushToast = useApp((s) => s.pushToast);
  const setHandle = useApp((s) => s.setBoardHandle);
  const { onHandle } = props;

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const fail = useCallback((): void => {
    if (!alive.current) return;
    setFlat(true);
    pushToast(UK.noWebgl);
  }, [pushToast]);
  const forward = useCallback((h: BoardHandle | null): void => {
    setHandle(h);
    onHandle?.(h);
    if (h === null && alive.current && !flat) {
      // a handle that goes away while the host lives: queued so that a plain unmount (alive flips in a cleanup) is not mistaken for it
      queueMicrotask(() => { if (alive.current) fail(); });
    }
  }, [setHandle, onHandle, flat, fail]);

  if (flat) return <Board2D {...props} onHandle={forward} />;
  return (
    <Boundary onError={fail}>
      <Suspense fallback={null}><Board3D {...props} onHandle={forward} /></Suspense>
    </Boundary>
  );
}
