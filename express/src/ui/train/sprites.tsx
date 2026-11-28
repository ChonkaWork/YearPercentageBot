// The little steam engine, its carriage and the passengers (PLAN 5.4), all drawn in code.
// Local coordinates: the engine faces +x and is centred on 0,0 (about 54 x 26 units); the cell is 100 units wide.
import type { Color } from '../../shared/types';
import { ColorSymbol, COLOR_VAR } from '../board/symbols';

export type SpriteColor = Color | 'gold' | 'violet';

export const spriteFill = (c: SpriteColor): string => (c === 'gold' ? '#e0a02e' : c === 'violet' ? '#8b6fd6' : COLOR_VAR[c]);

const INK = 'var(--ink)';

/** Top-down toy locomotive: cab, round boiler with gold bands, funnel, dome, headlamp and cowcatcher. */
export function Engine({ color }: { color: SpriteColor }) {
  const body = spriteFill(color);
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx={0} cy={0} rx={30} ry={15} fill="rgba(43,33,64,.22)" />
      {[-15, -2, 11].map((x) => (
        <g key={x}>
          <rect x={x - 4.5} y={-15.5} width={9} height={4} rx={2} fill="#2b2140" />
          <rect x={x - 4.5} y={11.5} width={9} height={4} rx={2} fill="#2b2140" />
        </g>
      ))}
      <path d="M-26 -11 H-8 V11 H-26 Z" fill="#f1e3c2" stroke={INK} strokeWidth={1.8} />
      <path d="M-26 -11 H-8 V-6 H-26 Z" fill="#6a5a99" opacity={0.85} />
      <rect x={-8} y={-10} width={31} height={20} rx={9} fill={body} stroke={INK} strokeWidth={2} />
      <path d="M-1 -10 V10 M8 -10 V10" stroke="#f6d98a" strokeWidth={2.4} />
      <path d="M-6 -6 Q8 -9 20 -5" stroke="#fff" strokeWidth={2} opacity={0.35} fill="none" />
      <circle cx={13} cy={0} r={5.6} fill="#3b3050" stroke="#f6d98a" strokeWidth={2} />
      <circle cx={3} cy={0} r={3.6} fill="#f6d98a" stroke={INK} strokeWidth={1.4} />
      <path d="M23 -7 L31 0 L23 7 Z" fill="#8a7aa8" stroke={INK} strokeWidth={1.6} />
      <circle cx={23} cy={0} r={2.8} fill="#fff3b0" stroke={INK} strokeWidth={1.2} />
    </g>
  );
}

/** An open wagon, drawn in the same colours; seated passengers show as heads (toggled per frame through `data-seat`). */
export function Carriage({ color, seats, seatRef }: { color: SpriteColor; seats: number; seatRef?: (i: number) => (el: SVGGElement | null) => void }) {
  const body = spriteFill(color);
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx={0} cy={0} rx={24} ry={14} fill="rgba(43,33,64,.2)" />
      {[-12, 12].map((x) => (
        <g key={x}>
          <rect x={x - 4.5} y={-14.5} width={9} height={4} rx={2} fill="#2b2140" />
          <rect x={x - 4.5} y={10.5} width={9} height={4} rx={2} fill="#2b2140" />
        </g>
      ))}
      <rect x={-21} y={-10.5} width={42} height={21} rx={6} fill={body} stroke={INK} strokeWidth={2} />
      <rect x={-17} y={-6.5} width={34} height={13} rx={4} fill="#f6ead0" stroke={INK} strokeWidth={1.4} />
      {[-9, 0, 9].slice(0, Math.max(0, Math.min(3, seats))).map((x, i) => (
        <g key={i} data-seat={i} ref={seatRef?.(i)} style={{ opacity: 0 }}>
          <circle cx={x} cy={0} r={4.4} fill={['#f0c9a0', '#e8b890', '#f4d6b4'][i]} stroke={INK} strokeWidth={1.2} />
          <path d={`M${x - 4.4} -1.5 Q${x} -7 ${x + 4.4} -1.5`} fill={['#4b3d6b', '#8a4f3a', '#3b6a55'][i]} stroke="none" />
        </g>
      ))}
      <path d="M21 0 H26" stroke={INK} strokeWidth={2} />
    </g>
  );
}

export type PaxKind = 'student' | 'owl' | 'cat';
export const PAX_KINDS: PaxKind[] = ['student', 'owl', 'cat', 'student'];

/** Passenger sprites: a student with a trunk, an owl in a cage, a cat; tinted with the route colour and carrying its symbol. */
export function Passenger({ kind, color, symbol }: { kind: PaxKind; color: SpriteColor; symbol: Color | null }) {
  const tint = spriteFill(color);
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx={0} cy={6} rx={8} ry={2.6} fill="rgba(43,33,64,.25)" />
      {kind === 'student' && (
        <g>
          <rect x={4} y={-1} width={8} height={7} rx={1.4} fill="#8a6a45" stroke={INK} strokeWidth={1.1} />
          <path d="M-6 6 L-4 -4 H4 L6 6 Z" fill={tint} stroke={INK} strokeWidth={1.3} />
          <circle cx={0} cy={-8} r={4.4} fill="#f0c9a0" stroke={INK} strokeWidth={1.2} />
          <path d="M-4.8 -9 Q0 -15 4.8 -9 Z" fill="#2b2140" />
        </g>
      )}
      {kind === 'owl' && (
        <g>
          <rect x={-6} y={-8} width={12} height={14} rx={2.4} fill="rgba(255,247,224,.55)" stroke={INK} strokeWidth={1.3} />
          <path d="M-2.4 -8 V6 M2.4 -8 V6" stroke={INK} strokeWidth={0.9} />
          <ellipse cx={0} cy={0} rx={3.8} ry={4.4} fill="#e6d3b4" stroke={INK} strokeWidth={1} />
          <circle cx={-1.5} cy={-1.4} r={1.2} fill={INK} /><circle cx={1.5} cy={-1.4} r={1.2} fill={INK} />
          <path d="M-5 -8 Q0 -13 5 -8" fill="none" stroke={tint} strokeWidth={2} />
        </g>
      )}
      {kind === 'cat' && (
        <g>
          <path d="M5 3 Q12 -2 9 -7" fill="none" stroke={INK} strokeWidth={2.2} />
          <ellipse cx={0} cy={1} rx={6.4} ry={5} fill={tint} stroke={INK} strokeWidth={1.3} />
          <circle cx={-4} cy={-3} r={3.6} fill={tint} stroke={INK} strokeWidth={1.2} />
          <path d="M-7 -5 L-6.4 -9 L-3.6 -6 M-3 -6 L-1 -9 L-1.2 -5" fill={tint} stroke={INK} strokeWidth={1} />
          <circle cx={-5} cy={-3.4} r={0.8} fill={INK} /><circle cx={-2.8} cy={-3.4} r={0.8} fill={INK} />
        </g>
      )}
      {symbol && (
        <g transform="translate(0 -17) scale(.5)">
          <circle r={11} fill="#fff7e0" stroke={INK} strokeWidth={1.6} />
          <g transform="scale(.75)"><ColorSymbol color={symbol} fill={COLOR_VAR[symbol]} ink={INK} /></g>
        </g>
      )}
    </g>
  );
}
