import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/700-italic.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installViewportGuards } from './platform';
import { mountRenderHarness } from './render/harness';
import { flags } from './shared/flags';

installViewportGuards();

const rootEl = document.getElementById('root');
if (rootEl) {
  if (flags.harness === 'render') mountRenderHarness(rootEl, flags.track, flags.seed);
  else createRoot(rootEl).render(<App />);
}
