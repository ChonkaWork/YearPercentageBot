// Dev harness: the clock alone, driven by hand-built ClockModel states (no app, no engine). Open /src/clock/dev/clock.html on the dev server.
// ?side=past|present, ?w=360&h=480 sets the frame, ?flat forces the flat clock. `window.__h` drives it from Playwright.
import '../../styles/tokens.css';
import '../../styles/base.css';
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { ClockHost } from '../ClockHost';
import type { ClockHandle, ClockModel } from '../api';
import { useApp } from '../../state/store';
import case_ from '../../content/case.json';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w') ?? 360), H = Number(q.get('h') ?? 480);
const side = (q.get('side') ?? 'past') as 'past' | 'present';
const inscriptions = (case_ as unknown as { clock: { inscriptions: Record<'past' | 'present', ClockModel['inscriptions']> } }).clock.inscriptions;
const signs = (case_ as unknown as { clock: { signs: ClockModel['signs'] } }).clock.signs;
const rosettes = (case_ as unknown as { clock: { rosettes: NonNullable<ClockModel['rosettes'][number]>[] } }).clock.rosettes;

export function baseModel(s: 'past' | 'present'): ClockModel {
  return {
    side: s, hands: { h: 9, m: 45 }, preview: null,
    signs: s === 'past' ? signs : signs.map((x, i) => (i >= 10 ? x : null)),
    rosettes: s === 'past' ? rosettes : [null, null, null, null],
    pressed: 0, drawer: 'unlocked', drawerOpen: false, drawerItem: null, keyInDrawer: false, backOpen: false, bFlap: 'shut', tilted: false,
    inscriptions: inscriptions[s],
  };
}

declare global { interface Window { __h: { model: ClockModel; set(p: Partial<ClockModel>): void; handle: ClockHandle | null; taps: string[] } } }

function Harness(): JSX.Element {
  const [model, setModel] = useState<ClockModel>(() => {
    const m = baseModel(side);
    for (const kv of (q.get('m') ?? '').split(',')) {
      const [k, v] = kv.split('=');
      if (k === 'open') m.drawerOpen = true;
      if (k === 'back') m.backOpen = true;
      if (k === 'flap') m.bFlap = 'open';
      if (k === 'tilt') m.tilted = true;
      if (k === 'item') m.drawerItem = v || 'heart';
      if (k === 'key') m.keyInDrawer = true;
      if (k === 'h') { const [h, mi] = v.split(':').map(Number); m.hands = { h, m: mi }; }
    }
    return m;
  });
  const [handle, setHandle] = useState<ClockHandle | null>(null);
  const [taps] = useState<string[]>([]);
  useEffect(() => {
    window.__h = { model, set: (p) => setModel((m) => ({ ...m, ...p })), handle, taps };
  });
  const set = (p: Partial<ClockModel>): void => setModel((m) => ({ ...m, ...p }));
  const reduced = q.has('reduced');
  return (
    <div data-side={side}>
      <div className="bar">
        <button onClick={() => set({ drawerOpen: !model.drawerOpen })}>drawer</button>
        <button onClick={() => set({ backOpen: !model.backOpen })}>back</button>
        <button onClick={() => set({ bFlap: model.bFlap === 'open' ? 'shut' : 'open' })}>flap</button>
        <button onClick={() => set({ tilted: !model.tilted })}>tilt</button>
        <button onClick={() => set({ hands: { h: (model.hands.h % 12) + 1, m: model.hands.m } })}>+h</button>
        <button onClick={() => set({ hands: { h: model.hands.h, m: (model.hands.m + 5) % 60 } })}>+m</button>
        <button onClick={() => set({ preview: model.preview ? null : { h: 4, m: 10 } })}>preview 4:10</button>
        <select value={model.drawerItem ?? ''} onChange={(e) => set({ drawerItem: e.target.value || null })}>
          <option value="">no item</option><option value="heart">heart</option><option value="valer">valer</option><option value="mint">mint</option>
        </select>
        <button onClick={() => set({ keyInDrawer: !model.keyInDrawer })}>key</button>
        <button onClick={() => useApp.getState().pushToast('x')}>ui</button>
      </div>
      <div id="frame" style={{ width: W, height: H }}>
        <ClockHost model={model} reducedMotion={reduced} onTap={(p) => { taps.push(p); if (p === 'drawer') set({ drawerOpen: !model.drawerOpen }); if (p === 'backdoor' && side === 'present') set({ backOpen: !model.backOpen }); }} onHandle={setHandle}
          onTilt={(t) => set({ tilted: t, backOpen: t ? false : model.backOpen })} />
      </div>
    </div>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(<Harness />);
