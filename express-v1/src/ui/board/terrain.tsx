// Terrain and willow drawing (PLAN 5.3). Everything is a 100x100 cell.
const FIR = (x: number, y: number, s: number, k: number) => (
  <g key={k} transform={`translate(${x} ${y}) scale(${s})`} className="fir">
    <path d="M0 -22 L9 -8 H4 L12 4 H5 L14 18 H-14 L-5 4 H-12 L-4 -8 H-9 Z" className="fir-body" />
    <rect x={-2.5} y={18} width={5} height={7} className="fir-trunk" />
  </g>
);

export function Lake() {
  return (
    <g>
      <rect x={3} y={3} width={94} height={94} rx={11} className="wash-lake" />
      <path d="M14 30 q8 -7 16 0 t16 0 t16 0 t16 0" className="wave" />
      <path d="M8 54 q8 -7 16 0 t16 0 t16 0 t16 0 t12 0" className="wave" />
      <path d="M18 78 q8 -7 16 0 t16 0 t16 0 t16 0" className="wave" />
    </g>
  );
}

export function Forest() {
  return (
    <g>
      <rect x={3} y={3} width={94} height={94} rx={11} className="wash-forest" />
      {FIR(28, 62, 0.95, 0)}
      {FIR(64, 40, 0.85, 1)}
      {FIR(70, 76, 0.78, 2)}
    </g>
  );
}

/** The Whomping Willow: a gnarled trunk with swaying branches (2 s loop, still under reduced motion). */
export function Willow({ sprout = false }: { sprout?: boolean }) {
  return (
    <g className={sprout ? 'willow sprout' : 'willow'}>
      <rect x={3} y={3} width={94} height={94} rx={11} className="wash-forest" />
      <ellipse cx={50} cy={82} rx={26} ry={5} className="willow-shadow" />
      <path d="M44 84 C40 70 46 62 42 52 C40 46 46 40 50 38 C56 42 60 48 57 56 C54 66 62 74 58 84 Z" className="willow-trunk" />
      <path d="M46 62 q6 -4 8 2 M48 74 q5 -3 7 1" className="willow-bark" />
      <g className="willow-sway">
        {[-30, -18, -6, 6, 18, 30].map((dx, i) => (
          <path
            key={i}
            d={`M50 40 C${50 + dx * 0.4} 28 ${50 + dx} 28 ${50 + dx * 1.15} ${58 + (i % 2) * 8}`}
            className="willow-branch"
            style={{ animationDelay: `${-i * 0.33}s` }}
          />
        ))}
      </g>
      <circle cx={50} cy={36} r={9} className="willow-crown" />
      <circle cx={48} cy={50} r={1.8} className="willow-eye" /><circle cx={54} cy={50} r={1.8} className="willow-eye" />
    </g>
  );
}

export function Fireplace() {
  return (
    <g className="fireplace">
      <path d="M-11 10 V-6 A11 11 0 0 1 11 -6 V10 Z" className="hearth" />
      <path d="M-6 10 V-3 A6 6 0 0 1 6 -3 V10 Z" className="hearth-hole" />
      <path d="M0 8 C-5 4 -3 -1 0 -5 C1 -1 5 1 3 6 Z" className="flame" />
    </g>
  );
}
