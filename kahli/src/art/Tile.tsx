// STUB (step 0). WS-A replaces the body with the painted tile of docs/PLAN.md 10.2 and keeps these props.
import type { ReactElement } from 'react';
import { KIND_UK } from '../content/uk';
import type { Color } from '../shared/types';

export type TileState = 'normal' | 'ghost' | 'faint' | 'broken';
export interface TileProps { kind: Color; size: number; seed?: number; state?: TileState }

const GLAZE: Record<Color, string> = {
  green: 'var(--glaze-green)', ochre: 'var(--glaze-ochre)', terra: 'var(--glaze-terra)', cobalt: 'var(--glaze-cobalt)', cream: 'var(--glaze-cream)',
};
const LINE: Record<Color, string> = {
  green: 'var(--line-green)', ochre: 'var(--line-ochre)', terra: 'var(--line-terra)', cobalt: 'var(--line-cobalt)', cream: 'var(--line-cream)',
};

export function Tile({ kind, size, state = 'normal' }: TileProps): ReactElement {
  const faint = state === 'faint';
  return (
    <span
      data-kind={kind} data-state={state} aria-hidden="true"
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: size, height: size, borderRadius: Math.max(2, size / 8),
        background: faint ? 'var(--clay)' : GLAZE[kind], color: faint ? GLAZE[kind] : LINE[kind], opacity: state === 'ghost' ? 0.5 : faint ? 0.7 : 1,
        outline: state === 'ghost' ? '1px dashed var(--gold)' : undefined, fontSize: Math.max(6, size * 0.5), fontWeight: 800, lineHeight: 1,
      }}
    >{state === 'broken' ? '×' : KIND_UK[kind].name[0].toUpperCase()}</span>
  );
}
