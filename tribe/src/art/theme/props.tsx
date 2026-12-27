// The things that make each joke. Card units: the head is at x 23..51, the craft's thing stands at x 60..76, the floor is y 63.
// `Behind` is drawn before the body, `Front` after the craft's thing.
import type { ReactElement, ReactNode } from 'react';
import { EMBER, HIDE, PINE, WOOD } from './colors.ts';
import type { Prop } from './parts.ts';

export interface PropPaint { skin: string; shade: string; cloth: string; on: string; hair: string }

const line = (color: string, width = 2) => ({ fill: 'none', stroke: color, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' }) as const;
const drop = (x: number, y: number, s = 1, fill = '#9FD4F5'): ReactElement => (
  <path key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} d="M0 -4C2.4 -.6 2.8 .4 2.8 1.6A2.8 2.8 0 0 1 -2.8 1.6C-2.8 .4 -2.4 -.6 0 -4Z" fill={fill} stroke={PINE} strokeWidth=".5" />
);
const star = (x: number, y: number, r: number, fill: string): ReactElement => (
  <path key={`${x}-${y}`} fill={fill} d={`M${x} ${y - r}L${x + r * .28} ${y - r * .28}L${x + r} ${y}L${x + r * .28} ${y + r * .28}L${x} ${y + r}L${x - r * .28} ${y + r * .28}L${x - r} ${y}L${x - r * .28} ${y - r * .28}Z`} />
);
const puff = (x: number, y: number, r: number, fill = '#C9C4BA'): ReactElement => (
  <g key={`${x}-${y}`} fill={fill}><circle cx={x} cy={y} r={r} /><circle cx={x + r} cy={y - r * .5} r={r * .8} /><circle cx={x - r * .7} cy={y - r * .7} r={r * .65} /></g>
);
const flame = (x: number, y: number, s: number): ReactElement => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path fill={EMBER} d="M0 -12C1 -6 7 -3 7 3A7 7 0 0 1 -7 3C-7 -1 -4 -2 -3 -6C-1 -5 .4 -7.6 0 -12Z" />
    <path fill="#FFE9A8" d="M0 -2C2 1 3.4 2.4 3.4 5A3.4 3.4 0 0 1 -3.4 5C-3.4 2.4 -2 1 0 -2Z" />
  </g>
);

/** A sleeve coming up from the floor of the portrait, and a hand on its end. */
function arm(p: PropPaint, fromX: number, x: number, y: number, hand: ReactNode): ReactElement {
  return (
    <>
      <path d={`M${fromX} 68L${x} ${y + 5}`} {...line(p.cloth, 9)} />
      <path d={`M${fromX} 68L${x} ${y + 5}`} {...line(PINE, 9)} opacity=".18" />
      {hand}
    </>
  );
}
const fist = (p: PropPaint, x: number, y: number): ReactElement => <circle cx={x} cy={y} r="4.8" fill={p.skin} stroke={p.shade} strokeWidth="1.2" />;
/** A hand with the first finger up, at (x, y) the middle of the fist. */
const finger = (p: PropPaint, x: number, y: number): ReactElement => (
  <g>
    <path d={`M${x} ${y}V${y - 10}`} {...line(p.shade, 5.4)} />
    <path d={`M${x} ${y}V${y - 10}`} {...line(p.skin, 3.6)} />
    {fist(p, x, y)}
  </g>
);
/** An open palm, fingers up. */
const palm = (p: PropPaint, x: number, y: number): ReactElement => {
  const d = `M${x - 4.6} ${y - 1}V${y - 8}M${x - 1.6} ${y - 1}V${y - 10}M${x + 1.6} ${y - 1}V${y - 10}M${x + 4.6} ${y - 1}V${y - 8}M${x - 4} ${y + 3}L${x - 7.6} ${y - 2}`;
  return (
    <g>
      <path d={d} {...line(p.shade, 4)} />
      <rect x={x - 6} y={y - 4} width="12" height="10" rx="4.5" fill={p.skin} stroke={p.shade} strokeWidth="1.2" />
      <path d={d} {...line(p.skin, 2.4)} />
    </g>
  );
};
const bowl = (x: number, y: number): ReactElement => (
  <g><path d={`M${x - 10} ${y}H${x + 10}A10 9 0 0 1 ${x - 10} ${y}Z`} fill={WOOD} stroke={PINE} strokeWidth="1.2" /><ellipse cx={x} cy={y} rx="10" ry="2.4" fill="#5A3A22" /></g>
);

export function Behind({ prop }: { prop: Prop }): ReactElement | null {
  switch (prop) {
    case 'pillow': return (
      <g transform="rotate(-12 37 30)">
        <rect x="7" y="9" width="58" height="40" rx="15" fill={HIDE} stroke={PINE} strokeWidth="1.2" />
        <path d="M13 17Q18 24 13 31M59 27Q54 34 59 41" {...line('#C9B48A', 1.8)} />
      </g>
    );
    default: return null;
  }
}

export function Front({ prop, p }: { prop: Prop; p: PropPaint }): ReactElement | null {
  switch (prop) {
    case 'arrow': return <path d="M22 41H12M16.4 36L11.4 41L16.4 46" {...line(p.on, 3)} />;
    case 'drips': return <>{drop(19, 30, 1.1)}{drop(55, 22, .9)}{drop(17, 45, .8)}{drop(56.6, 40, 1.1)}{drop(37.6, 44, .7)}</>;
    case 'reeds': return (
      <g transform="translate(3.6 0)">
        <path d="M10 63C10 50 8 40 9 28M16 63C16 52 17 46 19 38M7 63Q3 52 4 44" {...line('#A7C56B', 1.8)} />
        <rect x="6.4" y="24" width="5.2" height="13" rx="2.6" fill="#6E4A2B" stroke={PINE} strokeWidth=".8" />
        <rect x="16.4" y="34" width="4.8" height="11" rx="2.4" fill="#6E4A2B" stroke={PINE} strokeWidth=".8" />
      </g>
    );
    case 'patch': return (
      <g transform="rotate(-9 24 55)">
        <rect x="18" y="50" width="12" height="11" fill={HIDE} stroke={PINE} strokeWidth=".8" />
        <path d="M17 53H20M17 58H20M28 53H31M28 58H31M22 48.6V51.6M26 48.6V51.6" {...line(PINE, 1)} />
      </g>
    );
    case 'frog': return (
      <g transform="translate(37 9)">
        <path d="M-11 6Q-12 -3 0 -3T11 6Z" fill="#8FC24A" stroke={PINE} strokeWidth="1" />
        <circle cx="-5.4" cy="-3" r="3.6" fill="#8FC24A" stroke={PINE} strokeWidth="1" /><circle cx="5.4" cy="-3" r="3.6" fill="#8FC24A" stroke={PINE} strokeWidth="1" />
        <circle cx="-5.4" cy="-3.2" r="1.5" fill={PINE} /><circle cx="5.4" cy="-3.2" r="1.5" fill={PINE} />
        <path d="M-5 2.4Q0 5 5 2.4" {...line(PINE, 1.2)} />
        <path d="M-10 6L-15 8.6M10 6L15 8.6" {...line('#8FC24A', 2.6)} />
      </g>
    );
    case 'hush': return arm(p, 24, 34, 45, <>{finger(p, 35, 45)}</>);
    case 'tar': return (
      <>
        <g fill="#141210"><circle cx="28" cy="34" r="2.2" /><circle cx="30.6" cy="36" r="1.2" /><circle cx="46" cy="17.6" r="1.6" /></g>
        {arm(p, 8, 13, 50, <><path d="M13 50L11 33" {...line(WOOD, 3)} /><path d="M7.6 34L8.6 25.6H13.4L14.6 33.4Z" fill="#141210" />{fist(p, 13, 49)}</>)}
      </>
    );
    case 'duck': return (
      <g transform="translate(19 50)">
        <path d="M-9 4C-9 13 9 14 12 6L14 0L7 3C2 -1 -5 -1 -9 4Z" fill="#FFE08A" stroke={PINE} strokeWidth="1" />
        <circle cx="-4" cy="-4" r="5.6" fill="#FFE08A" stroke={PINE} strokeWidth="1" />
        <path d="M-9 -5L-14 -3L-9 -1.4Z" fill="#F08A2A" stroke={PINE} strokeWidth=".8" />
        <circle cx="-5" cy="-5.4" r="1.2" fill={PINE} />
      </g>
    );
    case 'grass': return <><path d="M41 35.4Q50 34 57 25" {...line('#A7C56B', 1.6)} /><ellipse cx="57.6" cy="23.6" rx="2.2" ry="4" transform="rotate(38 57.6 23.6)" fill="#E6C573" stroke={PINE} strokeWidth=".6" /></>;
    case 'count': return arm(p, 8, 14, 45, finger(p, 14, 45));
    // The lost needle, stuck in her own hair, thread and all.
    case 'needle': return (
      <>
        <path d="M24 2.6C16 6 22 14 15 18S14 30 10 33" {...line('#AE3A1C', 1.4)} />
        <path d="M23 2L50 14" {...line(PINE, 3.6)} /><path d="M23 2L50 14" {...line('#E9EEF0', 1.8)} />
        <ellipse cx="24.6" cy="2.8" rx="3.2" ry="1.8" transform="rotate(24 24.6 2.8)" {...line('#E9EEF0', 1.4)} />
      </>
    );
    case 'unravel': return (
      <g transform="translate(2 0)">
        <>
        <path d="M14 52C4 46 8 34 15 38S14 50 8 46S8 28 16 30S22 24 15 21" {...line('#E2552F', 1.8)} />
        {arm(p, 8, 14, 54, fist(p, 14, 54))}
      </>
      </g>
    );
    case 'string': return (
      <g transform="translate(1.6 0)">
        arm(p, 8, 14, 45, (
      <>
        {finger(p, 14, 45)}
        <path d="M11 37.6H17M11 35.4H17" {...line('#E2552F', 1.8)} />
        <path d="M14 36.4L9 31Q8 36 13 36.4M14 36.4L20 31.4Q20 37 15 36.6" {...line('#E2552F', 1.4)} />
      </>
    ))
      </g>
    );
    case 'measure': return (
      <g transform="translate(3 0)">
        <>
        <path d="M8 36Q30 66 62 46" {...line(HIDE, 1.8)} />
        {[[11.4, 39.8], [18.6, 46.4], [27, 51.6], [37, 54.6], [48, 53.4], [56.4, 50]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2" fill={EMBER} stroke={PINE} strokeWidth=".7" />)}
        {fist(p, 8, 37)}
      </>
      </g>
    );
    case 'threads': return (
      <>
        <path d="M14 34C30 20 46 40 60 30M17 46C34 34 44 56 62 44M22 12C34 20 50 8 56 20" {...line('#E2552F', 1.6)} />
        <path d="M24 50C16 30 44 44 52 14" {...line(EMBER, 1.6)} />
        <circle cx="13" cy="54" r="6" fill="#E2552F" stroke={PINE} strokeWidth="1" /><path d="M9 51Q14 52 17 57" {...line('#F0A78C', 1.2)} />
      </>
    );
    case 'frost': return (
      <>
        <ellipse cx="37.6" cy="30" rx="3" ry="2.6" fill="#E2552F" opacity=".75" />
        {drop(39.6, 33.4, .55, '#DDF2FF')}
        {[[12, 34], [57, 16], [66, 40]].map(([x, y]) => <path key={x} d={`M${x! - 5} ${y}H${x! + 5}M${x! - 2.5} ${y! - 4.3}L${x! + 2.5} ${y! + 4.3}M${x! + 2.5} ${y! - 4.3}L${x! - 2.5} ${y! + 4.3}`} {...line('#DDF2FF', 1.6)} />)}
        <path d="M17 46Q14 50 17 54M57 46Q60 50 57 54" {...line(HIDE, 1.6)} />
      </>
    );
    case 'manybeads': return (
      <>
        {[[0, '#2F7FC1'], [4.6, HIDE], [9.2, EMBER]].map(([dy, c]) => [[25, 46], [28.6, 49.6], [33, 51.6], [38, 52.2], [43, 51], [47, 48.4]].map(([x, y]) => <circle key={`${x}-${dy}`} cx={x} cy={y! + (dy as number)} r="2.1" fill={c as string} stroke={PINE} strokeWidth=".5" />))}
      </>
    );
    case 'lamp': return (
      <g transform="translate(1.5 0)">
        <>
        <circle cx="13" cy="40" r="10" fill={EMBER} opacity=".25" />
        {flame(13, 41, .55)}
        <path d="M5 48Q13 43 21 48Q19 57 13 57T5 48Z" fill="#B9603A" stroke={PINE} strokeWidth="1" />
        <path d="M19 52L25 49.4" {...line(p.skin, 4)} /><path d="M20.6 49.4L23.4 53" {...line(HIDE, 2.4)} />
      </>
      </g>
    );
    // Two pinches at once: salting twice.
    case 'salt': return (
      <>
        {arm(p, 6, 11, 39, fist(p, 11, 39))}
        {arm(p, 62, 56, 38, fist(p, 56, 37))}
        <g fill="#fff">{[[10, 46], [13.6, 50], [8.4, 53], [12, 57], [55, 44], [58.4, 48], [53.6, 51], [57, 55]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="2.2" height="2.2" />)}</g>
      </>
    );
    case 'spoon': return arm(p, 8, 17, 45, (
      <>
        <path d="M16 47L33 35.4" {...line(PINE, 4.6)} /><path d="M16 47L33 35.4" {...line('#C99A62', 2.8)} />
        <ellipse cx="34.6" cy="34.6" rx="4.4" ry="3" transform="rotate(-32 34.6 34.6)" fill="#C99A62" stroke={PINE} strokeWidth="1" />
        {fist(p, 17, 46)}
      </>
    ));
    case 'crumbs': return <g fill="#E6C573" stroke={PINE} strokeWidth=".4"><circle cx="30" cy="38" r="1.6" /><circle cx="44.6" cy="36.6" r="1.9" /><circle cx="41.4" cy="40" r="1.2" /><circle cx="27" cy="34.6" r="1" /><circle cx="33" cy="48" r="1.5" /></g>;
    case 'bowl': return (
      <g transform="translate(3 0)">
        <>{bowl(15, 50)}{fist(p, 8, 56)}{fist(p, 22, 56)}</>
      </g>
    );
    case 'pot': return (
      <g transform="translate(3 0)">
        <>
        <path d="M2 45H28C30 66 0 66 2 45Z" fill="#34302C" stroke={PINE} strokeWidth="1.2" />
        <rect x="0" y="42" width="30" height="5" rx="2.5" fill="#5B554D" stroke={PINE} strokeWidth="1" />
        <path d="M8 50Q6 54 9 58M19 52L22 55" {...line('#8C857A', 2)} />
      </>
      </g>
    );
    case 'stink': return (
      <g transform="translate(3 0)">
        <>
        {bowl(15, 50)}
        <path d="M9 45C5 40 13 37 9 31M16 45C12 39 20 36 16 28M22 45C19 41 25 38 22 33" {...line('#C4E07A', 1.8)} />
      </>
      </g>
    );
    case 'lidpot': return (
      <g transform="translate(2 0)">
        <>
        <path d="M3 48H25V55C25 63 3 63 3 55Z" fill="#B9603A" stroke={PINE} strokeWidth="1.2" />
        <path d="M2 48Q14 38 26 48Z" fill="#CD7A52" stroke={PINE} strokeWidth="1.2" /><circle cx="14" cy="42" r="2.4" fill={WOOD} stroke={PINE} strokeWidth="1" />
        {flame(9, 63, .42)}{flame(19, 63, .42)}
      </>
      </g>
    );
    case 'fish': return (
      <g transform="translate(2 0)">
        arm(p, 6, 13, 50, (
      <>
        <path d="M13 52V22" {...line(WOOD, 2.6)} />
        <path d="M13 22C20 26 20 36 13 41C6 36 6 26 13 22Z" fill="#B9C9CF" stroke={PINE} strokeWidth="1" />
        <path d="M13 39L8 46H18Z" fill="#B9C9CF" stroke={PINE} strokeWidth="1" />
        <circle cx="13" cy="28" r="1.3" fill={PINE} /><path d="M10 33Q13 35 16 33" {...line(PINE, 1)} />
        {fist(p, 13, 50)}
      </>
    ))
      </g>
    );
    case 'burnt': return (
      <g transform="translate(3 0)">
        <>{puff(11, 37, 5.4, '#5B554D')}{puff(14, 25, 4, '#77716A')}{puff(10, 49, 6, '#34302C')}{bowl(13, 54)}</>
      </g>
    );
    case 'soot': return <g fill="#141210" opacity=".6"><ellipse cx="28.6" cy="33" rx="3.4" ry="2" transform="rotate(-20 28.6 33)" /><ellipse cx="45" cy="19.4" rx="3" ry="1.5" /><circle cx="40" cy="30.6" r="1.3" /></g>;
    case 'stop': return arm(p, 8, 14, 44, palm(p, 14, 43));
    case 'ear': return (
      <>
        {arm(p, 4, 15, 37, <g transform="rotate(16 15 33)">{palm(p, 15, 33)}</g>)}
        <path d="M12 19Q8 23 9 27M9 15Q4 20 5 29" {...line(p.on, 1.8)} />
      </>
    );
    case 'question': return (
      <g transform="translate(3 0)">
        <g>
        <path d="M8.6 32C8.6 24.6 20.4 25 20.4 32C20.4 37 14.4 36.4 14.4 41.4" {...line(PINE, 6)} />
        <path d="M8.6 32C8.6 24.6 20.4 25 20.4 32C20.4 37 14.4 36.4 14.4 41.4" {...line(HIDE, 3.4)} />
        <circle cx="14.4" cy="48.6" r="2.8" fill={HIDE} stroke={PINE} strokeWidth="1.2" />
      </g>
      </g>
    );
    case 'chin': return arm(p, 62, 45, 44, <>{fist(p, 45, 43.6)}<path d="M43.6 42L40 39.6" {...line(p.shade, 5)} /><path d="M43.6 42L40 39.6" {...line(p.skin, 3.2)} /></>);
    case 'heart': return (
      <>
        {arm(p, 62, 44, 51, <><ellipse cx="43" cy="52" rx="6.4" ry="4.8" fill={p.skin} stroke={p.shade} strokeWidth="1.2" /><path d="M39 50H45M39 53.4H45" {...line(p.shade, 1)} /></>)}
        {arm(p, 6, 13, 39, palm(p, 13, 38))}
      </>
    );
    case 'tears': return <>{drop(23.4, 29, .95)}{drop(50.6, 29, .95)}{drop(18.4, 24, .7)}{drop(55.6, 24, .7)}</>;
    case 'shout': return (
      <>
        {arm(p, 4, 18, 45, <g transform="rotate(38 19 42)">{palm(p, 19, 43)}</g>)}
        <path d="M50 30Q55 35 50 40M55 26Q63 35 55 44M60 22Q71 35 60 48" {...line(HIDE, 2)} />
      </>
    );
    case 'nightstar': return <>{star(13, 34, 6, EMBER)}{star(20, 48, 3.6, HIDE)}{star(9, 47, 2.6, HIDE)}</>;
    case 'smoke': return <>{puff(56, 14, 4.4)}{puff(52, 26, 3.6)}{puff(47.6, 34.6, 2.8)}</>;
    case 'ash': return <>{puff(52, 34, 3.4)}{puff(58, 44, 2.6)}<g fill={PINE} opacity=".7"><circle cx="50" cy="22" r="1.1" /><circle cx="56" cy="28" r=".9" /><circle cx="46" cy="41" r="1" /><circle cx="20" cy="20" r="1" /></g></>;
    case 'heat': return <path d="M12 56C8 51 16 48 12 43S16 35 12 30M19 50C16 46 22 44 19 40" {...line(HIDE, 2)} />;
    case 'bandage': return arm(p, 8, 15, 46, (
      <>
        {finger(p, 15, 46)}
        <rect x="11.6" y="31" width="6.8" height="8.4" rx="3.4" fill="#fff" stroke={PINE} strokeWidth=".9" />
        <path d="M11.8 34.4L18.2 36" {...line('#C9B48A', 1)} />
        <path d="M8 30L5.4 27.4M15 27.4V23.6M22 30L24.6 27.4" {...line(EMBER, 1.8)} />
      </>
    ));
    case 'campfire': return (
      <>
        <circle cx="13" cy="52" r="12" fill={EMBER} opacity=".3" />
        {flame(13, 51, 1)}
        <path d="M4 58L22 63M22 58L4 63" {...line('#6E4A2B', 3.4)} />
      </>
    );
    // A wet log, carried on the shoulder.
    case 'log': return (
      <>
        <g transform="translate(-1 3.4) rotate(-22 22 50)">
          <rect x="6" y="43" width="40" height="13" rx="6.5" fill={WOOD} stroke={PINE} strokeWidth="1.2" />
          <ellipse cx="13" cy="49.5" rx="5" ry="6" fill="#C99A62" stroke={PINE} strokeWidth="1" />
          <ellipse cx="13" cy="49.5" rx="2.2" ry="2.8" fill="none" stroke={WOOD} strokeWidth="1.2" />
        </g>
        {fist(p, 26, 55)}{drop(11, 61, .8)}{drop(20, 62, .65)}{drop(7, 40, .65)}
      </>
    );
    case 'pillow': return null;
  }
}
