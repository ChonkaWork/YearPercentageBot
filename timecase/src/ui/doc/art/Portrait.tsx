// `portrait` (docs/PLAN.md 4.4): 900 x 1150. A sepia oval portrait of a young woman, 1920s hair, high collar, a small brooch;
// a black mourning ribbon over the lower right corner; a brass plate with `name` and `year`. No text literals.
import type { ReactElement } from 'react';
import type { ArtProps } from './index';

export function Portrait({ labels }: ArtProps): ReactElement {
  return (
    <svg viewBox="0 0 900 1150" width="100%" role="img" aria-hidden="true" className="art-svg" data-art="portrait">
      <defs>
        <radialGradient id="pt-bg" cx="50%" cy="38%" r="70%"><stop offset="0" stopColor="#c9a97a" /><stop offset=".6" stopColor="#8e6b45" /><stop offset="1" stopColor="#3b2815" /></radialGradient>
        <radialGradient id="pt-skin" cx="48%" cy="40%" r="65%"><stop offset="0" stopColor="#ecd2ab" /><stop offset=".65" stopColor="#caa57a" /><stop offset="1" stopColor="#8f6a47" /></radialGradient>
        <linearGradient id="pt-hair" x1="0" x2="1"><stop offset="0" stopColor="#1b120b" /><stop offset=".4" stopColor="#4b3322" /><stop offset=".6" stopColor="#35241a" /><stop offset="1" stopColor="#120b06" /></linearGradient>
        <linearGradient id="pt-brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e1c27a" /><stop offset=".5" stopColor="#a98838" /><stop offset="1" stopColor="#765a1d" /></linearGradient>
        <linearGradient id="pt-mat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#efe5cf" /><stop offset="1" stopColor="#d9ccaa" /></linearGradient>
        <linearGradient id="pt-rib" x1="0" x2="1"><stop offset="0" stopColor="#050505" /><stop offset=".5" stopColor="#262626" /><stop offset="1" stopColor="#030303" /></linearGradient>
        <radialGradient id="pt-vig" cx="50%" cy="46%" r="55%"><stop offset=".55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#1c0f04" stopOpacity=".75" /></radialGradient>
        <clipPath id="pt-oval"><ellipse cx="450" cy="520" rx="330" ry="440" /></clipPath>
        <filter id="pt-soft"><feGaussianBlur stdDeviation="1.3" /></filter>
        <filter id="pt-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="9" /><feColorMatrix type="matrix" values="0 0 0 0 .2  0 0 0 0 .12  0 0 0 0 .05  0 0 0 .7 -.22" /></filter>
      </defs>
      {/* the mat */}
      <rect width="900" height="1150" fill="url(#pt-mat)" />
      <rect width="900" height="1150" fill="#9b8250" opacity=".16" filter="url(#pt-grain)" />
      <ellipse cx="450" cy="520" rx="346" ry="456" fill="#7c6a42" opacity=".5" />
      <ellipse cx="450" cy="520" rx="340" ry="450" fill="none" stroke="#b49a58" strokeWidth="5" />
      {/* the photograph */}
      <g clipPath="url(#pt-oval)">
        <rect x="100" y="60" width="700" height="920" fill="url(#pt-bg)" />
        <g filter="url(#pt-soft)">
          {/* shoulders and dress */}
          <path d="M110 1000 Q130 800 330 735 L570 735 Q770 800 790 1000 Z" fill="#2a1d14" />
          <path d="M330 735 Q450 800 570 735 L560 800 Q450 850 340 800 Z" fill="#150e08" opacity=".7" />
          {/* neck */}
          <path d="M392 600 L392 740 Q450 782 508 740 L508 600 Z" fill="#b48d63" />
          <path d="M392 640 Q450 700 508 640 L508 600 L392 600Z" fill="#7d5a3a" opacity=".45" />
          {/* high lace collar */}
          <path d="M366 640 Q450 700 534 640 L548 772 Q450 826 352 772 Z" fill="#efe3cc" />
          <path d="M352 772 Q450 826 548 772 L544 786 Q450 842 356 786Z" fill="#c9b898" />
          {Array.from({ length: 11 }, (_, i) => <circle key={i} cx={376 + i * 15} cy={760 + Math.sin(i / 10 * Math.PI) * 38} r="4.2" fill="#b8a782" />)}
          {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${384 + i * 19} 668 q5 14 0 26`} stroke="#bba98a" strokeWidth="2.4" fill="none" />)}
          {/* brooch */}
          <circle cx="450" cy="808" r="22" fill="#a98838" />
          <circle cx="450" cy="808" r="14" fill="#2a1d14" />
          <path d="M450 796 L459 808 L450 820 L441 808Z" fill="#d9c07a" />
          <circle cx="450" cy="808" r="22" fill="none" stroke="#5a431a" strokeWidth="2" />
          {/* hair behind */}
          <path d="M310 440 Q300 300 450 262 Q600 300 590 440 Q606 540 566 628 Q520 600 506 566 L394 566 Q380 600 334 628 Q294 540 310 440Z" fill="url(#pt-hair)" />
          {/* face */}
          <path d="M338 430 Q338 322 450 312 Q562 322 562 430 Q562 574 450 616 Q338 574 338 430Z" fill="url(#pt-skin)" />
          <path d="M338 460 Q338 574 450 616 Q560 574 562 460 Q548 560 450 596 Q352 560 338 460Z" fill="#6f4d30" opacity=".35" />
          {/* eyes, brows */}
          <path d="M376 448 Q408 424 436 448 Q408 460 376 448Z" fill="#f4e6ce" />
          <path d="M464 448 Q492 424 524 448 Q492 460 464 448Z" fill="#f4e6ce" />
          <circle cx="408" cy="445" r="10.5" fill="#2e1c10" /><circle cx="494" cy="445" r="10.5" fill="#2e1c10" />
          <circle cx="411" cy="441" r="3" fill="#fff" opacity=".8" /><circle cx="497" cy="441" r="3" fill="#fff" opacity=".8" />
          <path d="M370 440 Q408 410 440 436" stroke="#3a281a" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M460 436 Q492 410 530 440" stroke="#3a281a" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M384 460 Q408 474 432 462" stroke="#7a5535" strokeWidth="3" fill="none" opacity=".6" />
          <path d="M468 462 Q492 474 516 460" stroke="#7a5535" strokeWidth="3" fill="none" opacity=".6" />
          {/* nose */}
          <path d="M446 456 Q436 508 424 524 Q450 536 476 524 Q464 508 454 456" fill="#a37b52" opacity=".4" />
          <path d="M424 526 Q450 540 476 526" stroke="#6f4a2e" strokeWidth="3.5" fill="none" />
          {/* mouth */}
          <path d="M414 566 Q432 552 450 560 Q468 552 486 566 Q450 592 414 566Z" fill="#8a4c3a" />
          <path d="M414 566 Q450 576 486 566" stroke="#4f2a20" strokeWidth="2.6" fill="none" />
          <ellipse cx="378" cy="520" rx="26" ry="20" fill="#d19a7a" opacity=".3" /><ellipse cx="522" cy="520" rx="26" ry="20" fill="#d19a7a" opacity=".3" />
          {/* the bob: a side parting, finger waves */}
          <path d="M312 470 Q296 330 396 288 Q450 270 520 292 Q606 330 588 470 Q590 520 574 566 Q560 520 552 470 Q548 380 470 340 Q400 360 352 410 Q342 450 342 500 Q336 540 322 570 Q304 520 312 470Z" fill="url(#pt-hair)" />
          <path d="M470 338 Q540 360 552 470" stroke="#7b5a40" strokeWidth="5" fill="none" opacity=".6" />
          <path d="M330 440 Q352 410 372 436 T410 420" stroke="#6b4a33" strokeWidth="4" fill="none" opacity=".55" />
          <path d="M560 440 Q540 408 520 432" stroke="#6b4a33" strokeWidth="4" fill="none" opacity=".5" />
          <path d="M322 500 Q336 484 346 510 T332 560" stroke="#7b5a40" strokeWidth="4" fill="none" opacity=".55" />
          <path d="M578 500 Q564 484 554 510 T568 560" stroke="#7b5a40" strokeWidth="4" fill="none" opacity=".55" />
        </g>
        <rect x="100" y="60" width="700" height="920" fill="url(#pt-vig)" />
        <rect x="100" y="60" width="700" height="920" fill="#5b3d1a" opacity=".5" filter="url(#pt-grain)" />
      </g>
      <ellipse cx="450" cy="520" rx="330" ry="440" fill="none" stroke="#2a1b0c" strokeWidth="6" />
      {/* the brass plate */}
      <g>
        <rect x="262" y="1012" width="376" height="104" rx="6" fill="#000" opacity=".3" transform="translate(5 6)" />
        <rect x="262" y="1012" width="376" height="104" rx="6" fill="url(#pt-brass)" />
        <rect x="270" y="1020" width="360" height="88" rx="3" fill="none" stroke="#5b431a" strokeWidth="2" />
        {[[276, 1026], [624, 1026], [276, 1102], [624, 1102]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.5" fill="#5b431a" />)}
        <text x="450" y="1056" textAnchor="middle" className="art-t-print" fontSize="40" fontWeight="700" fill="#3b2a0d">{labels.name}</text>
        <text x="450" y="1098" textAnchor="middle" className="art-t-print" fontSize="40" fill="#3b2a0d">{labels.year}</text>
      </g>
      {/* the mourning ribbon over the lower right corner of the frame */}
      <g>
        <path d="M590 1150 L900 770 L900 880 L700 1150Z" fill="#000" opacity=".28" transform="translate(-6 -4)" />
        <path d="M600 1150 L900 780 L900 884 L704 1150Z" fill="url(#pt-rib)" />
        <path d="M640 1150 L900 828" stroke="#3a3a3a" strokeWidth="3" opacity=".7" />
        <path d="M744 1150 L900 956" stroke="#000" strokeWidth="5" opacity=".5" />
        <path d="M770 960 q40 30 50 70" stroke="#3a3a3a" strokeWidth="3" fill="none" opacity=".6" />
        <path d="M800 1020 q-30 -40 -90 -50" stroke="#000" strokeWidth="4" fill="none" opacity=".5" />
      </g>
    </svg>
  );
}
