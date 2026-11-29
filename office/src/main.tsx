import '@fontsource/rubik/cyrillic-400.css';
import '@fontsource/rubik/cyrillic-500.css';
import '@fontsource/rubik/cyrillic-700.css';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/caveat/cyrillic-500.css';
import '@fontsource/caveat/latin-500.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/game.css';
import { createRoot } from 'react-dom/client';
import { UI } from './content/uk';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { attach, openOnline, setHoldOnline, startSolo, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { hasSavedSession, loadName, savedLocal } from './state/profile';
import { useApp } from './state/store';

installViewportGuards();
const params = urlParams();
const debug = params.has('debug');
if (debug) { installDebugApi(); useApp.setState({ debug: true }); }

const fixture = debug ? params.get('fixture') : null;
const solo = debug ? params.get('solo') : null;
if (fixture) {
  setHoldOnline(true);
  void import('./ui/fixtures').then((m) => { const s = m.createFixtureSession(fixture); if (s) attach(s, 'fixture'); });
} else if (solo === 'intern' || solo === 'assistant' || solo === 'manager') {
  setHoldOnline(true);
  void startSolo(solo, loadName() || UI.nameDefault);
} else if (hasSavedSession()) void openOnline();
else if (savedLocal()) { setHoldOnline(true); void startSolo(savedLocal()!.level, loadName() || UI.nameDefault); }

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
