// The honey cake: the same box and states as a person, a rhombus cloth and the cake in the middle.
import type { ReactElement } from 'react';
import { LURE_UK } from '../../content/theme/names.ts';
import { LURE_LOOK } from '../../content/theme/look.ts';
import { CardShell, useSvgId, type CardBoxProps } from './CardShell.tsx';
import { HIDE, INK, PINE } from './colors.ts';
import { NAME_BOX, wrapText } from './wrap.ts';

export type CakeCardProps = CardBoxProps;

export function CakeCard(box: CakeCardProps): ReactElement {
  const clip = useSvgId();
  const lines = wrapText(LURE_UK.name, NAME_BOX.size, NAME_BOX.width);
  const mini = box.width < 72;
  const tagged = !!box.tag && box.state !== 'new';
  const y0 = (tagged ? 93 : 96.1) - (lines.length - 1) * (NAME_BOX.lineHeight / 2);
  return (
    <CardShell {...(mini ? { ...box, height: box.height ?? Math.round(box.width * 76 / 80), tag: undefined } : box)} label={LURE_UK.name}>
      {(extra) => {
        const top = 3 - extra;
        const fieldH = (mini ? 109 : 73) - top;
        const mid = top + fieldH / 2;
        let cloth = '';
        for (let row = 0, y = mid - Math.ceil(fieldH / 20) * 10; y < top + fieldH + 10; y += 10, row++) {
          for (let x = 40 - 40 + (row % 2) * 5; x < 82; x += 10) cloth += `M${x} ${y - 3}l3 3l-3 3l-3-3z`;
        }
        const s = Math.max(.7, Math.min(1.25, fieldH / 66));
        const cake = 'M15.67 3.79A9 9 0 1 0 20.69 9.63A4 4 0 0 1 15.67 3.79Z';
        return (
          <>
            <clipPath id={clip}><rect x="3" y={top} width="74" height={fieldH} rx="6" /></clipPath>
            <g clipPath={`url(#${clip})`}>
              <rect x="3" y={top} width="74" height={fieldH} fill={LURE_LOOK.color} />
              <path d={cloth} fill={LURE_LOOK.dark} />
              <g transform={`translate(40 ${mid}) scale(${Math.round(s * 100 * 2.5) / 100}) translate(-12 -12)`}>
                <path d={cake} transform="translate(.9 .9)" fill={PINE} opacity=".55" />
                <path d={cake} fill={HIDE} />
                <g fill={LURE_LOOK.dark}><circle cx="8" cy="10" r="1.3" /><circle cx="12" cy="14.4" r="1.3" /><circle cx="8.8" cy="16.6" r="1.1" /><circle cx="15.8" cy="13" r="1.1" /><circle cx="11.4" cy="7.4" r="1" /></g>
              </g>
            </g>
            {!mini && (
              <g fontFamily="Rubik, sans-serif" fontWeight="700" fontSize={NAME_BOX.size} textAnchor="middle" fill={INK}>
                {lines.map((line, i) => <text key={line} x="40" y={y0 + i * NAME_BOX.lineHeight}>{line}</text>)}
              </g>
            )}
          </>
        );
      }}
    </CardShell>
  );
}
