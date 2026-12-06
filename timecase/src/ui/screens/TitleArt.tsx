// The mantel clock on the title (hands at 9:45) and the time link on the brief. Pure drawing, no text.
import type { ReactElement } from 'react';

export function TitleClock(): ReactElement {
  const ticks = Array.from({ length: 12 }, (_, i) => i);
  return (
    <svg className="title-clock" viewBox="0 0 200 200" role="img" aria-hidden="true">
      <defs>
        <radialGradient id="tc-glow" cx="50%" cy="46%" r="55%"><stop offset="0" stopColor="#c9a45a" stopOpacity=".28" /><stop offset="1" stopColor="#c9a45a" stopOpacity="0" /></radialGradient>
        <linearGradient id="tc-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a3524" /><stop offset="1" stopColor="#2a1d13" /></linearGradient>
      </defs>
      <circle cx="100" cy="92" r="96" fill="url(#tc-glow)" />
      <path d="M44 176V74a56 56 0 0 1 112 0v102z" fill="url(#tc-wood)" stroke="#c9a45a" strokeWidth="2.5" />
      <rect x="34" y="176" width="132" height="14" rx="3" fill="#2a1d13" stroke="#c9a45a" strokeWidth="2" />
      <circle cx="100" cy="86" r="42" fill="#f1e6cc" stroke="#c9a45a" strokeWidth="3" />
      {ticks.map((i) => <line key={i} x1="100" y1="50" x2="100" y2={i % 3 === 0 ? 58 : 54} stroke="#2a2118" strokeWidth={i % 3 === 0 ? 3 : 1.6} transform={`rotate(${i * 30} 100 86)`} />)}
      <line x1="100" y1="86" x2="100" y2="62" stroke="#2a2118" strokeWidth="4.5" strokeLinecap="round" transform="rotate(292.5 100 86)" />
      <line x1="100" y1="86" x2="100" y2="53" stroke="#2a2118" strokeWidth="3" strokeLinecap="round" transform="rotate(270 100 86)" />
      <circle cx="100" cy="86" r="4" fill="#c9a45a" />
      <rect x="76" y="140" width="48" height="30" rx="6" fill="#14161c" stroke="#c9a45a" strokeWidth="1.5" />
      <g className="pendulum"><line x1="100" y1="142" x2="100" y2="158" stroke="#c9a45a" strokeWidth="1.6" /><circle cx="100" cy="161" r="5" fill="#c9a45a" /></g>
    </svg>
  );
}

/** Two small clocks, one in each time, and the signal between them. */
export function TimeLink(): ReactElement {
  return (
    <svg className="time-link" viewBox="0 0 300 40" aria-hidden="true">
      <line x1="42" y1="20" x2="258" y2="20" stroke="currentColor" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" opacity=".6" />
      <circle className="signal" cx="42" cy="20" r="4.5" fill="currentColor" />
      <circle cx="150" cy="20" r="11" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M150 13v7l4 3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
