import '@fontsource/rubik/cyrillic-500.css';
import '@fontsource/rubik/cyrillic-ext-500.css';
import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/cyrillic-700.css';
import '@fontsource/rubik/cyrillic-ext-700.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/rubik/cyrillic-900.css';
import '@fontsource/rubik/cyrillic-ext-900.css';
import '@fontsource/rubik/latin-900.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/game.css';
import './styles/tips.css';
import './styles/shell.css';
import './styles/reveal.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { openOnline, setHoldOnline, startLocal, urlParams } from './game/sessionHost';
import { installToasts } from './game/toasts';
import { installViewportGuards } from './platform';
import { hasSavedSession } from './state/profile';
import { useApp } from './state/store';

const root = createRoot(document.getElementById('root') as HTMLElement);
const params = urlParams();
const debug = params.has('debug');

if (debug && params.has('gallery')) {
  // the art page (PLAN 10.9), not part of the app: it scrolls, unlike the game
  document.body.style.overflow = 'auto';
  void import('./art/Gallery').then(({ Gallery }) => root.render(<Gallery />));
} else {
  installViewportGuards();
  installToasts();
  if (debug) { installDebugApi(); useApp.setState({ debug: true }); }
  // ?bot=greedy|strong and ?hotseat start a local game at once, `&seed=<n>`, `&botdelay=<ms>`; a reload of such an address
  // continues the saved game of the same kind, so that a reloaded phone is where it was
  const bot = params.get('bot');
  if (bot === 'greedy' || bot === 'strong') { setHoldOnline(true); void startLocal('bot', { level: bot, resume: true }); }
  else if (params.has('hotseat')) { setHoldOnline(true); void startLocal('hotseat', { resume: true }); }
  else if (hasSavedSession()) void openOnline();
  root.render(<App />);
}
