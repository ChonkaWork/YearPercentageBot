import '@fontsource/caveat/cyrillic-500.css';
import '@fontsource/caveat/cyrillic-700.css';
import '@fontsource/caveat/latin-500.css';
import '@fontsource/caveat/latin-700.css';
import '@fontsource/alegreya/cyrillic-400.css';
import '@fontsource/alegreya/cyrillic-700.css';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/game.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { openOnline, startSolo, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { hasSavedSession } from './state/profile';
import { useApp } from './state/store';

installViewportGuards();
const params = urlParams();
if (params.has('debug')) { installDebugApi(); useApp.setState({ debug: true }); }
if (params.has('solo')) void startSolo();
else if (hasSavedSession()) void openOnline();

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
