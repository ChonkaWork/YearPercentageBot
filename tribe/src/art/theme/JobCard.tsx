// A job: its name, what it is worth and one pip for every person it needs (solid: I have them; hollow: I miss them).
import type { ReactElement } from 'react';
import { ROLES, type Role } from '../../shared/types.ts';
import { EMBER, HIDE2, INK, PALETTE, PINE, ROLE_LOOK, onHide } from './colors.ts';
import { CraftMark } from './Icons.tsx';
import { Burst } from './Points.tsx';
import { wrapText, textWidth } from './wrap.ts';

export interface JobCardProps {
  name: string;
  points: number;
  crew: Role[];
  /** For each of `crew`, whether I already hold that person. */
  have: boolean[];
  width: number;
  /** I hold the whole crew. */
  hot?: boolean;
  /** The opponent could do it now. */
  theirs?: boolean;
}

export const JOB_NAME_WIDTH = 71;

/** Two lines at full size where the name allows, else smaller. */
export function jobNameLines(name: string): { lines: string[]; size: number } {
  for (const [size, most] of [[11, 2], [10.4, 2], [10, 3]] as const) {
    const lines = wrapText(name, size, JOB_NAME_WIDTH);
    if (lines.length <= most && lines.every((l) => textWidth(l, size) <= JOB_NAME_WIDTH)) return { lines, size };
  }
  return { lines: wrapText(name, 9.4, JOB_NAME_WIDTH), size: 9.4 };
}

/** Where the pips stand: grouped by craft, a wider gap between crafts, narrower pips for a crew of six. */
export function pipLayout(crew: Role[], have: boolean[]): { role: Role; have: boolean; x: number; size: number }[] {
  const size = crew.length > 5 ? 14.6 : 15.4;
  const sorted = crew.map((role, i) => ({ role, have: !!have[i] })).sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role));
  let x = 7;
  return sorted.map((pip, i) => {
    if (i) x += size + (pip.role === sorted[i - 1]!.role ? 1.6 : 4);
    return { ...pip, x: Math.round(x * 10) / 10, size };
  });
}

export function JobCard({ name, points, crew, have, width, hot, theirs }: JobCardProps): ReactElement {
  const { lines, size } = jobNameLines(name);
  const lineHeight = size * 1.08;
  return (
    <svg width={width} height={Math.round(width * 62 / 112 * 100) / 100} viewBox="0 0 112 62" overflow="visible" role="img" aria-label={`${name}, ${points}`} data-hot={hot || undefined} style={{ display: 'block', flex: 'none', overflow: 'visible' }}>
      <rect x=".75" y=".75" width="110.5" height="60.5" rx="8" fill={HIDE2} stroke={PINE} strokeWidth="1.5" />
      <rect x="3.2" y="3.2" width="105.6" height="55.6" rx="5.5" fill="none" stroke="#C9B48A" strokeWidth="1" />
      <g fontFamily="Rubik, sans-serif" fontWeight="700" fontSize={size} fill={INK}>
        {lines.map((line, i) => <text key={i} x="7" y={Math.round((lines.length > 2 ? 13.4 : 15.4) * 10 + i * lineHeight * 10) / 10}>{line}</text>)}
      </g>
      <g transform="translate(80.6 4.6) scale(.99)"><Burst n={points} /></g>
      {pipLayout(crew, have).map((pip, i) => {
        const y = 55 - pip.size;
        const mark = pip.size * .7;
        const color = pip.have ? ROLE_LOOK[pip.role].on : onHide(pip.role);
        return (
          <g key={i} data-pip={pip.role} data-have={pip.have}>
            {pip.have
              ? <rect x={pip.x} y={y} width={pip.size} height={pip.size} rx="4" fill={ROLE_LOOK[pip.role].color} />
              : <rect x={pip.x + .8} y={y + .8} width={pip.size - 1.6} height={pip.size - 1.6} rx="3.4" fill="none" stroke={onHide(pip.role)} strokeWidth="1.6" />}
            <CraftMark role={pip.role} x={pip.x + (pip.size - mark) / 2} y={y + (pip.size - mark) / 2} size={mark} color={color} />
          </g>
        );
      })}
      {hot && <rect x="-.8" y="-.8" width="113.6" height="63.6" rx="9" fill="none" stroke={EMBER} strokeWidth="2.6" />}
      {theirs && <circle cx="108" cy="58" r="4.2" fill={PALETTE.bad} stroke={PINE} strokeWidth="1.4" />}
    </svg>
  );
}
