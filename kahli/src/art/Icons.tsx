// Small inline icons (docs/PLAN.md 10.4). 24x24 box, stroke in `currentColor`; no emoji, no font glyphs.
import type { ReactElement } from 'react';

export type IconName = 'log' | 'help' | 'undo' | 'enlarge' | 'bag' | 'tick' | 'cross';

const PATHS: Record<IconName, ReactElement> = {
  log: <path d="M5 7h2M10 7h9M5 12h2M10 12h9M5 17h2M10 17h9" />,
  help: <><path d="M9 9.2C9 7.5 10.4 6.5 12 6.5s3 1 3 2.6c0 1.9-3 2.3-3 4.4" /><circle cx="12" cy="17.4" r=".6" fill="currentColor" /></>,
  undo: <path d="M9 6L4.5 10.5L9 15M5 10.5h8.5a5 5 0 0 1 0 10H11" />,
  enlarge: <path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" />,
  bag: <><path d="M8 9.5C8 7 9.2 5.5 12 5.5s4 1.5 4 4" /><path d="M7.5 9.5h9l1.5 9.2a1.2 1.2 0 0 1-1.2 1.4H7.2A1.2 1.2 0 0 1 6 18.7z" /><path d="M9.5 13h5" /></>,
  tick: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  cross: <path d="M6 6l12 12M18 6L6 18" />,
};

export function Icon({ name, size = 22 }: { name: IconName; size?: number }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" data-icon={name} style={{ display: 'block', flex: 'none' }}>
      {PATHS[name]}
    </svg>
  );
}
