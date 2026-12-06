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
// WS-A adds './styles/game.css'; WS-B adds './styles/shell.css' and './styles/finale.css' here, after base.css.
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { openOnline, setHoldOnline, startLocal, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { hasSavedSession } from './state/profile';
import { useApp } from './state/store';

installViewportGuards();
// WS-B: `installToasts()` (src/game/toasts.ts) goes here.
const params = urlParams();
const debug = params.has('debug');
if (debug) { installDebugApi(); useApp.setState({ debug: true }); }

// ?solo=kind|sly and ?hotseat start a local game at once (docs/PLAN.md 3); the debug API and the e2e tests rely on them.
const solo = params.get('solo');
if (solo === 'kind' || solo === 'sly') { setHoldOnline(true); void startLocal('solo', { level: solo }); }
else if (params.has('hotseat')) { setHoldOnline(true); void startLocal('hotseat'); }
else if (hasSavedSession()) void openOnline();

// ?gallery («Сонник») is WS-B's: it renders its own screen here.
createRoot(document.getElementById('root') as HTMLElement).render(<App />);
