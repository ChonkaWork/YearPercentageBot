import '@fontsource/amatic-sc/cyrillic-700.css';
import '@fontsource/amatic-sc/latin-700.css';
import '@fontsource/alegreya/cyrillic-400.css';
import '@fontsource/alegreya/cyrillic-700.css';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/game.css';
import './styles/reveal.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { openOnline, setHoldOnline, startLocal, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { hasSavedSession } from './state/profile';
import { useApp } from './state/store';

installViewportGuards();
const params = urlParams();
const debug = params.has('debug');
if (debug) { installDebugApi(); useApp.setState({ debug: true }); }

const bot = params.get('bot');
if (bot === 'greedy' || bot === 'strong') { setHoldOnline(true); void startLocal('bot', { level: bot }); }
else if (params.has('hotseat')) { setHoldOnline(true); void startLocal('hotseat'); }
else if (hasSavedSession()) void openOnline();

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
