// One player's board (docs/PLAN.md 10.3): five shelves as a staircase against the gutter, the 5x5 stove, the shard row.
// Test ids (`shelf-<i>`, `cell-<r>-<c>`, `floor`, `penalty`) are emitted only when the board is not `readOnly`, so a second,
// read-only board (the opponent's) never duplicates them. The wrapper `my-board` belongs to GameScreen.
import type { ReactElement } from 'react';
import { Tile } from '../../art/Tile';
import { RULES } from '../../content/rules';
import { KIND_UK, UK, fmt } from '../../content/uk';
import { scoreAt } from '../../engine/rules';
import type { Board, Color, Target } from '../../shared/types';
import { FloorRow } from './FloorRow';

export interface BoardViewProps {
  board: Board; free: boolean; cell: number; pitch: number;          // sizes in px
  readOnly?: boolean;
  litShelves?: number[]; litFloor?: boolean; dimShelves?: number[];   // picking (5.2)
  ghost?: { to: Target; color: Color; placed: number; broke: number; rooster: boolean } | null;
  pulseCell?: { row: number; col: number } | null;                    // where a completing shelf's tile will go
  choose?: { row: number; color: Color; cols: number[]; picked: number | null } | null;   // free stove (5.3)
  mark?: { rows?: number[]; cols?: number[] };                        // gold outlines (result)
  onShelf?(i: number): void; onFloor?(): void; onCell?(row: number, col: number): void;
}

export function BoardView(p: BoardViewProps): ReactElement {
  const { board, cell, pitch, readOnly, ghost } = p;
  const id = (s: string): string | undefined => (readOnly ? undefined : s);
  const gap = cell >= 26 ? 2 : 1;
  const span = 5 * cell + 4 * gap;                       // the width of the shelves and of the stove
  const inset = (pitch - cell) / 2;
  const labels = cell >= 26;
  const interactive = !readOnly;

  const shelfGhost = ghost && ghost.to !== 'floor' ? ghost : null;
  const completes = (i: number): boolean => {
    const cap = RULES.shelves[i];
    const have = board.shelves[i].n;
    return have === cap || (!!shelfGhost && shelfGhost.to === i && have + shelfGhost.placed >= cap);
  };

  // the run the chosen cell would join, to be outlined (5.3)
  const runCells = new Set<string>();
  let chosenPoints = new Map<number, number>();
  if (p.choose) {
    const row = p.choose.row;
    chosenPoints = new Map(p.choose.cols.map((c) => {
      const w = board.wall.map((r) => r.slice());
      w[row][c] = p.choose!.color;
      return [c, scoreAt(w, row, c).points];
    }));
    if (p.choose.picked !== null) {
      const c = p.choose.picked;
      const w = board.wall.map((r) => r.slice());
      w[row][c] = p.choose.color;
      for (let x = c - 1; x >= 0 && w[row][x] !== null; x--) runCells.add(`${row}-${x}`);
      for (let x = c + 1; x < 5 && w[row][x] !== null; x++) runCells.add(`${row}-${x}`);
      for (let y = row - 1; y >= 0 && w[y][c] !== null; y--) runCells.add(`${y}-${c}`);
      for (let y = row + 1; y < 5 && w[y][c] !== null; y++) runCells.add(`${y}-${c}`);
    }
  }

  const rowTop = (r: number): number => r * pitch + inset;
  return (
    <div className={'bv' + (readOnly ? ' ro' : '')} style={{ ['--bv-c' as string]: `${cell}px` }}>
      {labels ? (
        <div className="bv-labels">
          <span className="bv-zone" style={{ width: span }}>{UK.zoneShelves}</span>
          <span className="bv-zone bv-zone-stove" style={{ width: span }}>{UK.zoneStove}</span>
        </div>
      ) : null}
      <div className="bv-rows">
        {RULES.shelves.map((cap, i) => {
          const sh = board.shelves[i];
          const lit = !!p.litShelves?.includes(i);
          const dim = !!p.dimShelves?.includes(i);
          const chosen = !!shelfGhost && shelfGhost.to === i;
          const full = completes(i);
          const aria = sh.n === 0 ? fmt(UK.shelfEmptyAria, { n: i + 1, size: cap }) : fmt(UK.shelfAria, { n: i + 1, have: sh.n, size: cap });
          const cells = Array.from({ length: cap }, (_, k) => {
            const filled = sh.color !== null && k >= cap - sh.n;
            const ghostHere = chosen && k >= cap - sh.n - shelfGhost.placed && k < cap - sh.n;
            return (
              <span key={k} className={'bv-sock' + (filled ? ' on' : '') + (lit && !filled ? ' pulse' : '')} style={{ width: cell, height: cell, borderRadius: Math.max(3, cell / 6) }}>
                {filled && sh.color ? <Tile kind={sh.color} size={cell} seed={i * 5 + k} /> : null}
                {ghostHere && shelfGhost ? <Tile kind={shelfGhost.color} size={cell} seed={i * 5 + k} state="ghost" /> : null}
              </span>
            );
          });
          const rowStyle = { height: pitch, gridTemplateColumns: `${span}px 1fr ${span}px` };
          return (
            <div key={i} className={'bv-row' + (dim ? ' dim' : '')} style={rowStyle}>
              {interactive ? (
                <button type="button" className="bv-shelf" data-testid={`shelf-${i}`} aria-label={aria} onClick={() => p.onShelf?.(i)} style={{ height: pitch }}>
                  <span className={'bv-shelf-in' + (lit ? ' lit' : '') + (chosen ? ' chosen' : '')} style={{ gap, padding: lit || chosen ? 2 : 0, margin: lit || chosen ? -2 : 0 }}>{cells}</span>
                </button>
              ) : (
                <div className="bv-shelf" role="img" aria-label={aria} style={{ height: pitch }}><span className="bv-shelf-in" style={{ gap }}>{cells}</span></div>
              )}
              <span className={'bv-arrow' + (full ? ' full' : '')} aria-hidden="true" />
              <div className="bv-stove-row" style={{ gap, height: pitch }}>
                {board.wall[i].map((t, c) => {
                  const here = p.choose && p.choose.row === i;
                  const legal = !!here && p.choose!.cols.includes(c);
                  const picked = !!here && p.choose!.picked === c;
                  const pulse = p.pulseCell?.row === i && p.pulseCell.col === c;
                  const badInRow = !!here && !legal && t === null;
                  const kindHere: Color = RULES.layout[i][c];
                  const what = t ? KIND_UK[t].name : p.free ? UK.stoveCellEmpty : fmt(UK.stoveCellFor, { kind: KIND_UK[kindHere].name });
                  const inner = t ? <Tile kind={t} size={cell} seed={i * 5 + c} />
                    : picked && p.choose ? <Tile kind={p.choose.color} size={cell} seed={i * 5 + c} state="ghost" />
                    : p.free ? <span className="bv-free-dot" />
                    : <Tile kind={kindHere} size={cell} state="faint" seed={i * 5 + c} />;
                  const cls = 'bv-cell' + (p.free && !t ? ' free' : '') + (legal ? ' legal' : '') + (picked ? ' picked' : '') + (pulse ? ' pulse' : '') + (badInRow ? ' bad' : '') + (runCells.has(`${i}-${c}`) ? ' run' : '');
                  const style = { width: cell, height: cell, borderRadius: Math.max(3, cell / 6) };
                  const aria = fmt(UK.stoveCellAria, { row: i + 1, col: c + 1, what });
                  const badge = legal && !picked ? <span className="bv-plus" style={{ fontSize: Math.max(10, cell * 0.38) }}>+{chosenPoints.get(c) ?? 0}</span> : null;
                  return p.onCell && interactive ? (
                    <button key={c} type="button" className={cls + ' btn-cell'} data-testid={`cell-${i}-${c}`} aria-label={aria} onClick={() => p.onCell?.(i, c)} style={{ ...style, width: cell + gap, marginRight: -gap, height: pitch, borderRadius: 0 }}>
                      <span className={'bv-cell-in' + (legal ? ' legal' : '') + (picked ? ' picked' : '') + (badInRow ? ' bad' : '') + (p.free && !t ? ' free' : '')} style={{ ...style }}>{inner}{badge}</span>
                    </button>
                  ) : (
                    <div key={c} className={cls} data-testid={id(`cell-${i}-${c}`)} role="img" aria-label={aria} style={style}>{inner}{badge}</div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {p.mark ? (
          <div className="bv-marks" aria-hidden="true" style={{ width: span }}>
            {p.mark.rows?.map((r) => <span key={`r${r}`} className="bv-mark" style={{ left: -3, top: rowTop(r) - 3, width: span + 6, height: cell + 6 }} />)}
            {p.mark.cols?.map((c) => <span key={`c${c}`} className="bv-mark" style={{ left: c * (cell + gap) - 3, top: rowTop(0) - 3, width: cell + 6, height: 4 * pitch + cell + 6 }} />)}
          </div>
        ) : null}
      </div>
      <FloorRow board={board} cell={cell} gap={gap} readOnly={readOnly} lit={p.litFloor} showLabel={labels}
        ghost={ghost ? { color: ghost.color, broke: ghost.broke, rooster: ghost.rooster } : null}
        onFloor={interactive ? p.onFloor : undefined} />
    </div>
  );
}
