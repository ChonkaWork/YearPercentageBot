// `townmap` (docs/PLAN.md 4.4): 1260 x 1100. A surveyor's plan: the square with fourteen plots, three streets, the river, the church, the station,
// an arrow off the edge. Names are 40 px; house numbers are 13 px and only the plots in `labels` carry one. No text literals.
import type { ReactElement } from 'react';
import type { ArtProps } from './index';

type Plot = { n: number; x: number; y: number; w: number; h: number };

// the square, clockwise from the north-west corner: 1..3 north, 4..7 east, 8..10 south (east to west), 11..14 west (bottom to top)
const PLOTS: Plot[] = [
  { n: 1, x: 340, y: 220, w: 140, h: 80 }, { n: 2, x: 480, y: 220, w: 140, h: 80 }, { n: 3, x: 620, y: 220, w: 140, h: 80 },
  { n: 4, x: 760, y: 300, w: 80, h: 85 }, { n: 5, x: 760, y: 385, w: 80, h: 85 }, { n: 6, x: 760, y: 470, w: 80, h: 85 }, { n: 7, x: 760, y: 555, w: 80, h: 85 },
  { n: 8, x: 620, y: 640, w: 140, h: 80 }, { n: 9, x: 480, y: 640, w: 140, h: 80 }, { n: 10, x: 340, y: 640, w: 140, h: 80 },
  { n: 11, x: 260, y: 555, w: 80, h: 85 }, { n: 12, x: 260, y: 470, w: 80, h: 85 }, { n: 13, x: 260, y: 385, w: 80, h: 85 }, { n: 14, x: 260, y: 300, w: 80, h: 85 },
];
/** The numbers on the square itself; 4 and 9 belong to the plots on Shevchenka and Mlynska. */
const SQUARE_NUMBERED = [1, 3, 7, 10, 12];
const TREES: [number, number][] = [[400, 380], [440, 560], [690, 430], [640, 590], [372, 520], [715, 330], [1100, 330], [1140, 360], [1090, 400], [1180, 120], [880, 960], [940, 990], [200, 700], [180, 450], [150, 600], [1150, 850], [1190, 800], [1130, 920]];

export function TownMap({ labels }: ArtProps): ReactElement {
  return (
    <svg viewBox="0 0 1260 1100" width="100%" role="img" aria-hidden="true" className="art-svg" data-art="townmap">
      <defs>
        <pattern id="tm-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0V9" stroke="#6b4e2b" strokeWidth="1.1" opacity=".55" /></pattern>
        <pattern id="tm-water" width="26" height="12" patternUnits="userSpaceOnUse"><path d="M0 6 Q6.5 0 13 6 T26 6" stroke="#4d6f86" strokeWidth="1.2" fill="none" opacity=".6" /></pattern>
        <pattern id="tm-sleepers" width="10" height="24" patternUnits="userSpaceOnUse"><path d="M0 12 H10" stroke="#3a2a18" strokeWidth="3" /></pattern>
        <path id="tm-river-path" d="M1120 -10 C1110 150 1070 260 1040 400 C1010 540 990 640 900 760 C830 860 700 960 520 1010 C380 1050 200 1060 -10 1070" fill="none" />
        <path id="tm-shev-path" d="M840 262 C940 266 1060 258 1270 250" fill="none" />
        <path id="tm-mlyn-path" d="M545 735 C548 850 540 950 548 1070" fill="none" />
        <path id="tm-dvir-path" d="M130 930 C170 860 230 790 262 700" fill="none" />
        <path id="tm-road-path" d="M20 112 C110 140 190 232 262 262" fill="none" />
      </defs>
      {/* neatline with graduation */}
      <rect x="6" y="6" width="1248" height="1088" fill="none" stroke="#2f2113" strokeWidth="5" />
      <rect x="20" y="20" width="1220" height="1060" fill="none" stroke="#2f2113" strokeWidth="1.6" />
      {Array.from({ length: 30 }, (_, i) => <path key={i} d={`M${20 + i * 40.7} 6 V20 M${20 + i * 40.7} 1080 V1094`} stroke="#2f2113" strokeWidth="1.4" />)}
      {Array.from({ length: 26 }, (_, i) => <path key={i} d={`M6 ${20 + i * 40.8} H20 M1240 ${20 + i * 40.8} H1254`} stroke="#2f2113" strokeWidth="1.4" />)}
      <g clipPath="inset(20px 20px 20px 20px)">
        {/* the river */}
        <use href="#tm-river-path" stroke="#9db6bf" strokeWidth="96" strokeLinecap="round" />
        <use href="#tm-river-path" stroke="url(#tm-water)" strokeWidth="84" />
        <use href="#tm-river-path" stroke="#4d6f86" strokeWidth="3" transform="translate(-48 0)" opacity=".7" />
        <use href="#tm-river-path" stroke="#4d6f86" strokeWidth="3" transform="translate(48 0)" opacity=".7" />
        <text className="art-t-print" fontSize="40" fontStyle="italic" fill="#34566b"><textPath href="#tm-river-path" startOffset="36%" dy="14">{labels.river}</textPath></text>
        {/* the streets */}
        {(['tm-shev-path', 'tm-mlyn-path', 'tm-dvir-path', 'tm-road-path'] as const).map((id) => (
          <g key={id}>
            <use href={`#${id}`} stroke="#2f2113" strokeWidth={id === 'tm-road-path' ? 22 : 34} />
            <use href={`#${id}`} stroke="#e8d9b0" strokeWidth={id === 'tm-road-path' ? 17 : 29} />
          </g>
        ))}
        {/* the square */}
        <rect x="340" y="300" width="420" height="340" fill="#ecdcb4" stroke="#2f2113" strokeWidth="3" />
        <rect x="340" y="300" width="420" height="340" fill="none" stroke="#2f2113" strokeWidth="1" strokeDasharray="3 8" transform="translate(12 12) scale(.94)" />
        <path d="M250 290 H340 M250 640 H340 M760 290 H850 M760 650 H850" stroke="#e8d9b0" strokeWidth="2" />
        <rect x="260" y="220" width="580" height="500" fill="none" stroke="#2f2113" strokeWidth="2.4" />
        {/* the plots */}
        {PLOTS.map((p) => (
          <g key={p.n}>
            <rect x={p.x} y={p.y} width={p.w} height={p.h} fill="url(#tm-hatch)" stroke="#2f2113" strokeWidth="2.2" />
            <rect x={p.x + 12} y={p.y + 12} width={p.w - 24} height={p.h - 24} fill="#6b4e2b" opacity=".78" stroke="#2f2113" strokeWidth="1.6" />
            {SQUARE_NUMBERED.includes(p.n) && labels[`n${p.n}`] ? <text x={p.x + 5} y={p.y + p.h - 3} className="art-t-print" fontSize="13" fill="#1f1509" fontWeight="700" data-tiny="" data-house={p.n}>{labels[`n${p.n}`]}</text> : null}
          </g>
        ))}
        {/* a well in the middle of the square and paving dots */}
        <circle cx="550" cy="470" r="20" fill="#d0bf92" stroke="#2f2113" strokeWidth="3" />
        <circle cx="550" cy="470" r="9" fill="#4d6f86" stroke="#2f2113" strokeWidth="2" />
        {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={380 + (i * 67) % 340} cy={330 + (i * 41) % 280} r="1.6" fill="#7d6540" opacity=".7" />)}
        <text x="550" y="552" textAnchor="middle" className="art-t-print" fontSize="40" fontWeight="700" letterSpacing="8" fill="#2f2113">{labels.rynok}</text>
        {/* Shevchenka: the hall plot (4) and neighbours */}
        <g>
          <rect x="900" y="150" width="130" height="90" fill="url(#tm-hatch)" stroke="#2f2113" strokeWidth="2.2" />
          <rect x="914" y="164" width="102" height="62" fill="#6b4e2b" opacity=".78" stroke="#2f2113" strokeWidth="1.6" />
          {labels.n4 ? <text x="905" y="236" className="art-t-print" fontSize="13" fill="#1f1509" fontWeight="700" data-tiny="" data-house="s4">{labels.n4}</text> : null}
          <rect x="1050" y="150" width="90" height="90" fill="url(#tm-hatch)" stroke="#2f2113" strokeWidth="2.2" />
          <rect x="1062" y="162" width="66" height="66" fill="#6b4e2b" opacity=".7" stroke="#2f2113" strokeWidth="1.6" />
          <rect x="880" y="290" width="110" height="70" fill="url(#tm-hatch)" stroke="#2f2113" strokeWidth="2.2" />
          <rect x="1010" y="290" width="90" height="70" fill="url(#tm-hatch)" stroke="#2f2113" strokeWidth="2.2" />
          <rect x="892" y="302" width="86" height="46" fill="#6b4e2b" opacity=".7" stroke="#2f2113" strokeWidth="1.6" />
        </g>
        {/* Mlynska: the house of plot 9 and neighbours */}
        <g>
          <rect x="590" y="790" width="130" height="90" fill="url(#tm-hatch)" stroke="#2f2113" strokeWidth="2.2" />
          <rect x="604" y="804" width="102" height="62" fill="#6b4e2b" opacity=".78" stroke="#2f2113" strokeWidth="1.6" />
          {labels.n9 ? <text x="595" y="876" className="art-t-print" fontSize="13" fill="#1f1509" fontWeight="700" data-tiny="" data-house="m9">{labels.n9}</text> : null}
          <rect x="380" y="790" width="130" height="90" fill="url(#tm-hatch)" stroke="#2f2113" strokeWidth="2.2" />
          <rect x="392" y="802" width="106" height="66" fill="#6b4e2b" opacity=".7" stroke="#2f2113" strokeWidth="1.6" />
          <rect x="590" y="930" width="120" height="70" fill="url(#tm-hatch)" stroke="#2f2113" strokeWidth="2.2" />
          <rect x="410" y="930" width="100" height="70" fill="url(#tm-hatch)" stroke="#2f2113" strokeWidth="2.2" />
        </g>
        {/* the church, north of the square */}
        <g>
          <rect x="470" y="86" width="150" height="76" fill="#d9c697" stroke="#2f2113" strokeWidth="2.6" />
          <rect x="520" y="52" width="50" height="110" fill="#6b4e2b" opacity=".85" stroke="#2f2113" strokeWidth="2.6" />
          <path d="M520 52 L545 14 L570 52Z" fill="#2f2113" />
          <path d="M545 14 V-6 M535 0 H555" stroke="#2f2113" strokeWidth="3" />
          <path d="M486 100 H604 M486 120 H604 M486 140 H604" stroke="#6b4e2b" strokeWidth="1.3" />
          <text x="545" y="198" textAnchor="middle" className="art-t-print" fontSize="40" fontStyle="italic" fill="#2f2113">{labels.church}</text>
        </g>
        {/* the station and the rails */}
        <g>
          <path d="M-10 1000 C80 990 190 960 320 930 C420 905 520 890 560 880" stroke="#2f2113" strokeWidth="9" fill="none" />
          <path d="M-10 1000 C80 990 190 960 320 930 C420 905 520 890 560 880" stroke="url(#tm-sleepers)" strokeWidth="18" fill="none" opacity=".0" />
          <path d="M-10 1014 C80 1004 190 974 320 944" stroke="#2f2113" strokeWidth="2" fill="none" />
          {Array.from({ length: 22 }, (_, i) => { const t = i / 21; const x = -10 + t * 560; const y = 1000 - Math.sin(t * 1.15) * 120 + t * 2; return <path key={i} d={`M${x} ${y - 11} V${y + 15}`} stroke="#2f2113" strokeWidth="2.4" transform={`rotate(-12 ${x} ${y})`} />; })}
          <rect x="70" y="900" width="170" height="52" fill="#6b4e2b" opacity=".85" stroke="#2f2113" strokeWidth="3" />
          <path d="M70 900 L155 872 L240 900Z" fill="#2f2113" />
          <text x="40" y="858" className="art-t-print" fontSize="40" fill="#2f2113" fontWeight="700">{labels.station}</text>
        </g>
        {/* street names */}
        <text className="art-t-print" fontSize="40" fill="#2f2113" fontStyle="italic"><textPath href="#tm-shev-path" startOffset="6%" dy="-26">{labels.shev}</textPath></text>
        <text className="art-t-print" fontSize="40" fill="#2f2113" fontStyle="italic"><textPath href="#tm-mlyn-path" startOffset="4%" dx="0" dy="-26">{labels.mlyn}</textPath></text>
        <text className="art-t-print" fontSize="40" fill="#2f2113" fontStyle="italic"><textPath href="#tm-dvir-path" startOffset="8%" dy="-26">{labels.dvir}</textPath></text>
        {/* the road out of town and its arrow */}
        <path d="M66 88 L30 110 L70 136" fill="none" stroke="#2f2113" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 0)" />
        <text x="44" y="70" className="art-t-print" fontSize="40" fill="#2f2113">{labels.road}</text>
        {/* trees */}
        {TREES.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="15" fill="#7b8a52" opacity=".75" stroke="#2f2113" strokeWidth="1.4" /><circle cx={x} cy={y} r="3" fill="#2f2113" /></g>)}
        {/* the compass rose, no letters */}
        <g transform="translate(760 100) scale(.85)">
          <circle r="62" fill="none" stroke="#2f2113" strokeWidth="2" /><circle r="48" fill="none" stroke="#2f2113" strokeWidth="1" />
          <path d="M0 -92 L12 -12 L0 0 L-12 -12Z" fill="#2f2113" /><path d="M0 92 L12 12 L0 0 L-12 12Z" fill="none" stroke="#2f2113" strokeWidth="2" />
          <path d="M-62 0 L-12 -12 L0 0 L-12 12Z M62 0 L12 -12 L0 0 L12 12Z" fill="none" stroke="#2f2113" strokeWidth="2" />
          <path d="M-44 -44 L44 44 M44 -44 L-44 44" stroke="#2f2113" strokeWidth="1" opacity=".6" />
        </g>
        {/* the scale bar, no numbers */}
        <g transform="translate(880 1038)">
          {Array.from({ length: 8 }, (_, i) => <rect key={i} x={i * 36} y="0" width="36" height="12" fill={i % 2 ? '#f0e4c1' : '#2f2113'} stroke="#2f2113" strokeWidth="1.6" />)}
          {Array.from({ length: 5 }, (_, i) => <path key={i} d={`M${i * 72} 12 v10`} stroke="#2f2113" strokeWidth="1.6" />)}
        </g>
      </g>
    </svg>
  );
}
