// Small line icons for the buttons. Stroke follows `currentColor`.
export const RotateIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4v5h-5" /></svg>
);
export const MirrorIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18" strokeDasharray="2 3" /><path d="M9 7L3 17h6z" /><path d="M15 7l6 10h-6z" /></svg>
);
export const UndoIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7L4 12l5 5" /><path d="M4 12h10a6 6 0 0 1 6 6" /></svg>
);
export const CheckIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
export const CloseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const BackIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
);
export const DotsIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2.2" /><circle cx="12" cy="12" r="2.2" /><circle cx="19" cy="12" r="2.2" /></svg>
);

/** A feather quill (drawing) in ink and gold. */
export const Quill = ({ wiggle = false }: { wiggle?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={wiggle ? 'quill-wiggle' : undefined}>
    <path d="M20 3C13 4 8 8 7 15l-2 5 5-3c7-1 10-7 10-14z" fill="#f1e3c2" stroke="#2b2140" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M5 20L14 10" stroke="#2b2140" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/** A wax seal with a tick (done). */
export const Seal = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2l2.2 2 3-.4 1 2.8 2.6 1.5-.8 3 1.4 2.6-2.3 2-.2 3-3 .4L12 22l-2.2-2-3 .4-1-2.8-2.6-1.5.8-3L2.6 10.5l2.3-2 .2-3 3-.4z" fill="#c2402e" stroke="#7a2a1c" strokeWidth="1" />
    <path d="M8 12.5l3 3 5-6" fill="none" stroke="#ffe9d2" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** A rosette (an order that somebody has). */
export const Rosette = ({ own }: { own: boolean }) => (
  <svg className="rosette" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8 14l-3 8 5-2 2 3 2-9z M16 14l3 8-5-2-2 3-2-9z" fill={own ? '#2f6bb0' : '#a23a2a'} stroke="#2b2140" strokeWidth="1" strokeLinejoin="round" />
    <circle cx="12" cy="9" r="7" fill={own ? '#e9b44c' : '#d8b4a8'} stroke="#2b2140" strokeWidth="1.2" />
    <circle cx="12" cy="9" r="3.4" fill={own ? '#fff1c2' : '#f4e2dc'} stroke="#2b2140" strokeWidth="1" />
  </svg>
);
