// A stand-in so that the project builds. Step 0 (docs/PLAN.md 12) replaces it with the real App.
import { createRoot } from 'react-dom/client';
import { GAME_NAME } from './content/names.ts';

createRoot(document.getElementById('root') as HTMLElement).render(<h1>{GAME_NAME}</h1>);
