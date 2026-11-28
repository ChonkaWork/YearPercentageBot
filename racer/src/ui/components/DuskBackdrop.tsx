/** Title backdrop: low sun cut by road stripes, basalt ridges and a road running to the horizon. Pure SVG + CSS. */
export function DuskBackdrop(): JSX.Element {
  const bands: JSX.Element[] = [];
  // Stripes cut out of the sun, thicker toward the horizon.
  for (let i = 0; i < 7; i++) {
    const y = 380 + i * 24;
    bands.push(<rect key={i} x="900" y={y} width="500" height={2 + i * 2.4} fill="#1a0d34" />);
  }
  // Centre dashes in perspective toward the vanishing point (1150, 560).
  const dashes: JSX.Element[] = [];
  for (let i = 0; i < 8; i++) {
    const d0 = Math.pow((i + 0.1) / 8, 2.1);
    const d1 = Math.pow((i + 0.55) / 8, 2.1);
    const pt = (d: number, sign: number): string => `${1150 + sign * (1 + 17 * d) + 200 * d},${560 + 340 * d}`;
    dashes.push(
      <polygon
        key={i}
        className="dusk-dash"
        points={`${pt(d0, -1)} ${pt(d0, 1)} ${pt(d1, 1)} ${pt(d1, -1)}`}
        fill="#ffd9a0"
        opacity={0.35 + (i / 8) * 0.6}
        style={{ animationDelay: `${-i * 0.2}s` }}
      />,
    );
  }
  return (
    <div className="dusk-backdrop" aria-hidden="true">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="dk-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b0a14" />
            <stop offset="0.38" stopColor="#1d1240" />
            <stop offset="0.62" stopColor="#5a1f68" />
            <stop offset="0.86" stopColor="#ff3fa4" />
            <stop offset="1" stopColor="#ff8a3d" />
          </linearGradient>
          <linearGradient id="dk-sun" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd23f" />
            <stop offset="0.55" stopColor="#ff6b3d" />
            <stop offset="1" stopColor="#ff3fa4" />
          </linearGradient>
          <linearGradient id="dk-road" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a2146" />
            <stop offset="1" stopColor="#120e24" />
          </linearGradient>
          <linearGradient id="dk-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a1e5c" />
            <stop offset="1" stopColor="#0b0a14" />
          </linearGradient>
          <clipPath id="dk-sunclip"><circle cx="1150" cy="520" r="230" /></clipPath>
          <radialGradient id="dk-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ff6b3d" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ff6b3d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#dk-sky)" />
        <g className="dusk-stars" fill="#fff">
          {[
            [140, 90, 2], [330, 170, 1.6], [520, 60, 2.2], [760, 130, 1.6], [980, 70, 2], [1220, 150, 1.8], [1420, 80, 2.4], [1530, 210, 1.6], [90, 260, 1.5], [420, 290, 1.4],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} opacity={0.5} style={{ animationDelay: `${-i * 0.7}s` }} />
          ))}
        </g>
        <circle cx="1150" cy="520" r="380" fill="url(#dk-glow)" />
        <circle cx="1150" cy="520" r="230" fill="url(#dk-sun)" />
        <g clipPath="url(#dk-sunclip)">{bands}</g>
        <path d="M0 560 L120 500 L230 548 L360 470 L470 540 L600 495 L720 556 L860 520 L1000 548 L1150 522 L1300 556 L1420 505 L1520 540 L1600 512 L1600 900 L0 900 Z" fill="#241247" />
        <path d="M0 600 L150 560 L300 600 L430 566 L580 606 L720 575 L880 600 L1000 580 L1150 600 L1330 572 L1480 604 L1600 585 L1600 900 L0 900 Z" fill="#170c33" />
        <rect y="598" width="1600" height="302" fill="url(#dk-ground)" opacity="0.9" />
        <path d="M1150 560 L1770 900 L530 900 Z" fill="url(#dk-road)" />
        <path d="M1150 560 L1190 900 L1110 900 Z" fill="none" />
        <path d="M1150 560 L1770 900 L1700 900 L1150 566 Z" fill="#ff3fa4" opacity="0.55" />
        <path d="M1150 560 L530 900 L600 900 L1150 566 Z" fill="#19c3b1" opacity="0.5" />
        <g>{dashes}</g>
      </svg>
      <div className="dusk-vignette" />
    </div>
  );
}
