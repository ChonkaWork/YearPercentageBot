import '@fontsource/yeseva-one/cyrillic-400.css';
import '@fontsource/yeseva-one/latin-400.css';
import '@fontsource/nunito/cyrillic-400.css';
import '@fontsource/nunito/cyrillic-700.css';
import '@fontsource/nunito/cyrillic-800.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/game.css';
import './styles/sheets.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { FIXTURES, createFixtureSession, type FixtureName } from './game/fixtures';
import { attach, openOnline, setHoldOnline, startLocal, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { hasSavedSession, loadName } from './state/profile';
import { useApp } from './state/store';

installViewportGuards();
const params = urlParams();
const debug = params.has('debug');
if (debug) { installDebugApi(); useApp.setState({ debug: true }); }

const bot = params.get('bot');
const fixture = params.get('fixture');
if (debug && fixture && (FIXTURES as readonly string[]).includes(fixture)) {
  setHoldOnline(true);
  attach(createFixtureSession(fixture as FixtureName, loadName()), 'local');
  if (fixture === 'market') useApp.getState().openSheet({ k: 'market' });
} else if (bot === 'greedy' || bot === 'smart') { setHoldOnline(true); void startLocal('bot', { level: bot }); }
else if (params.has('hotseat')) { setHoldOnline(true); void startLocal('hotseat'); }
else if (hasSavedSession()) void openOnline();

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
