// Placeholder so that `npm run build` passes from the first commit. WS2 replaces this file.
import { createRoot } from 'react-dom/client';
import { UK } from './content/uk.ts';

createRoot(document.getElementById('root')!).render(<h1>{UK.appTitle}</h1>);
