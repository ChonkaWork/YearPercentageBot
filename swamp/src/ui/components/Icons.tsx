// Inline SVG icons (stroke style, currentColor). Decorative: aria-hidden. No emoji in the UI.
import type { ReactElement } from 'react';

const P = { viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false } as const;

export const IconRotate = (): ReactElement => (<svg {...P}><path d="M19 12a7 7 0 1 1-2.3-5.2" /><path d="M19 4v4.5h-4.5" /></svg>);
export const IconCheck = (): ReactElement => (<svg {...P}><path d="M5 12.5l4.5 4.5L19 7" /></svg>);
export const IconClose = (): ReactElement => (<svg {...P}><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const IconMenu = (): ReactElement => (<svg {...P}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const IconBack = (): ReactElement => (<svg {...P}><path d="M15 5l-7 7 7 7" /></svg>);
export const IconChevron = (): ReactElement => (<svg {...P}><path d="M9 5l7 7-7 7" /></svg>);
export const IconHelp = (): ReactElement => (<svg {...P}><path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5v.5" /></svg>);
