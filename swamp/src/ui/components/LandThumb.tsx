// A live miniature of a land (the partner's button in the action bar).
import { memo, useMemo } from 'react';
import type { ReactElement } from 'react';
import { tileOf } from '../../content/tiles';
import { DX, DY } from '../../engine/land';
import type { PlacedTile } from '../../shared/types';
import { TERRAIN_FILL } from '../board/Cell';
import { landWindow } from '../board/window';

export const LandThumb = memo(function LandThumb({ placed, size }: { placed: readonly PlacedTile[]; size: number }): ReactElement {
  const { cells, win } = useMemo(() => {
    const cs: { x: number; y: number; t: keyof typeof TERRAIN_FILL; w: number }[] = [];
    let minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (const p of placed) {
      const t = tileOf(p.tile);
      const b = { x: p.x + DX[p.dir], y: p.y + DY[p.dir] };
      cs.push({ x: p.x, y: p.y, t: t.a.t, w: t.a.w }, { ...b, t: t.b.t, w: t.b.w });
      minX = Math.min(minX, p.x, b.x); maxX = Math.max(maxX, p.x, b.x); minY = Math.min(minY, p.y, b.y); maxY = Math.max(maxY, p.y, b.y);
    }
    return { cells: cs, win: landWindow({ minX, maxX, minY, maxY }, size) };
  }, [placed, size]);
  return (
    <svg viewBox={`${win.x} ${win.y} ${win.side} ${win.side}`} className="thumb-svg" aria-hidden="true" focusable="false">
      <rect x={win.x} y={win.y} width={win.side} height={win.side} fill="#121a18" />
      <rect x="0.1" y="0.1" width="0.8" height="0.8" fill="#e3ef6b" />
      {cells.map((c, i) => (
        <g key={i}>
          <rect x={c.x + 0.03} y={c.y + 0.03} width="0.94" height="0.94" fill={TERRAIN_FILL[c.t]} />
          {c.w > 0 ? <circle cx={c.x + 0.7} cy={c.y + 0.3} r={0.2 + 0.05 * c.w} fill="#e3ef6b" /> : null}
        </g>
      ))}
    </svg>
  );
});
