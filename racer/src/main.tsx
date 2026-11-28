import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/700-italic.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { audio } from './audio';
import { getTrack, isCarUnlocked, isPaintUnlocked } from './content';
import { installDebugApi } from './game/debugApi';
import { installViewportGuards } from './platform';
import { mountRenderHarness } from './render/harness';
import { flags } from './shared/flags';
import { detectSettingsEnv, flushSaves, initGame, parseSlot } from './state';

installViewportGuards();

function trackKm(id: Parameters<typeof getTrack>[0]): number {
  let seg = 0;
  for (const s of getTrack(id).sections) seg += s.len;
  return (seg * 4) / 1000;
}

initGame({
  slot: parseSlot(new URLSearchParams(location.search).get('slot')),
  env: detectSettingsEnv(),
  unlocks: { isCarUnlocked, isPaintUnlocked },
  raceKm: trackKm,
});

// audio can only start from a gesture; keep trying until the context runs
const unlockAudio = (): void => audio.unlock();
window.addEventListener('pointerdown', unlockAudio, true);
window.addEventListener('keydown', unlockAudio, true);

window.addEventListener('pagehide', flushSaves);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSaves();
});

if (flags.debug) (window as unknown as { __agr: unknown }).__agr = installDebugApi();

const rootEl = document.getElementById('root');
if (rootEl) {
  if (flags.harness === 'render') mountRenderHarness(rootEl, flags.track, flags.seed);
  else createRoot(rootEl).render(<App />);
}
