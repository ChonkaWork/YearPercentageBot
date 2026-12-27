// Hair, headwear and facial hair. The head spans x 23..51, y 12..41; its centre is (37, 26). Never feathers.
import type { ReactElement } from 'react';
import type { Role } from '../../shared/types.ts';
import { EMBER, HIDE, PINE, ROLE_LOOK } from './colors.ts';
import type { Facial, Hair, Hat } from './parts.ts';

const TOP = 'M23 23C22 7 52 7 51 23C46 19.4 41 18.4 37 18.4S28 19.4 23 23Z';
const CURLS = [[24, 20], [26, 14], [31, 10], [37, 8.6], [43, 10], [48, 14], [50, 20]] as const;

export function BackHair({ hair, color }: { hair: Hair; color: string }): ReactElement | null {
  if (hair === 'long') return <path d="M21 26C19 4 55 4 53 26L55.4 51H18.6Z" fill={color} />;
  if (hair === 'tail') return <path d="M46 14C60 10 66 24 60 34C57 39 60 43 64 44C55 48 48 40 52 32C55 26 52 20 46 20Z" fill={color} />;
  if (hair === 'buns') return <><circle cx="21.6" cy="19" r="6.4" fill={color} /><circle cx="52.4" cy="19" r="6.4" fill={color} /></>;
  if (hair === 'pigtails') return (
    <>
      <path d="M24 20C12 20 10 34 15 43C17 37 20 37 22 40C27 34 27 26 24 20Z" fill={color} />
      <path d="M50 20C62 20 64 34 59 43C57 37 54 37 52 40C47 34 47 26 50 20Z" fill={color} />
    </>
  );
  return null;
}

export function FrontHair({ hair, color, skin }: { hair: Hair; color: string; skin: string }): ReactElement {
  switch (hair) {
    case 'cap': return <path d={TOP} fill={color} />;
    case 'tail': return <path d={TOP} fill={color} />;
    case 'tufts': return (
      <>
        <circle cx="24" cy="24" r="5" fill={color} /><circle cx="50" cy="24" r="5" fill={color} />
        <path d="M36 12.6Q34 8 39 6.4" stroke={color} strokeWidth="2" fill="none" strokeLinecap="round" />
      </>
    );
    case 'long': return <path d="M23 24C21 7 53 7 51 24C48 18 43 14.4 37 14.4S26 18 23 24Z" fill={color} />;
    case 'braids': return (
      <>
        <path d={TOP} fill={color} />
        <path d="M23.6 26V52M50.4 26V52" stroke={color} strokeWidth="6" strokeLinecap="round" />
        <path d="M21 33L26 35M21 40L26 42M48 35L53 33M48 42L53 40" stroke={skin} strokeWidth="1.5" />
        <path d="M20.8 49H26.4M47.6 49H53.2" stroke={EMBER} strokeWidth="3" />
      </>
    );
    case 'knot': return <><circle cx="37" cy="8" r="5.6" fill={color} /><path d={TOP} fill={color} /></>;
    case 'curls': return <>{CURLS.map(([x, y]) => <circle key={x} cx={x} cy={y} r="5.2" fill={color} />)}</>;
    case 'buns': return <path d="M23 24C21 8 53 8 51 24C47 17 40 17 37 13.6C34 17 27 17 23 24Z" fill={color} />;
    case 'pigtails': return <><path d={TOP} fill={color} /><circle cx="23.4" cy="21.4" r="2.6" fill={EMBER} /><circle cx="50.6" cy="21.4" r="2.6" fill={EMBER} /></>;
    case 'messy': return <path d="M22.6 25L19.6 17L24.8 17.6L24 8.6L31 12.4L34.6 5L40 11.6L47.4 6.8L47.6 14L55 13.4L50.6 19.4L52.6 25C48 19 42 18 37 18.4S27 20 22.6 25Z" fill={color} />;
    case 'bowl': return <path d="M22.4 27C20 4 54 4 51.6 27L48.6 25.4V18.6H25.4V25.4Z" fill={color} />;
    // Soaked: flat on the head, with three points stuck to the forehead.
    case 'wet': return <path d="M22.6 31C20 6 54 6 51.4 31L48 27C49 22 47 19 45.6 17.8L43.4 24L40.4 17.4L35.8 23L33.4 17.6L28.6 22.4L28 18.4C26 20 25 23 26 27Z" fill={color} />;
  }
}

export function Headwear({ hat, role, color }: { hat: Hat; role: Role; color: string }): ReactElement | null {
  const k = ROLE_LOOK[role];
  const dark = k.dark, spot = role === 'r3' ? HIDE : k.on;
  const straw = (
    <>
      <ellipse cx="37" cy="16" rx="21" ry="5" fill="#D9B45A" />
      <path d="M26.4 15.6C26.4 3.6 47.6 3.6 47.6 15.6Q37 18.4 26.4 15.6Z" fill="#E6C573" />
      <path d="M26.4 13.4Q37 16.4 47.6 13.4" stroke={PINE} strokeWidth="2.4" fill="none" />
    </>
  );
  switch (hat) {
    case 'none': return null;
    case 'band': return <><path d="M23.4 18.4Q37 13.6 50.6 18.4V22Q37 17.4 23.4 22Z" fill={dark} /><circle cx="37" cy="17.4" r="2" fill={EMBER} /></>;
    case 'straw': return straw;
    case 'holed': return (
      <>
        {straw}
        <path d="M38.6 6.4L43 7.6L41.6 9.4L43.8 11.4L39 11.6L37.6 9.2Z" fill={color} stroke={PINE} strokeWidth=".8" />
        <path d="M50 18.6L54 14.8L56.6 18Z" fill={k.color} />
      </>
    );
    // A hat two sizes too big, clearly someone else's, sliding over one side.
    case 'borrowed': return (
      <g transform="rotate(14 37 17)">
        <ellipse cx="37" cy="18" rx="25" ry="6" fill="#B98B3E" />
        <path d="M24 17.6C23 1 51 1 50 17.6Q37 21.4 24 17.6Z" fill="#CBA052" />
        <path d="M24.2 14.4Q37 18.4 49.8 14.4" stroke="#AE3A1C" strokeWidth="3" fill="none" />
      </g>
    );
    case 'cap': return (
      <>
        <path d="M22.8 19.4C22.8 4.8 51.2 4.8 51.2 19.4Q37 14.8 22.8 19.4Z" fill={dark} />
        <g fill={spot}><circle cx="30" cy="13.6" r="1.6" /><circle cx="37" cy="12.4" r="1.6" /><circle cx="44" cy="13.6" r="1.6" /></g>
      </>
    );
    case 'kerchief': return (
      <>
        <path d="M22 24C18.6 3.6 55.4 3.6 52 24C47 15.4 27 15.4 22 24Z" fill="#B9603A" />
        <path d="M51 18L60 16.4L56.6 22.4L60.6 26.6L52 23.4Z" fill="#B9603A" />
        <g fill={HIDE}><circle cx="29" cy="12.6" r="1.4" /><circle cx="37" cy="10.4" r="1.4" /><circle cx="45" cy="12.6" r="1.4" /></g>
      </>
    );
    case 'knit': return (
      <>
        <path d="M22.6 20C22 2.6 52 2.6 51.4 20Z" fill="#4B5F6B" />
        <rect x="21.6" y="16.4" width="30.8" height="5" rx="2.5" fill={HIDE} />
        <circle cx="37" cy="6.4" r="4.4" fill={HIDE} />
      </>
    );
    // A river daisy behind the ear.
    case 'flower': return (
      <g>
        {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx="49.6" cy="13.4" r="2.8" fill={HIDE} transform={`rotate(${a} 49.6 16.6)`} />)}
        <circle cx="49.6" cy="16.6" r="2.4" fill={EMBER} />
      </g>
    );
    // A folded-leaf hat, shaped like a little boat: the captain's.
    case 'boat': return (
      <>
        <path d="M17 17.6L37 2L57 17.6Q37 12.6 17 17.6Z" fill="#7C9A45" />
        <path d="M37 2V14.6" stroke="#4F6B2C" strokeWidth="1.6" />
        <path d="M20 17Q37 12.4 54 17" stroke={EMBER} strokeWidth="2.6" fill="none" />
      </>
    );
  }
}

export function FacialHair({ facial, color }: { facial: Facial; color: string }): ReactElement | null {
  switch (facial) {
    case 'none': return null;
    case 'mous': return <path d="M37 31.4C33 29 29.4 31 28.4 34.4C32 35 35 34.4 37 32.6C39 34.4 42 35 45.6 34.4C44.6 31 41 29 37 31.4Z" fill={color} />;
    case 'handlebar': return <path d="M37 31C33 28.6 30 33 26.6 32.6C24.6 32.4 24 30.4 25.4 29.4C22 29.6 21.6 35.4 27 36C31.6 36.6 35 33.8 37 32.4C39 33.8 42.4 36.6 47 36C52.4 35.4 52 29.6 48.6 29.4C50 30.4 49.4 32.4 47.4 32.6C44 33 41 28.6 37 31Z" fill={color} />;
    case 'beard': return <path d="M24.6 30C25.4 45 32 49 37 49S48.6 45 49.4 30C46 34 42 31.4 37 31.4S28 34 24.6 30Z" fill={color} />;
    case 'longbeard': return <path d="M24.4 30C23 46 27 54 37 64C47 54 51 46 49.6 30C46 34 42 31 37 31S28 34 24.4 30Z" fill={color} />;
    case 'stubble': return <path d="M25.6 31C26.4 39 31 42.4 37 42.4S47.6 39 48.4 31C45 35 42 33 37 33S29 35 25.6 31Z" fill={color} opacity=".35" />;
  }
}
