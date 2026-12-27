import '@fontsource/rubik/cyrillic-500.css';
import '@fontsource/rubik/cyrillic-ext-500.css';
import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/cyrillic-700.css';
import '@fontsource/rubik/cyrillic-ext-700.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/rubik/cyrillic-900.css';
import '@fontsource/rubik/cyrillic-ext-900.css';
import '@fontsource/rubik/latin-900.css';
import { createRoot } from 'react-dom/client';

// ?debug&gallery: the art page; not part of the app. The app itself arrives with step 0.
const root = createRoot(document.getElementById('root') as HTMLElement);
void import('./art/Gallery').then(({ Gallery }) => root.render(<Gallery />));
