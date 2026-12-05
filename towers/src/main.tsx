import '@fontsource/amatic-sc/cyrillic-700.css';
import '@fontsource/amatic-sc/latin-700.css';
import '@fontsource/alegreya/cyrillic-400.css';
import '@fontsource/alegreya/latin-400.css';
import '@fontsource/alegreya/cyrillic-700.css';
import '@fontsource/alegreya/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/game.css';
import './styles/sheets.css';
import './styles/pick.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { installDebugApi } from './game/debugApi.ts';
import { lastTurnToasts, presenceToast } from './game/lastTurn.ts';
import { openOnline, setHoldOnline, snapshotHooks, startLocal, urlParams } from './game/sessionHost.ts';
import { installViewportGuards } from './platform';
import { hasSavedSession } from './state/profile.ts';
import { useApp } from './state/store.ts';

installViewportGuards();
snapshotHooks.push((prev, next) => {
  const ui = useApp.getState();
  for (const t of lastTurnToasts(prev, next)) ui.pushToast(t);
  const p = presenceToast(prev, next);
  if (p) ui.pushToast(p);
});
const params = urlParams();
if (params.has('debug')) { installDebugApi(); useApp.setState({ debug: true }); }

// ?bot=greedy|strong and ?hotseat start a local game at once; `&charms=1` and `&seed=N` go with them (docs/PLAN.md 9.2).
const bot = params.get('bot');
const powers = params.get('charms') === '1';
if (bot === 'greedy' || bot === 'strong') { setHoldOnline(true); void startLocal('bot', { level: bot, powers }); }
else if (params.has('hotseat')) { setHoldOnline(true); void startLocal('hotseat', { powers }); }
else if (hasSavedSession()) void openOnline();

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
