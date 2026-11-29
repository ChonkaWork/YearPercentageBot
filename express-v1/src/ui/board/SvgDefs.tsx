// Shared SVG definitions (gradients, the deckle filter), rendered once at the app root so every board can reference them.
export function SvgDefs() {
  return (
    <svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <filter id="deckle" x="-3%" y="-3%" width="106%" height="106%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves={3} seed={7} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={15} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <radialGradient id="paper-grad" cx="50%" cy="46%" r="75%">
          <stop offset="0%" stopColor="#f6ead0" />
          <stop offset="70%" stopColor="#efdfbb" />
          <stop offset="100%" stopColor="#dcc79a" />
        </radialGradient>
        <radialGradient id="vignette" cx="50%" cy="50%" r="72%">
          <stop offset="62%" stopColor="#6a3b12" stopOpacity={0} />
          <stop offset="100%" stopColor="#5a2e0c" stopOpacity={0.34} />
        </radialGradient>
        {(['r', 'g', 'b', 'y'] as const).map((c) => (
          <radialGradient id={`glow-${c}`} key={c}>
            <stop offset="0%" stopColor={`var(--c-${c})`} stopOpacity={0.7} />
            <stop offset="60%" stopColor={`var(--c-${c})`} stopOpacity={0.25} />
            <stop offset="100%" stopColor={`var(--c-${c})`} stopOpacity={0} />
          </radialGradient>
        ))}
        <radialGradient id="glow-gold">
          <stop offset="0%" stopColor="#ffd27a" stopOpacity={0.8} />
          <stop offset="100%" stopColor="#ffd27a" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="glow-floo">
          <stop offset="0%" stopColor="#4fd08a" stopOpacity={0.85} />
          <stop offset="100%" stopColor="#4fd08a" stopOpacity={0} />
        </radialGradient>
      </defs>
    </svg>
  );
}
