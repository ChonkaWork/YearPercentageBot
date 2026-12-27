// The frames and the pictures of the five kinds (docs/PLAN.md 10.2), drawn in a 40x40 box and in the line colour.
// The shapes are those of the approved sketch (docs/DEVIATIONS.md): bold flat silhouettes, one frame style per kind.
import type { ReactElement } from 'react';
import type { Color } from '../shared/types';
import { GLAZE } from './palette';

/** One frame style per kind, so the frame alone tells the kinds apart. */
export function Frame({ kind, line }: { kind: Color; line: string }): ReactElement {
  const a = { fill: 'none', stroke: line, strokeWidth: 1.2 } as const;
  if (kind === 'green') {
    return (
      <g data-frame="dots">
        <rect x="5" y="5" width="30" height="30" rx="3" {...a} />
        {[[8, 8], [32, 8], [32, 32], [8, 32]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" fill={line} />)}
      </g>
    );
  }
  if (kind === 'ochre') {
    return <rect data-frame="rope" x="5" y="5" width="30" height="30" rx="3" {...a} strokeWidth={1.7} strokeDasharray="2.6 1.7" />;
  }
  if (kind === 'terra') {
    return (
      <g data-frame="corners">
        <rect x="5" y="5" width="30" height="30" rx="2" {...a} />
        <path fill={line} d="M6 6h5l-5 5zM34 6v5l-5-5zM34 34h-5l5-5zM6 34v-5l5 5z" />
      </g>
    );
  }
  if (kind === 'cobalt') {
    let d = 'M6 6';
    for (let i = 0; i < 4; i++) d += 'q1.75 -2.6 3.5 0t3.5 0';
    for (let i = 0; i < 4; i++) d += 'q2.6 1.75 0 3.5t0 3.5';
    for (let i = 0; i < 4; i++) d += 'q-1.75 2.6 -3.5 0t-3.5 0';
    for (let i = 0; i < 4; i++) d += 'q-2.6 -1.75 0 -3.5t0 -3.5';
    return <path data-frame="waves" d={d} {...a} />;
  }
  return (
    <g data-frame="double">
      <rect x="4.6" y="4.6" width="30.8" height="30.8" rx="3" {...a} strokeWidth={0.8} />
      <rect x="6.6" y="6.6" width="26.8" height="26.8" rx="2" {...a} strokeWidth={0.8} />
    </g>
  );
}

/**
 * The picture, centred on (0, 0) in a box of about 22x22. `glaze` is the colour of the tile under it (eyes, wings and
 * scales are cut out in it); `faint` paints the vase buds in the line colour; `sw` is the stroke width of the thin parts.
 */
export function Motif({ kind, line, glaze, faint = false, sw = 1.5 }: { kind: Color; line: string; glaze: string; faint?: boolean; sw?: number }): ReactElement {
  const s = { stroke: line, strokeWidth: sw, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  const thin = Math.max(1.2, sw * 0.8);
  if (kind === 'green') {
    return (
      <g data-motif="bird">
        <path fill={line} d="M-10.5 -2.2L-7 -4.4C-5 -8 1 -7 4 -2.5L7 1C6 6 0 7.5 -4 5C-7 3 -8 .5 -7.6 -1.6Z" />
        <path {...s} d="M6 0L11 -5M6.5 1L11.2 -.5M6 2L11 4M-1 6V10M2.5 6V10" />
        <path d="M-1.5 -1.5C.5 3 3.5 3 5 1" stroke={glaze} strokeWidth={thin} fill="none" />
        <circle cx="-4.6" cy="-3.2" r="1" fill={glaze} />
      </g>
    );
  }
  if (kind === 'ochre') {
    return (
      <g data-motif="flower">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <ellipse key={i} rx="2.2" ry="4.4" cy="-6" fill={line} transform={`rotate(${i * 45})`} />)}
        <circle r="2.8" fill={glaze} />
        <circle r="1.2" fill={line} />
      </g>
    );
  }
  if (kind === 'terra') {
    return (
      <g data-motif="deer">
        <path fill={line} d="M-5 -1C-2 -2 3 -1.6 6.5 -1L7.4 3.4C3 4.6 -2 4.4 -5.4 3.6Z" />
        <path fill={line} d="M-5.4 2L-7.6 -4.6L-10.8 -3.4L-10.4 -5.2L-7 -7L-5.2 -5.6L-2.4 -.6Z" />
        <path {...s} strokeWidth={sw * 0.83} d="M-7 -6.6L-8.6 -11M-7.9 -9L-10.4 -9.6M-6 -6.2L-3.4 -10.8M-4.9 -8.2L-1.8 -8.4M-4.3 -9.4L-5.4 -11.4M-4 3.5L-4.8 10M-2 3.8L-1.6 10M4.4 3.6L4 10M6.4 3L7.4 10M7 -.6L9 -2.2" />
      </g>
    );
  }
  if (kind === 'cobalt') {
    return (
      <g data-motif="fish">
        <path fill={line} d="M-10 0C-5 -7 3 -6.6 7 0C3 6.6 -5 7 -10 0Z" />
        <path fill={line} d="M5.4 0L11 -5C10 -1.6 10 1.6 11 5Z" />
        <path {...s} d="M-2.6 -6.2C0 -9 2.4 -8.6 3.8 -6.8" />
        <path d="M-2.4 -3.8C-.4 -1.4 -.4 1.4 -2.4 3.8M1 -3.6C2.8 -1.2 2.8 1.2 1 3.6" stroke={glaze} strokeWidth={thin} fill="none" />
        <circle cx="-6" cy="-1" r="1.1" fill={glaze} />
      </g>
    );
  }
  const b1 = faint ? line : GLAZE.terra;
  const b2 = faint ? line : GLAZE.green;
  return (
    <g data-motif="pot">
      <path fill={line} d="M-5.6 5H5.6L4 10.4H-4Z" />
      <path {...s} strokeWidth={sw * 0.87} d="M0 5V-8M0 2.4C-4 2.4 -6.6 .6 -7.2 -2M0 2.4C4 2.4 6.6 .6 7.2 -2M0 -2C-3 -2.2 -4.8 -4 -5 -6.4M0 -2C3 -2.2 4.8 -4 5 -6.4" />
      <circle cx="-7.3" cy="-3" r="1.9" fill={b1} />
      <circle cx="7.3" cy="-3" r="1.9" fill={b1} />
      <circle cx="-5.1" cy="-7.4" r="1.8" fill={b2} />
      <circle cx="5.1" cy="-7.4" r="1.8" fill={b2} />
      <circle cy="-9.2" r="2.2" fill={b1} />
    </g>
  );
}
