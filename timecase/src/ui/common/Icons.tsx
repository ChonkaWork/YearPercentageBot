// Small line icons (24 x 24, currentColor). No text: labels come from the caller.
import type { ReactElement } from 'react';

const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const IconClose = (): ReactElement => <svg {...base}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const IconBack = (): ReactElement => <svg {...base}><path d="M15 5l-7 7 7 7" /></svg>;
export const IconHint = (): ReactElement => <svg {...base}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.1 1-1.1 1.8M12 17v.01" /></svg>;
export const IconPin = (): ReactElement => <svg {...base}><path d="M9 3h6l-1 6 3 3H7l3-3-1-6zM12 12v9" /></svg>;
export const IconPlus = (): ReactElement => <svg {...base}><path d="M12 5v14M5 12h14" /></svg>;
export const IconMinus = (): ReactElement => <svg {...base}><path d="M5 12h14" /></svg>;
export const IconSwap = (): ReactElement => <svg {...base}><path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" /></svg>;
export const IconRotate = (): ReactElement => <svg {...base}><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" /></svg>;
