// What a person card and a cake card share: the box, the shadow, the states, the order disc and the tags.
import { useId, type ReactElement, type ReactNode } from 'react';
import './art.css';
import { EMBER, HIDE, INK, PALETTE, PINE } from './colors.ts';
import { textWidth } from './wrap.ts';

export type CardState = 'coming' | 'staying' | 'dim' | 'new' | 'oldest' | 'pushed';
export interface CardBoxProps {
  width: number;
  height?: number;
  state?: CardState;
  order?: number;
  /** The words of the ribbon or the tag: «нова», «найстарша», «випаде». */
  tag?: string;
}

/** Card units: 80 wide, 112 high, and whatever more (or less) the height asks for. */
export function cardBox(width: number, height?: number): { h: number; extra: number } {
  const h = height ?? Math.round(width * 112 / 80);
  return { h, extra: Math.round((h * 80 / width - 112) * 100) / 100 };
}

export const useSvgId = (): string => `tb${useId().replace(/:/g, '')}`;

function Tag({ text, x, y, fill, color, anchor }: { text: string; x: number; y: number; fill: string; color: string; anchor: 'middle' | 'end' }): ReactElement {
  const w = Math.min(76, textWidth(text, 9) + 10);
  const left = anchor === 'end' ? x - w : x - w / 2;
  return (
    <>
      <rect x={left} y={y} width={w} height="13" rx="4" fill={fill} stroke={PINE} strokeWidth="1.2" />
      <text x={left + w / 2} y={y + 9.8} fontFamily="Rubik, sans-serif" fontWeight="700" fontSize="9" textAnchor="middle" fill={color}>{text}</text>
    </>
  );
}

export function CardShell({ width, height, state, order, tag, label, children }: CardBoxProps & { label: string; children: (extra: number) => ReactNode }): ReactElement {
  const { h, extra } = cardBox(width, height);
  const top = -extra;
  const lift = state === 'coming' ? -4.5 : 0;
  return (
    <svg
      width={width} height={h} viewBox={`0 ${top} 80 ${112 + extra}`} overflow="visible" role="img" aria-label={label}
      data-state={state} style={{ display: 'block', flex: 'none', overflow: 'visible', opacity: state === 'staying' ? .6 : state === 'dim' ? .85 : undefined }}
    >
      <g transform={lift ? `translate(0 ${lift})` : undefined}>
        <rect x=".8" y={top + 2.8} width="78.4" height={110.4 + extra} rx="8" fill="#000" opacity=".35" />
        <rect x=".8" y={top + .8} width="78.4" height={110.4 + extra} rx="8" fill={HIDE} stroke={PINE} strokeWidth="1.5" />
        {children(extra)}
        {(state === 'coming' || state === 'new') && (
          <rect className={state === 'new' ? 'tb-ring-new' : undefined} x="-.6" y={top - .6} width="81.2" height={113.2 + extra} rx="9" fill="none" stroke={EMBER} strokeWidth="2.8" />
        )}
        {tag && state === 'new' && <Tag text={tag} x={82} y={top - 4} fill={EMBER} color={INK} anchor="end" />}
        {tag && state !== 'new' && <Tag text={tag} x={40} y={103.5} fill={state === 'pushed' ? PALETTE.bad : PALETTE.night2} color={state === 'pushed' ? INK : PALETTE.text} anchor="middle" />}
        {order !== undefined && (
          <>
            <circle cx="71" cy={top + 4} r="10" fill={EMBER} stroke={PINE} strokeWidth="1.4" />
            <text x="71" y={top + 8.6} fontFamily="Rubik, sans-serif" fontWeight="900" fontSize="13" textAnchor="middle" fill={INK}>{order}</text>
          </>
        )}
      </g>
    </svg>
  );
}
