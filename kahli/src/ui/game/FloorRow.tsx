// The shard row (docs/PLAN.md 3.3, 10.3): seven sockets with their penalties printed under them, the rooster or broken tiles in the
// taken ones, and at the right the label and the running penalty. Used by BoardView; ghosts show where a pick would break.
import type { ReactElement } from 'react';
import { Rooster } from '../../art/Rooster';
import { Tile } from '../../art/Tile';
import { RULES } from '../../content/rules';
import { UK, fmt, plural, NOUNS } from '../../content/uk';
import { floorPenalty } from '../../engine/rules';
import type { Board, Color } from '../../shared/types';

export interface FloorGhost { color: Color; broke: number; rooster: boolean }

/** The slots a ghost would take, in order: the rooster first, then the broken tiles. */
export function floorGhostSlots(board: Board, g: FloorGhost | null): { rooster: number | null; broken: number[] } {
  if (!g) return { rooster: null, broken: [] };
  const slots = RULES.floor.length;
  let at = board.floor.length;
  let rooster: number | null = null;
  if (g.rooster && at < slots) rooster = at++;
  const broken: number[] = [];
  for (let i = 0; i < g.broke && at < slots; i++) broken.push(at++);
  return { rooster, broken };
}

export function FloorRow({ board, cell, gap, ghost, lit, readOnly, onFloor, showLabel }: {
  board: Board; cell: number; gap: number; ghost: FloorGhost | null; lit?: boolean; readOnly?: boolean; onFloor?: () => void; showLabel: boolean;
}): ReactElement {
  const gh = floorGhostSlots(board, ghost);
  const before = floorPenalty(RULES, board.floor.length);
  const after = floorPenalty(RULES, board.floor.length + (gh.rooster !== null ? 1 : 0) + gh.broken.length);
  const taken = board.floor.length;
  const small = cell < 26;
  const pen = (
    <span className="bv-pen" data-testid={readOnly ? undefined : 'penalty'} data-n={after > before ? after : before}
      style={{ fontSize: small ? 12 : 17 }}>
      {after > before ? <><span className="bv-pen-old">−{before}</span>{'→'}−{after}</> : before > 0 ? `−${before}` : '0'}
    </span>
  );
  const body = (
    <>
      <span className="bv-floor-slots" style={{ gap }}>
        {RULES.floor.map((n, k) => {
          const it = board.floor[k];
          const gBroken = gh.broken.includes(k);
          const gRooster = gh.rooster === k;
          return (
            <span key={k} className="bv-slot-col" style={{ width: cell }}>
              <span className={'bv-sock' + (it || gBroken || gRooster ? '' : ' empty')} style={{ width: cell, height: cell, borderRadius: Math.max(3, cell / 6) }}>
                {it === 'rooster' ? <Rooster size={cell} /> : it ? <Tile kind={it} size={cell} seed={70 + k} state="broken" /> : null}
                {gRooster ? <span className="bv-ghost"><Rooster size={cell} /></span> : null}
                {gBroken && ghost ? <span className="bv-ghost"><Tile kind={ghost.color} size={cell} seed={70 + k} state="broken" /></span> : null}
              </span>
              <span className="bv-slot-n" style={{ fontSize: small ? 8.5 : 10 }}>−{n}</span>
            </span>
          );
        })}
      </span>
      <span className="bv-floor-side">
        {showLabel ? <span className="bv-zone bv-zone-floor">{UK.zoneFloor}</span> : null}
        {pen}
      </span>
    </>
  );
  const aria = fmt(UK.floorAria, { n: taken, points: plural(before, NOUNS.point) });
  if (readOnly || !onFloor) return <div className="bv-floor" aria-label={aria} data-testid={readOnly ? undefined : 'floor'} role="img" style={{ gap: 6 }}>{body}</div>;
  return (
    <button type="button" className={'bv-floor bv-floor-btn' + (lit ? ' lit' : '')} data-testid="floor" aria-label={aria} onClick={onFloor} style={{ gap: 6 }}>{body}</button>
  );
}
