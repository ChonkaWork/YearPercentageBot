// Inline SVG icons (stroke style, currentColor). Decorative: aria-hidden.
import type { ReactElement } from 'react';

const P = { viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false } as const;

export const IconPin = (): ReactElement => (<svg {...P}><path d="M9 3h6l-1 6 3 3v2h-4v6l-1 1-1-1v-6H7v-2l3-3z" /></svg>);
export const IconKey = (): ReactElement => (<svg {...P}><circle cx="8" cy="12" r="4" /><path d="M12 12h9M18 12v4M21 12v3" /></svg>);
export const IconFootprints = (): ReactElement => (<svg {...P}><path d="M8 4c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM6 17h4M16 10c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5z" /></svg>);
export const IconBook = (): ReactElement => (<svg {...P}><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v13" /></svg>);
export const IconQuill = (): ReactElement => (<svg {...P}><path d="M20 4c-8 0-13 5-14 13l-2 3M20 4c0 7-4 11-11 11M9 15l4-4" /></svg>);
export const IconStar = (): ReactElement => (<svg {...P}><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" /></svg>);
export const IconFlag = (): ReactElement => (<svg {...P}><path d="M6 21V4M6 5h12l-2 4 2 4H6" /></svg>);
export const IconClose = (): ReactElement => (<svg {...P}><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const IconBack = (): ReactElement => (<svg {...P}><path d="M15 5l-7 7 7 7" /></svg>);
export const IconChevron = (): ReactElement => (<svg {...P} className="chev"><path d="M9 5l7 7-7 7" /></svg>);
export const IconHelp = (): ReactElement => (<svg {...P}><path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5v.5" /></svg>);
export const IconErase = (): ReactElement => (<svg {...P}><path d="M21 6H9l-6 6 6 6h12zM13 10l4 4M17 10l-4 4" /></svg>);
export const IconLock = (): ReactElement => (<svg {...P} className="lockico"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>);
export const IconCheck = (): ReactElement => (<svg {...P}><path d="M5 12.5l4.5 4.5L19 7" /></svg>);
