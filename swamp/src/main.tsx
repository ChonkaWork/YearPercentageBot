import '@fontsource/amatic-sc/cyrillic-700.css';
import '@fontsource/amatic-sc/latin-700.css';
import '@fontsource/alegreya-sans/cyrillic-400.css';
import '@fontsource/alegreya-sans/cyrillic-700.css';
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/game.css';
import './styles/board.css';
import './styles/reveal.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { attach, openOnline, setHoldOnline, startLocal, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { hasSavedSession } from './state/profile';
import { useApp } from './state/store';

installViewportGuards();
const params = urlParams();
const debug = params.has('debug');
if (debug) { installDebugApi(); useApp.setState({ debug: true }); }

const fixture = debug ? params.get('fixture') : null;
const bot = params.get('bot');
if (fixture) {
  setHoldOnline(true);
  void import('./ui/fixtures').then((m) => { const s = m.createFixtureSession(fixture); if (s) attach(s, 'fixture'); });
} else if (bot === 'toad' || bot === 'crone') { setHoldOnline(true); void startLocal('bot', { bot }); }
else if (params.has('hotseat')) { setHoldOnline(true); void startLocal('hotseat'); }
else if (hasSavedSession()) void openOnline();

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
