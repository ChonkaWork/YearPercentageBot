// Dev-only entry (/dev.html): the gallery and table fixtures before the app shell lands. Not part of the build.
import '@fontsource/yeseva-one/cyrillic-400.css';
import '@fontsource/yeseva-one/latin-400.css';
import '@fontsource/nunito/cyrillic-600.css';
import '@fontsource/nunito/cyrillic-800.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-800.css';
import '../styles/game.css';
import { createRoot } from 'react-dom/client';
import { Gallery } from '../art/Gallery.tsx';

createRoot(document.getElementById('root') as HTMLElement).render(<Gallery />);
