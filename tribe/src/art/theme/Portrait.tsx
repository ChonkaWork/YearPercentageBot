// The bust alone on its craft's colour (sheets, the title, anywhere a face is enough).
import type { ReactElement } from 'react';
import { PEOPLE_UK } from '../../content/theme/names.ts';
import type { CardId } from '../../shared/types.ts';
import { Scene } from './Bust.tsx';
import { useSvgId } from './CardShell.tsx';
import { ROLE_LOOK } from './colors.ts';
import { portraitOf } from './parts.ts';

export function Portrait({ id, width, height }: { id: CardId; width: number; height?: number }): ReactElement {
  const clip = useSvgId();
  const spec = portraitOf(id);
  const h = height ?? Math.round(width * 60 / 74);
  const extra = Math.round((h * 74 / width - 60) * 100) / 100;
  return (
    <svg width={width} height={h} viewBox={`3 ${3 - extra} 74 ${60 + extra}`} role="img" aria-label={PEOPLE_UK[id]!.name} style={{ display: 'block', flex: 'none' }}>
      <clipPath id={clip}><rect x="3" y={3 - extra} width="74" height={60 + extra} rx="6" /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect x="3" y={3 - extra} width="74" height={60 + extra} fill={ROLE_LOOK[spec.role].color} />
        <Scene spec={spec} extra={extra} detail={width >= 40} />
      </g>
    </svg>
  );
}
