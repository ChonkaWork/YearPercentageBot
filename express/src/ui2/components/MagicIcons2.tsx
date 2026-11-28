// Gold-ink icons of the two magic faces that are not pieces (PLAN-V2 2.3): the owl and the wand, drawn on a 100x100 tile.
import type { MagicFace2 } from '../../shared/types2';

export function OwlIcon() {
  return (
    <g className="magic-ink">
      <path d="M26 82 V44 Q26 22 50 22 Q74 22 74 44 V82 Q62 90 50 90 Q38 90 26 82 Z" />
      <path d="M28 30 L22 16 L40 24 M72 30 L78 16 L60 24" />
      <circle cx={40} cy={44} r={9} />
      <circle cx={60} cy={44} r={9} />
      <circle cx={40} cy={44} r={3} className="magic-fill" />
      <circle cx={60} cy={44} r={3} className="magic-fill" />
      <path d="M45 56 L50 66 L55 56 Z" className="magic-fill" />
      <path d="M36 74 q4 4 8 0 M46 74 q4 4 8 0 M56 74 q4 4 8 0" strokeWidth={3} />
    </g>
  );
}

const SPARK = (x: number, y: number, r: number): string =>
  `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`;

export function WandIcon() {
  return (
    <g className="magic-ink">
      <path d="M22 80 L62 40" strokeWidth={7} />
      <path d="M62 40 L72 30" stroke="#f4eeff" strokeWidth={7} />
      <path d={SPARK(74, 26, 14)} className="magic-fill" />
      <path d={SPARK(30, 36, 7)} className="magic-fill" />
      <path d={SPARK(84, 60, 6)} className="magic-fill" />
    </g>
  );
}

export function isNonPieceFace(face: MagicFace2): face is 'owl' | 'wand' {
  return face === 'owl' || face === 'wand';
}
