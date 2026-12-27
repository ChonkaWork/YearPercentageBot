// A person of the tribe as a card: a portrait on the craft's colour, the craft's ornament, the nickname.
import type { ReactElement } from 'react';
import { PEOPLE_UK, ROLE_UK } from '../../content/theme/names.ts';
import type { CardId } from '../../shared/types.ts';
import { Scene } from './Bust.tsx';
import { CardShell, useSvgId, type CardBoxProps } from './CardShell.tsx';
import { HIDE, INK, PINE, ROLE_LOOK, onHide } from './colors.ts';
import { CraftMark } from './Icons.tsx';
import { Band } from './Ornament.tsx';
import { portraitOf } from './parts.ts';
import { NAME_BOX, nameLines } from './wrap.ts';

export type PersonCardProps = CardBoxProps & { id: CardId };

/** Below this width a card is a mini card: the portrait and the band only. */
export const MINI_BELOW = 72;

export function PersonCard({ id, ...box }: PersonCardProps): ReactElement {
  const clip = useSvgId();
  const spec = portraitOf(id);
  const person = PEOPLE_UK[id]!;
  const mini = box.width < MINI_BELOW;
  const look = ROLE_LOOK[spec.role];
  // A mini card is just the field and the band: its height follows from the width.
  const sized = mini ? { ...box, height: box.height ?? Math.round(box.width * 76 / 80), tag: undefined } : box;
  const { lines, size } = nameLines(person.name);
  // A tag at the bottom edge pushes the nickname up a little.
  const tagged = !!box.tag && box.state !== 'new';
  const y0 = (tagged ? 93 : 96.1) - (lines.length - 1) * (NAME_BOX.lineHeight / 2) - (lines.length > 2 ? 1 : 0);
  return (
    <CardShell {...sized} label={`${person.name}, ${ROLE_UK[spec.role].one}`}>
      {(extra) => {
        // In a mini card the field takes all the height above the band.
        const bandY = mini ? 99 : 63;
        const top = 3 - extra;
        const fieldH = bandY - top;
        return (
          <>
            <clipPath id={clip}><rect x="3" y={top} width="74" height={fieldH} rx="6" /></clipPath>
            <g clipPath={`url(#${clip})`}>
              <rect x="3" y={top} width="74" height={fieldH} fill={look.color} />
              <g transform={bandY === 63 ? undefined : `translate(0 ${bandY - 63})`}>
                <Scene spec={spec} extra={fieldH - 60} detail={!mini} />
              </g>
            </g>
            <Band role={spec.role} x={3} y={bandY} width={74} height={10} />
            <path d={`M3 ${bandY}H77M3 ${bandY + 10}H77`} stroke={PINE} strokeWidth="1.4" />
            {!mini && (
              <>
                <circle cx="12.6" cy={12.6 - extra} r="8.6" fill={HIDE} stroke={PINE} strokeWidth="1.4" />
                <CraftMark role={spec.role} x={6.8} y={6.8 - extra} size={11.6} color={onHide(spec.role)} />
                <g fontFamily="Rubik, sans-serif" fontWeight="700" fontSize={size} textAnchor="middle" fill={INK}>
                  {lines.map((line, i) => <text key={i} x="40" y={Math.round((y0 + i * NAME_BOX.lineHeight) * 10) / 10}>{line}</text>)}
                </g>
              </>
            )}
          </>
        );
      }}
    </CardShell>
  );
}
