// Tab bar icons (24 x 24, currentColor). No text: labels come from uk.ts.
import type { ReactElement } from 'react';
import type { Tab } from '../../state/store';

const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export function TabIcon({ tab }: { tab: Tab }): ReactElement {
  if (tab === 'scene') return <svg {...base}><path d="M3 20h18M5 20V9l7-5 7 5v11M9 20v-6h6v6" /></svg>;
  if (tab === 'clock') return <svg {...base}><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></svg>;
  if (tab === 'papers') return <svg {...base}><path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" /></svg>;
  return <svg {...base}><path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12M9 8h6" /></svg>;
}
