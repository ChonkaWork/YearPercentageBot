// STUB (step 0): plain boxes, the callbacks wired. WS-A replaces the drawing and keeps these props exactly (docs/PLAN.md 10.3).
// Test ids (`shelf-<i>`, `cell-<r>-<c>`, `floor`) are emitted only when the board is not `readOnly`, so a second, read-only board
// (the opponent's) never duplicates them. The wrapper `my-board` belongs to GameScreen.
import type { ReactElement } from 'react';
import { RULES } from '../../content/rules';
import { Tile } from '../../art/Tile';
import { Rooster } from '../../art/Rooster';
import type { Board, Color, Target } from '../../shared/types';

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
  const { board, cell, readOnly } = p;
  const id = (s: string): string | undefined => (readOnly ? undefined : s);
  const box = (on: boolean): React.CSSProperties => ({ outline: on ? '2px solid var(--gold)' : undefined });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {RULES.shelves.map((cap, i) => {
        const sh = board.shelves[i];
        return (
          <div key={i} style={{ display: 'flex', gap: 4, alignItems: 'center', opacity: p.dimShelves?.includes(i) ? 0.4 : 1 }}>
            <button type="button" data-testid={id(`shelf-${i}`)} disabled={readOnly} onClick={() => p.onShelf?.(i)}
              style={{ display: 'flex', gap: 1, justifyContent: 'flex-end', width: 5 * (cell + 1), minHeight: cell, padding: 0, background: 'transparent', border: 0, ...box(!!p.litShelves?.includes(i)) }}>
              {Array.from({ length: cap }, (_, k) => (k >= cap - sh.n && sh.color
                ? <Tile key={k} kind={sh.color} size={cell} seed={i * 5 + k} />
                : <span key={k} style={{ width: cell, height: cell, background: 'var(--clay-2)', borderRadius: 3 }} />))}
            </button>
            <span aria-hidden="true">▸</span>
            <div style={{ display: 'flex', gap: 1 }}>
              {board.wall[i].map((t, c) => (
                <button key={c} type="button" data-testid={id(`cell-${i}-${c}`)} disabled={readOnly || !p.onCell} onClick={() => p.onCell?.(i, c)}
                  style={{ width: cell, height: cell, padding: 0, border: 0, background: 'var(--lime-2)', borderRadius: 3,
                    ...box(!!(p.choose && p.choose.row === i && p.choose.cols.includes(c)) || (p.pulseCell?.row === i && p.pulseCell.col === c)) }}>
                  {t ? <Tile kind={t} size={cell} seed={i * 5 + c} /> : p.free ? null : <Tile kind={RULES.layout[i][c]} size={cell} state="faint" />}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <button type="button" data-testid={id('floor')} disabled={readOnly || !p.onFloor} onClick={() => p.onFloor?.()}
        style={{ display: 'flex', gap: 1, padding: 0, background: 'transparent', border: 0, ...box(!!p.litFloor) }}>
        {RULES.floor.map((pen, k) => {
          const it = board.floor[k];
          return <span key={k} style={{ width: cell, minHeight: cell, background: 'var(--clay-2)', borderRadius: 3, fontSize: 10, color: 'var(--bad)' }}>
            {it === 'rooster' ? <Rooster size={cell} /> : it ? <Tile kind={it} size={cell} state="broken" /> : `−${pen}`}
          </span>;
        })}
      </button>
    </div>
  );
}
