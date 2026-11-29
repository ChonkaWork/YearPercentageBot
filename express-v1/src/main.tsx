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
import './styles/board.css';
import './styles/shell2.css';
import './styles/night.css';
import './styles/reveal.css';
import './styles/game2.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installDebugApi } from './game/debugApi';
import { installDebugApi2 } from './game2/debugApi2';
import { hasSavedSeat, openOnline, slotParam, startLoop, urlParams } from './game/sessionHost';
import { installViewportGuards } from './platform';
import { flushSaves, initState, useGame } from './state';

installViewportGuards();
initState({ slot: slotParam() });
startLoop();
if (urlParams().has('debug')) { installDebugApi(); installDebugApi2(); }
// `?rules=night|pax` picks the ruleset of this page (stored like a click on the Title switch)
{
  const r = urlParams().get('rules');
  if (r === 'night' || r === 'pax') useGame.getState().updateSettings({ ruleset: r });
}
// a saved seat (reload, phone woke up, laptop restarted): rejoin the room at once
if (hasSavedSeat()) openOnline();
window.addEventListener('pagehide', flushSaves);
document.addEventListener('visibilitychange', () => { if (document.hidden) flushSaves(); });

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
