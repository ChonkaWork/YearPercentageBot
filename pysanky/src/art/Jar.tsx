// Jars (from above), wax, pips and the little egg outline of a wish (docs/PLAN.md 10.3).
import type { Color, Token } from '../shared/types.ts';
import { DYE, INK, LINEN, SIGN_INK } from './palette.ts';
import { SignShape, Sign } from './Icons.tsx';
import { EGG_PATH } from './Pysanka.tsx';

/** A round jar seen from above: dark rim, dye inside with a highlight, the sign in the middle. Wax is a hexagon. */
export function Jar({ kind, size = 44, empty = false, className }: { kind: Token; size?: number; empty?: boolean; className?: string }) {
  const dye = DYE[kind];
  const rim = kind === 'black' ? '#f6ead0' : '#120b07';
  if (kind === 'wax') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true" opacity={empty ? 0.35 : 1}>
        <polygon points="24,2 43,13 43,35 24,46 5,35 5,13" fill="#f4dfa0" stroke="#7a5a1a" strokeWidth={2.4} strokeLinejoin="round" />
        <polygon points="24,9 37,16.5 37,31.5 24,39 11,31.5 11,16.5" fill="#fbeab8" stroke="#a9812a" strokeWidth={1.2} strokeLinejoin="round" />
        <path d="M24 15 L31 19 V28 L24 32 L17 28 V19 Z M24 9 V15 M31 19 L37 16.5 M31 28 L37 31.5 M24 32 V39 M17 28 L11 31.5 M17 19 L11 16.5" fill="none" stroke="#a9812a" strokeWidth={1.2} strokeLinejoin="round" />
      </svg>
    );
  }
  const c = kind as Color;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx={24} cy={24} r={22.5} fill="#2c1b11" stroke={rim} strokeWidth={kind === 'black' ? 2 : 1.4} />
      <circle cx={24} cy={24} r={18.5} fill={empty ? '#1a0f09' : dye} />
      {empty ? <circle cx={24} cy={24} r={18.5} fill="none" stroke="#000" strokeOpacity={0.5} strokeWidth={3} /> : (
        <>
          <circle cx={24} cy={24} r={18.5} fill="none" stroke="#000" strokeOpacity={0.28} strokeWidth={3} />
          <ellipse cx={16.5} cy={14.5} rx={6.5} ry={3.2} fill="#fff" fillOpacity={0.3} transform="rotate(-35 16.5 14.5)" />
        </>
      )}
      {empty ? null : <g transform="translate(10 10) scale(1.17)"><SignShape token={c} ink={SIGN_INK[c]} /></g>}
    </svg>
  );
}

/** A cost pip: 20x18 rounded rectangle in the dye colour with its sign and the number. `wish` draws an egg outline (it counts pysanky). */
export function Pip({ token, n, hollow = false, wish = false, tick = false, slim = false, className }: { token: Token; n?: number; hollow?: boolean; wish?: boolean; tick?: boolean; slim?: boolean; className?: string }) {
  const dye = DYE[token];
  const ink = hollow ? (wish ? '#f6ead0' : INK) : SIGN_INK[token];
  const showN = n !== undefined;
  const w = wish ? (showN ? (slim ? 20 : 28) : 14) : showN ? (slim ? 21 : 30) : 20;
  const rim = token === 'black' || hollow ? LINEN : INK;
  return (
    <svg width={w} height={18} viewBox={`0 0 ${w} 18`} className={className} aria-hidden="true">
      {wish ? (
        <>
          <g transform="translate(0.4 0.4) scale(.1323)"><path d={EGG_PATH} fill={hollow ? 'none' : dye} stroke={rim} strokeWidth={9} strokeOpacity={0.85} /></g>
          <g transform="translate(2.1 5.2) scale(.4)"><SignShape token={token} ink={hollow ? '#f6ead0' : SIGN_INK[token]} /></g>
          {showN ? <text x={w - 6} y={9.6} textAnchor="middle" dominantBaseline="central" fontSize={slim ? 12 : 13} fontWeight={800} fill="#f6ead0" fontFamily="Nunito, sans-serif">{n}</text> : null}
        </>
      ) : (
        <>
          <rect x={0.6} y={0.6} width={w - 1.2} height={16.8} rx={5} fill={hollow ? 'none' : dye} stroke={hollow ? dye : rim} strokeOpacity={hollow ? 1 : 0.55} strokeWidth={hollow ? 1.6 : 1} />
          <g transform={`translate(${slim ? 1.8 : 3} 3.5) scale(${slim ? .42 : .46})`}><SignShape token={token} ink={ink} /></g>
          {showN ? <text x={w - (slim ? 5.4 : 7)} y={9.6} textAnchor="middle" dominantBaseline="central" fontSize={12.5} fontWeight={800} fill={ink} fontFamily="Nunito, sans-serif" textDecoration={hollow ? 'line-through' : undefined}>{n}</text> : null}
        </>
      )}
      {tick ? <><circle cx={w - 3} cy={3.2} r={3.4} fill="#7fd1a3" stroke={INK} strokeWidth={0.8} /><path d={`M${w - 4.6} 3.2 L${w - 3.2} 4.6 L${w - 1.2} 2`} stroke={INK} strokeWidth={1.1} fill="none" strokeLinecap="round" /></> : null}
    </svg>
  );
}

export { Sign, LINEN };
