import '@fontsource/caveat/400.css';
import '@fontsource/caveat/700.css';
import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/700.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const css = document.createElement('style');
css.textContent = `
  html, body, #root { margin: 0; height: 100%; background: #1d1733; color: #f4d58d; }
  .placeholder { min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px; box-sizing: border-box; }
  .placeholder h1 { font-family: 'Caveat', cursive; font-weight: 700; font-size: 64px; margin: 0; }
  .placeholder .sub { font-family: 'Alegreya', serif; font-style: italic; margin: 8px 0 0; }
  .placeholder .tag { font-family: 'Alegreya', serif; max-width: 28em; }
`;
document.head.appendChild(css);

createRoot(document.getElementById('root') as HTMLElement).render(<App />);
