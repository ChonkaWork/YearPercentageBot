// A finished stove at a small size, for the reveal and the result table (docs/PLAN.md 3.4, 12): the 5x5 grid with gold outlines on full
// rows and columns, and a sweep over the kinds that are complete. Drawn here (not with BoardView) because the shelves do not matter any more.
import type { ReactElement } from 'react';
import { Tile } from '../../art/Tile';
import { RULES } from '../../content/rules';
import type { Color } from '../../shared/types';

export interface StoveMiniProps {
  wall: (Color | null)[][]; free: boolean; cell: number;
  rows?: number[]; cols?: number[]; sweep?: Color[]; frame?: boolean; testId?: string; label?: string;
}

export function StoveMini({ wall, free, cell, rows = [], cols = [], sweep = [], frame, testId, label }: StoveMiniProps): ReactElement {
  const gap = 2;
  const pad = 4;
  const span = 5 * cell + 4 * gap;
  const at = (i: number): number => pad + i * (cell + gap);
  return (
    <div className={'sm' + (frame ? ' sm-win' : '')} data-testid={testId} role="img" aria-label={label} style={{ width: span + 2 * pad, height: span + 2 * pad, padding: pad, gap }}>
      {wall.map((row, r) => row.map((t, c) => (
        <span key={`${r}-${c}`} className={'sm-cell' + (t && sweep.includes(t) ? ' sweep' : '')} style={{ width: cell, height: cell }}>
          {t ? <Tile kind={t} size={cell} seed={r * 5 + c} /> : free ? <i className="sm-dot" /> : <Tile kind={RULES.layout[r][c]} size={cell} state="faint" seed={r * 5 + c} />}
        </span>
      )))}
      {rows.map((r) => <span key={`r${r}`} className="sm-mark" style={{ left: at(0) - 3, top: at(r) - 3, width: span + 6, height: cell + 6 }} />)}
      {cols.map((c) => <span key={`c${c}`} className="sm-mark" style={{ left: at(c) - 3, top: at(0) - 3, width: cell + 6, height: span + 6 }} />)}
    </div>
  );
}
