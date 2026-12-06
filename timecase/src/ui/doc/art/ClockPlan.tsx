// `clockplan` (docs/PLAN.md 4.4): 1260 x 900. Two orthographic line drawings of the clock, front and back (door removed), with dimension lines and a scale.
// The four rosettes are plain empty circles and the sign ring is plain tick marks: the drawing shows no motif and no sign. No text literals.
import type { ReactElement } from 'react';
import type { ArtProps } from './index';

const INK = '#4b2f17';

/** Dimension line with arrow heads between two points on one axis, with extension lines. */
function Dim({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }): ReactElement {
  const horiz = y1 === y2;
  const a = horiz ? `M${x1} ${y1} l10 -4 v8z M${x2} ${y2} l-10 -4 v8z` : `M${x1} ${y1} l-4 10 h8z M${x2} ${y2} l-4 -10 h8z`;
  return <g stroke={INK} strokeWidth="1.3" fill={INK}><path d={`M${x1} ${y1} L${x2} ${y2}`} fill="none" /><path d={a} /></g>;
}

function Callout({ x, y, r = 22, letter }: { x: number; y: number; r?: number; letter: string }): ReactElement {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#f3e8cb" stroke={INK} strokeWidth="2.2" />
      <text x={x} y={y + 12} textAnchor="middle" className="art-t-clerk" fontSize="34" fill={INK}>{letter}</text>
    </g>
  );
}

export function ClockPlan({ labels }: ArtProps): ReactElement {
  const ticks = (cx: number, cy: number, r: number): ReactElement[] => Array.from({ length: 60 }, (_, i) => {
    const t = (i * 6 - 90) * Math.PI / 180; const l = i % 5 === 0 ? 14 : 6;
    return <path key={i} d={`M${cx + Math.cos(t) * r} ${cy + Math.sin(t) * r} L${cx + Math.cos(t) * (r - l)} ${cy + Math.sin(t) * (r - l)}`} stroke={INK} strokeWidth={i % 5 === 0 ? 2.2 : 1} />;
  });
  // the front view, centred on x = 320; the back view on x = 940
  return (
    <svg viewBox="0 0 1260 900" width="100%" role="img" aria-hidden="true" className="art-svg" data-art="clockplan">
      <defs>
        <pattern id="cp-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" stroke={INK} strokeWidth=".5" fill="none" opacity=".16" /></pattern>
        <pattern id="cp-cut" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V8" stroke={INK} strokeWidth="1" opacity=".5" /></pattern>
      </defs>
      <rect width="1260" height="900" fill="url(#cp-grid)" />
      <rect x="10" y="10" width="1240" height="880" fill="none" stroke={INK} strokeWidth="3" />
      <path d="M630 40 V780" stroke={INK} strokeWidth="1.2" strokeDasharray="14 6 3 6" opacity=".6" />
      {/* ---------- FRONT ---------- */}
      <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinejoin="round">
        {/* foot, plinth, frieze */}
        <rect x="120" y="700" width="400" height="22" />
        <rect x="136" y="610" width="368" height="90" />
        <rect x="150" y="560" width="340" height="50" />
        {/* the drawer front: a plain hidden line */}
        <rect x="224" y="628" width="192" height="52" strokeDasharray="6 6" strokeWidth="1.4" opacity=".55" />
        {/* four plain rosettes */}
        {[0, 1, 2, 3].map((i) => <g key={i}><circle cx={190 + i * 86.7} cy="585" r="19" /><circle cx={190 + i * 86.7} cy="585" r="9" strokeWidth="1.2" /></g>)}
        {/* the case, the arch */}
        <rect x="168" y="300" width="304" height="260" />
        <path d="M168 300 A152 152 0 0 1 472 300" />
        <rect x="190" y="322" width="260" height="222" strokeWidth="1.4" />
        {/* the raven's pedestal and a plain bird silhouette */}
        <rect x="296" y="132" width="48" height="16" />
        <path d="M262 132 Q276 96 304 98 Q316 82 336 92 Q352 90 358 100 L388 98 Q364 108 362 124 Q352 132 262 132Z" strokeWidth="2" />
        {/* the dial */}
        <circle cx="320" cy="400" r="104" strokeWidth="3.4" /><circle cx="320" cy="400" r="86" strokeWidth="1.2" />
        <g>{ticks(320, 400, 104)}</g>
        <path d="M320 400 L320 332 M320 400 L372 428" strokeWidth="5" strokeLinecap="round" />
        <circle cx="320" cy="400" r="7" fill={INK} />
        {/* maker plate */}
        <rect x="262" y="508" width="116" height="20" rx="3" strokeWidth="1.6" />
      </g>
      <g stroke={INK} strokeWidth="1.2" fill="none">
        <path d="M120 740 H520 M120 730 V750 M520 730 V750" />
        <path d="M80 100 V722 M70 100 H110 M70 722 H110" />
      </g>
      <Dim x1={120} y1={740} x2={520} y2={740} />
      <Dim x1={80} y1={100} x2={80} y2={722} />
      {/* callout a at the plinth */}
      <path d="M440 650 L560 806" stroke={INK} strokeWidth="1.8" fill="none" />
      <circle cx="440" cy="650" r="5" fill={INK} />
      <Callout x={572} y={820} letter={labels.a} />
      {/* ring and rosettes, with leaders */}
      <path d="M388 366 L440 122" stroke={INK} strokeWidth="1.6" fill="none" />
      <circle cx="388" cy="366" r="5" fill={INK} />
      <text x="412" y="108" className="art-t-clerk" fontSize="40" fill={INK} data-label="ring">{labels.ring}</text>
      <path d="M469 585 H506" stroke={INK} strokeWidth="1.6" fill="none" />
      <circle cx="469" cy="585" r="4" fill={INK} />
      <text x="512" y="600" className="art-t-clerk" fontSize="40" fill={INK} data-label="ros">{labels.ros}</text>
      <text x="130" y="66" className="art-t-clerk" fontSize="40" fill={INK}>{labels.front}</text>
      {/* ---------- BACK, the door removed ---------- */}
      <g fill="none" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" transform="translate(620 0)">
        <rect x="120" y="700" width="400" height="22" />
        <rect x="136" y="610" width="368" height="90" />
        <rect x="150" y="560" width="340" height="50" />
        <rect x="168" y="300" width="304" height="260" />
        <path d="M168 300 A152 152 0 0 1 472 300" />
        <rect x="296" y="132" width="48" height="16" />
        <path d="M378 132 Q364 96 336 98 Q324 82 304 92 Q288 90 282 100 L252 98 Q276 108 278 124 Q288 132 378 132Z" strokeWidth="2" />
        {/* the open back: the movement box, the rod, the bob */}
        <rect x="190" y="322" width="260" height="222" strokeWidth="1.4" fill="url(#cp-cut)" opacity=".45" />
        <rect x="270" y="346" width="100" height="100" fill="#f3e8cb" strokeWidth="2.4" />
        <circle cx="320" cy="396" r="30" strokeWidth="1.6" /><circle cx="320" cy="396" r="5" fill={INK} />
        <path d="M320 446 V528" strokeWidth="3" /><circle cx="320" cy="528" r="22" fill="#f3e8cb" strokeWidth="2.6" />
        <circle cx="320" cy="528" r="9" strokeWidth="1.2" />
        {/* the compartment under the pendulum */}
        <rect x="236" y="550" width="168" height="14" strokeWidth="2.4" />
        <path d="M236 557 H404" strokeWidth="1" strokeDasharray="4 4" />
        {/* the keyhole plate on the hinge side */}
        <rect x="438" y="420" width="18" height="40" rx="3" strokeWidth="1.8" /><circle cx="447" cy="434" r="4" strokeWidth="1.4" /><path d="M447 438 V450" strokeWidth="1.8" />
      </g>
      <g stroke={INK} strokeWidth="1.2" fill="none" transform="translate(620 0)">
        <path d="M120 740 H520 M120 730 V750 M520 730 V750" />
      </g>
      <Dim x1={740} y1={740} x2={1140} y2={740} />
      {/* callout b under the pendulum */}
      <path d="M876 566 L860 700 L1000 790" stroke={INK} strokeWidth="1.8" fill="none" />
      <circle cx="876" cy="566" r="5" fill={INK} />
      <Callout x={1022} y={800} letter={labels.b} />
      <text x="750" y="66" className="art-t-clerk" fontSize="40" fill={INK}>{labels.back}</text>
      <g>
        <path d="M200 876 H520" stroke={INK} strokeWidth="1.6" />
        {Array.from({ length: 5 }, (_, i) => <path key={i} d={`M${200 + i * 80} 868 V884`} stroke={INK} strokeWidth="1.6" />)}
      </g>
      <text x="540" y="884" className="art-t-clerk" fontSize="40" fill={INK} data-label="scale">{labels.scale}</text>
    </svg>
  );
}
