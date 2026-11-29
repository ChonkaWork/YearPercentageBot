// Placeholder entry (WS3 replaces it). Renders the title string only; never imports case content.
import { createRoot } from 'react-dom/client';
import { UK } from './content/uk';

createRoot(document.getElementById('root')!).render(<h1>{UK.appTitle}</h1>);
