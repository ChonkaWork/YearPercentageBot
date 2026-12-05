// Dev harness: the 3D board alone, driven by hand-built BoardModel states (no app, no engine). Open /src/scene/dev/scene.html on the dev server.
// ?w=360&h=476 sets the frame, ?s=<scenario> picks the start state. `window.__h` drives it from Playwright.
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { Board3D } from '../Board3D.tsx';
import type { BoardHandle, BoardModel, CameraMode, Cue, Mark } from '../api.ts';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w') ?? 360), H = Number(q.get('h') ?? 476);

const empty = (): BoardModel => ({ board: new Array(25).fill(0), witches: [[-1, -1], [-1, -1]], web: [-1, -1], viewer: Number(q.get('viewer') ?? 0) as 0 | 1, selected: null, marks: [], ghosts: [], winner: null });

export const cell = (x: number, y: number) => x + 5 * y;

export function scenario(name: string): BoardModel {
  const m = empty();
  const b = m.board;
  if (name === 'start') return m;
  b[cell(1, 1)] = 1; b[cell(2, 2)] = 2; b[cell(3, 1)] = 3; b[cell(2, 3)] = 1; b[cell(0, 4)] = 2; b[cell(4, 3)] = 3; b[cell(3, 3)] = 4; b[cell(1, 3)] = 1;
  m.witches = [[cell(2, 1), cell(0, 0)], [cell(2, 4), cell(4, 2)]];
  if (name === 'mid') return m;
  if (name === 'select') {
    m.selected = { seat: 0, w: 0 };
    const marks: Mark[] = [
      { cell: cell(2, 1), kind: 'witch' }, { cell: cell(0, 0), kind: 'witch' },
      { cell: cell(1, 0), kind: 'move' }, { cell: cell(3, 0), kind: 'move' }, { cell: cell(2, 0), kind: 'move' }, { cell: cell(1, 1), kind: 'move' }, { cell: cell(2, 2), kind: 'move' },
      { cell: cell(3, 1), kind: 'build' },
    ];
    m.marks = marks;
    return m;
  }
  if (name === 'build') {
    m.selected = { seat: 0, w: 0 };
    m.witches[0][0] = cell(1, 2);
    m.marks = [{ cell: cell(0, 1), kind: 'build' }, { cell: cell(1, 1), kind: 'build' }, { cell: cell(2, 2), kind: 'build' }, { cell: cell(2, 3), kind: 'build' }, { cell: cell(0, 3), kind: 'charm' }, { cell: cell(2, 1), kind: 'last' }];
    m.ghosts = [{ cell: cell(2, 3), kind: 'build', level: 2, seat: 0 }];
    return m;
  }
  if (name === 'tall') {
    b.fill(0); b[cell(2, 2)] = 4; b[cell(1, 2)] = 3; b[cell(3, 2)] = 2; b[cell(2, 1)] = 1; b[cell(2, 3)] = 3;
    m.witches = [[cell(1, 3), cell(3, 3)], [cell(1, 1), cell(3, 1)]];
    return m;
  }
  if (name === 'full') {
    for (let c = 0; c < 25; c++) b[c] = 3;
    for (const c of [0, 6, 12, 18, 24, 3, 7, 11, 21]) b[c] = 4;
    m.witches = [[cell(1, 0), cell(3, 0)], [cell(1, 4), cell(3, 4)]];
    m.marks = [{ cell: cell(0, 1), kind: 'move' }, { cell: cell(2, 3), kind: 'build' }, { cell: cell(4, 4), kind: 'charm' }, { cell: cell(2, 0), kind: 'witch' }, { cell: cell(2, 2), kind: 'last' }];
    return m;
  }
  if (name === 'win') {
    b[cell(2, 1)] = 3;
    m.witches[0][0] = cell(2, 1);
    m.winner = { seat: 0, w: 0 };
    return m;
  }
  return m;
}

interface Hooks { model: BoardModel; cue: Cue | null; camera: CameraMode; reduced: boolean; mounted: boolean }
let setHooks: ((h: Partial<Hooks>) => void) | null = null;
let handle: BoardHandle | null = null;
const taps: { cell: number; exact: boolean }[] = [];
let busy = false;

(window as unknown as Record<string, unknown>).__h = {
  set: (m: Partial<BoardModel>) => setHooks?.({ model: { ...cur.model, ...m } as BoardModel, cue: null }),
  scenario: (n: string) => setHooks?.({ model: scenario(n), cue: null }),
  cue: (m: Partial<BoardModel>, cue: Cue) => setHooks?.({ model: { ...cur.model, ...m } as BoardModel, cue }),
  camera: (c: CameraMode) => setHooks?.({ camera: c }),
  reduced: (r: boolean) => setHooks?.({ reduced: r }),
  mount: (on: boolean) => setHooks?.({ mounted: on }),
  handle: () => handle,
  taps: () => taps,
  busy: () => busy,
  get model() { return cur.model; },
};
const cur: Hooks = { model: scenario(q.get('s') ?? 'mid'), cue: null, camera: q.get('top') ? 'top' : 'orbit', reduced: q.has('reduced'), mounted: true };

function App() {
  const [h, setH] = useState<Hooks>(cur);
  useEffect(() => { setHooks = (p) => { Object.assign(cur, p); setH({ ...cur }); }; return () => { setHooks = null; }; }, []);
  return (
    <>
      <div id="frame" data-testid="board" data-play-area style={{ width: W, height: H }}>
        {h.mounted && <Board3D model={h.model} cue={h.cue} camera={h.camera} reducedMotion={h.reduced}
          onTap={(c, exact) => taps.push({ cell: c, exact })}
          onHandle={(x) => { handle = x; }}
          onBusy={(b) => { busy = b; }} />}
      </div>
      <div className="bar">
        <button data-testid="btn-view-reset" onClick={() => handle?.resetView()}>reset</button>
        <button data-testid="btn-view-top" onClick={() => setHooks?.({ camera: cur.camera === 'top' ? 'orbit' : 'top' })}>top</button>
      </div>
    </>
  );
}
createRoot(document.getElementById('root') as HTMLElement).render(<App />);
