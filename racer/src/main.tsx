import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/700-italic.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createRace } from './engine';
import { installViewportGuards } from './platform';
import { createRenderer } from './render';
import { flags } from './shared/flags';
import { makeEntries } from './shared/testkit';
import type { TrackId } from './shared/types';

installViewportGuards();

function mountRenderHarness(root: HTMLElement): void {
  // WS4 replaces this with src/render/harness.ts (camera flies along the track).
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block';
  root.appendChild(canvas);
  const r = createRenderer(canvas);
  const race = createRace({
    trackId: (flags.track || 'saltglass-1') as TrackId,
    seed: flags.seed ?? 1,
    mode: 'solo',
    localSlot: 7,
    entries: makeEntries('solo'),
  });
  const resize = (): void => r.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  window.addEventListener('resize', resize);
  resize();
  r.setScene(race);
  const frame = (now: number): void => {
    r.draw(race, 0, now, false);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

const rootEl = document.getElementById('root');
if (rootEl) {
  if (flags.harness === 'render') mountRenderHarness(rootEl);
  else createRoot(rootEl).render(<App />);
}
