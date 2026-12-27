import '@fontsource/yeseva-one/cyrillic-400.css';
import '@fontsource/yeseva-one/cyrillic-ext-400.css';
import '@fontsource/yeseva-one/latin-400.css';
import '@fontsource/nunito/cyrillic-600.css';
import '@fontsource/nunito/cyrillic-ext-600.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/cyrillic-800.css';
import '@fontsource/nunito/cyrillic-ext-800.css';
import '@fontsource/nunito/latin-800.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/game.css';
import './styles/tiling.css';
import './styles/reveal.css';
import './styles/shell.css';
import './styles/tips.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { installToasts } from './game/toasts';
import { openOnline, setHoldOnline, startLocal, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { hasSavedSession } from './state/profile';
import { useApp } from './state/store';

installViewportGuards();
installToasts();
const params = urlParams();
const debug = params.has('debug');
if (debug) { installDebugApi(); useApp.setState({ debug: true }); }

// ?bot=greedy|strong and ?hotseat start a local game at once (docs/PLAN.md 9.2), `&free` on the free stove, `&seed=<n>`;
// the debug API and the e2e tests rely on them.
const bot = params.get('bot');
if (bot === 'greedy' || bot === 'strong') { setHoldOnline(true); void startLocal('bot', { level: bot }); }
else if (params.has('hotseat')) { setHoldOnline(true); void startLocal('hotseat'); }
else if (hasSavedSession()) void openOnline();

// ?debug&gallery: the art page (WS-A); not part of the app
if (debug && params.has('gallery')) {
  void import('./art/Gallery').then(({ Gallery }) => createRoot(document.getElementById('root') as HTMLElement).render(<Gallery />));
} else {
  createRoot(document.getElementById('root') as HTMLElement).render(<App />);
}
