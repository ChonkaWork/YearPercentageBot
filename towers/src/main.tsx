// Placeholder so that `npm run build` passes before the UI exists. WS1 replaces this file (docs/PLAN.md 13).
import { createRoot } from 'react-dom/client';
import { UK } from './content/uk';

createRoot(document.getElementById('root') as HTMLElement).render(<h1>{UK.appTitle}</h1>);
