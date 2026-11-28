// The night bus (PLAN-V2 6.2), drawn in code: a tall violet triple-decker with three rows of lit amber windows, a round headlamp with
// a soft cone, two wheels and a small destination board. Same footprint and anchor as v1's `Engine`: faces +x, centred on 0,0,
// about 56 x 30 units, so the same translate / rotate / scale transforms work. It is a side view; `VehicleLayer` mirrors it
// vertically when the bus heads west so the wheels stay down.
export { Engine, Carriage, Passenger } from '../../ui/train/sprites';

const BODY = 'var(--bus)';
const EDGE = '#2a1559';
const WINDOW = '#ffd27a';
const ROWS = [-12.5, -5.5, 1.5];
const COLS = [-21, -12.5, -4, 4.5, 13];

export function Bus() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id="bus-cone" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fff3b0" stopOpacity={0.55} />
          <stop offset="100%" stopColor="#fff3b0" stopOpacity={0} />
        </linearGradient>
      </defs>
      <ellipse cx={0} cy={13.5} rx={29} ry={2.8} fill="rgba(5,8,24,.45)" />
      <path d="M28 4 L56 -5 L56 13 L28 9 Z" fill="url(#bus-cone)" stroke="none" />
      {[-14.5, 14.5].map((x) => (
        <g key={x}>
          <circle cx={x} cy={9.6} r={4.9} fill="#12142a" stroke="#0a0c1c" strokeWidth={1} />
          <circle cx={x} cy={9.6} r={1.9} fill="#9aa6d6" />
        </g>
      ))}
      <path d="M-27 9 V-14 Q-27 -17.5 -23 -17.5 H19 Q25 -17.5 27 -11 L28.5 5 Q28.8 9 24.5 9 Z" fill={BODY} stroke={EDGE} strokeWidth={1.8} />
      <path d="M-27 4.5 H28.6" stroke="#4d2ba0" strokeWidth={1.6} />
      <path d="M-27 -9 H26.6 M-27 -2 H27.6" stroke="#5a37b4" strokeWidth={1} opacity={0.8} />
      {ROWS.map((y) => (
        <g key={y}>
          {COLS.map((x) => (
            <rect key={x} x={x} y={y} width={7} height={4.6} rx={1.3} fill={WINDOW} stroke="#8a5412" strokeWidth={0.6} />
          ))}
          <path d={`M23 ${y} H26 L26.6 ${y + 4.6} H23 Z`} fill="#fff1c4" stroke="#8a5412" strokeWidth={0.6} />
        </g>
      ))}
      <rect x={-8} y={5.6} width={9} height={3.6} rx={1} fill="#2a1559" opacity={0.6} />
      <rect x={10} y={-21} width={14} height={4.6} rx={1.4} fill="#2a1559" stroke="#9a7ae8" strokeWidth={0.8} />
      <rect x={11.6} y={-19.8} width={10.8} height={2.2} rx={0.8} fill={WINDOW} opacity={0.95} />
      <circle cx={28.4} cy={2} r={3.2} fill="#fff3b0" stroke="#8a5412" strokeWidth={1} />
      <circle cx={28.4} cy={2} r={1.2} fill="#fff" />
      <path d="M-27 -14 Q-27 -17.5 -23 -17.5 H19 Q23 -17.5 25 -14" fill="none" stroke="#b9a1f0" strokeWidth={0.8} opacity={0.55} />
    </g>
  );
}
