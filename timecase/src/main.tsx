import '@fontsource/alegreya/cyrillic-400.css';
import '@fontsource/alegreya/cyrillic-ext-400.css';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/cyrillic-700.css';
import '@fontsource/alegreya/cyrillic-ext-700.css';
import '@fontsource/alegreya/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/shell.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { openOnline, setHoldOnline, startSolo, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { hasSavedSession } from './state/profile';
import { useApp } from './state/store';

installViewportGuards();
const params = urlParams();
const debug = params.has('debug');
if (debug) { installDebugApi(); useApp.setState({ debug: true }); }

// ?solo starts one game with both seats on this device at once (docs/PLAN.md 3.7); the debug API and the e2e tests rely on it.
if (params.has('solo')) { setHoldOnline(true); void startSolo(); }
else if (hasSavedSession()) void openOnline();

// ?glyphs: the sixteen glyphs at three sizes on one page; not part of the app
if (params.has('glyphs')) {
  void import('./art/GlyphGallery').then(({ GlyphGallery }) => createRoot(document.getElementById('root') as HTMLElement).render(<GlyphGallery />));
} else {
  createRoot(document.getElementById('root') as HTMLElement).render(<App />);
}
