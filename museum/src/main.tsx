import '@fontsource/bitter/cyrillic-700.css';
import '@fontsource/bitter/latin-700.css';
import '@fontsource/bitter/cyrillic-800.css';
import '@fontsource/bitter/latin-800.css';
import '@fontsource/golos-text/cyrillic-500.css';
import '@fontsource/golos-text/latin-500.css';
import '@fontsource/golos-text/cyrillic-700.css';
import '@fontsource/golos-text/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/table.css';
import './styles/tips.css';
import './styles/shell.css';
import './styles/result.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { installDebugApi } from './game/debugApi.ts';
import { openOnline, setHoldOnline, startLocal, urlParams } from './game/sessionHost.ts';
import { installToasts } from './game/toasts.ts';
import { installViewportGuards } from './platform/index.ts';
import { hasSavedSession } from './state/profile.ts';
import { useApp } from './state/store.ts';

const root = createRoot(document.getElementById('root') as HTMLElement);
const params = urlParams();
const debug = params.has('debug');

if (debug && params.has('gallery')) {
  // the art page, not part of the game: it scrolls
  document.body.style.overflow = 'auto';
  void import('./art/index.ts').then(({ Gallery }) => root.render(<Gallery />));
} else {
  installViewportGuards();
  installToasts();
  if (debug) { installDebugApi(); useApp.setState({ debug: true }); }
  // ?bot and ?hotseat start a local game at once, `&seed=<n>`, `&night=<n>`, `&botdelay=<ms>`; a reload of such an address
  // continues the saved game of the same kind, so that a reloaded phone is where it was
  if (params.has('bot')) { setHoldOnline(true); void startLocal('bot', { resume: true }); }
  else if (params.has('hotseat')) { setHoldOnline(true); void startLocal('hotseat', { resume: true }); }
  else if (hasSavedSession()) void openOnline();
  root.render(<App />);
}
