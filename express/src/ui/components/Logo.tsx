import { UK } from '../../content/uk';

/** The title logo: a hand-lettered ribbon with a little engine puffing sparkles. */
export function Logo() {
  return (
    <div className="logo" data-testid="logo">
      <svg viewBox="0 0 360 270" role="img" aria-label={UK.title}>
        <defs>
          <linearGradient id="rib" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fbf0d4" /><stop offset="1" stopColor="#e4cd9b" />
          </linearGradient>
        </defs>
        {/* sparkle trail */}
        {[[40, 182, 5], [74, 164, 3.5], [100, 192, 4], [22, 210, 3], [62, 200, 2.6]].map(([x, y, r], i) => (
          <path key={i} className="puff" style={{ animationDelay: `${i * 0.5}s`, animationDuration: '2.6s' }}
            d={`M${x} ${y - r * 2} Q${x} ${y} ${x + r * 2} ${y} Q${x} ${y} ${x} ${y + r * 2} Q${x} ${y} ${x - r * 2} ${y} Q${x} ${y} ${x} ${y - r * 2} Z`} fill="#ffd36b" />
        ))}
        {/* ribbon */}
        <path d="M6 40 H354 L340 70 L354 100 H6 L20 70 Z" fill="#c98b2b" stroke="#2b2140" strokeWidth={3} strokeLinejoin="round" transform="translate(0 6)" opacity={0.9} />
        <path d="M22 34 H338 V102 H22 Z" fill="url(#rib)" stroke="#2b2140" strokeWidth={3.4} strokeLinejoin="round" />
        <path d="M28 40 H332 V96 H28 Z" fill="none" stroke="#b8893a" strokeWidth={1.6} strokeDasharray="5 4" />
        <text x={180} y={84} textAnchor="middle" textLength={290} lengthAdjust="spacingAndGlyphs" fontFamily="var(--font-display)" fontWeight={700} fontSize={58} fill="#2b2140">{UK.title}</text>
        {/* rails */}
        <g transform="translate(0 24)">
        <path d="M0 214 H360" stroke="#2b2140" strokeWidth={4} />
        <path d="M0 222 H360" stroke="#2b2140" strokeWidth={4} />
        {Array.from({ length: 19 }, (_, i) => <path key={i} d={`M${i * 20 + 6} 210 V226`} stroke="#8a6a45" strokeWidth={5} />)}
        </g>
        {/* the engine, side view */}
        <g transform="translate(0 24)"><g className="engine-bob">
          <g>
            {[0, 1, 2].map((i) => (
              <circle key={i} className="puff" cx={240} cy={104} r={9 + i * 2} fill="#fff7e6" stroke="#cdbfd9" strokeWidth={1.5} style={{ animationDelay: `${i * 1.05}s` }} />
            ))}
          </g>
          <path d="M120 150 V196 H112 V146 Z" fill="#6a5a99" />
          <rect x={108} y={130} width={50} height={68} rx={4} fill="#f1e3c2" stroke="#2b2140" strokeWidth={3} />
          <rect x={102} y={122} width={62} height={12} rx={3} fill="#6a5a99" stroke="#2b2140" strokeWidth={3} />
          <rect x={120} y={142} width={22} height={20} rx={3} fill="#bfe0ea" stroke="#2b2140" strokeWidth={2.4} />
          <rect x={156} y={146} width={108} height={52} rx={22} fill="#c2402e" stroke="#2b2140" strokeWidth={3.4} />
          <path d="M184 147 V197 M226 147 V197" stroke="#f6d98a" strokeWidth={5} />
          <path d="M162 156 Q210 148 258 158" stroke="#fff" strokeWidth={4} opacity={0.35} fill="none" strokeLinecap="round" />
          <path d="M232 146 V118 H246 L252 108 H220 L226 118 H232" fill="#3b3050" stroke="#2b2140" strokeWidth={3} strokeLinejoin="round" />
          <path d="M218 108 H254" stroke="#f6d98a" strokeWidth={4} strokeLinecap="round" />
          <ellipse cx={200} cy={146} rx={13} ry={9} fill="#f6d98a" stroke="#2b2140" strokeWidth={3} />
          <circle cx={264} cy={172} r={9} fill="#fff3b0" stroke="#2b2140" strokeWidth={3} />
          <path d="M270 198 L292 210 H262 Z" fill="#8a7aa8" stroke="#2b2140" strokeWidth={3} strokeLinejoin="round" />
          <path d="M138 206 H232" stroke="#2b2140" strokeWidth={5} strokeLinecap="round" />
          {[[140, 20], [196, 15], [238, 15]].map(([x, r]) => (
            <g key={x}>
              <circle cx={x} cy={202} r={r} fill="#3b3050" stroke="#2b2140" strokeWidth={3} />
              <g className="wheel-spin"><path d={`M${x - r + 4} 202 H${x + r - 4} M${x} ${202 - r + 4} V${202 + r - 4}`} stroke="#f6d98a" strokeWidth={3} strokeLinecap="round" /></g>
              <circle cx={x} cy={202} r={3} fill="#f6d98a" />
            </g>
          ))}
        </g></g>
      </svg>
    </div>
  );
}
