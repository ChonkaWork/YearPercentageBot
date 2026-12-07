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
import './styles/shell.css';
import './styles/finale.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installToasts } from './game/toasts';
import { openOnline, setHoldOnline, startLocal, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { hasSavedSession } from './state/profile';
import { useApp } from './state/store';
import { GalleryScreen } from './ui/screens/GalleryScreen';

installViewportGuards();
installToasts();
const params = urlParams();
const debug = params.has('debug');
// the debug API (engine, bots) is its own chunk: players never load it
if (debug) { void import('./game/debugApi').then((m) => m.installDebugApi()); useApp.setState({ debug: true }); }

// ?solo=kind|sly and ?hotseat start a local game at once (docs/PLAN.md 3); the debug API and the e2e tests rely on them.
const solo = params.get('solo');
if (params.has('gallery')) { /* «Сонник» has no game state: no session is opened */ }
else if (solo === 'kind' || solo === 'sly') { setHoldOnline(true); void startLocal('solo', { level: solo }); }
else if (params.has('hotseat')) { setHoldOnline(true); void startLocal('hotseat'); }
else if (hasSavedSession()) void openOnline();

createRoot(document.getElementById('root') as HTMLElement).render(params.has('gallery') ? <GalleryScreen /> : <App />);
