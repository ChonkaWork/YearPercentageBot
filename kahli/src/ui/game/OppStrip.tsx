// The opponent strip (docs/PLAN.md 3.3): one button that opens the opponent sheet. A miniature of their board, or on tall screens the whole board.
import type { ReactElement } from 'react';
import { Icon } from '../../art/Icons';
import { GLAZE, LINE } from '../../art/palette';
import { Rooster } from '../../art/Rooster';
import { RULES } from '../../content/rules';
import { UK, fmt } from '../../content/uk';
import type { Board } from '../../shared/types';
import { BoardView } from './BoardView';

function Mini({ board, m }: { board: Board; m: number }): ReactElement {
  const g = m >= 11 ? 2 : 1.5;
  const dot = Math.max(2, Math.round(m / 3));
  return (
    <span className="mini-wrap">
      <span className="mini" style={{ gridTemplateColumns: `repeat(5, ${m}px)`, gap: g }} aria-hidden="true">
        {RULES.shelves.flatMap((cap, r) => [0, 1, 2, 3, 4].map((c) => {
          const sh = board.shelves[r];
          const slot = c - (5 - cap);                       // right-aligned staircase
          if (slot < 0) return <i key={`${r}${c}`} className="gone" style={{ width: m, height: m }} />;
          const filled = sh.color && slot >= cap - sh.n;
          return <i key={`${r}${c}`} style={{ width: m, height: m, background: filled && sh.color ? GLAZE[sh.color] : undefined, borderRadius: m / 4 }} />;
        }))}
      </span>
      <span className="mini" style={{ gridTemplateColumns: `repeat(5, ${m}px)`, gap: g }} aria-hidden="true">
        {board.wall.flatMap((row, r) => row.map((t, c) => (
          <i key={`${r}${c}`} style={{ width: m, height: m, background: t ? GLAZE[t] : undefined, borderRadius: m / 4 }}>
            {t ? <b style={{ width: dot, height: dot, background: LINE[t] }} /> : null}
          </i>
        )))}
      </span>
    </span>
  );
}

export function OppStrip({ board, free, name, hasRooster, tall, oppH, m, flash, onOpen }: {
  board: Board; free: boolean; name: string; hasRooster: boolean; tall: boolean; oppH: number; m: number; flash: boolean; onOpen: () => void;
}): ReactElement {
  const penalty = board.floor.length;
  return (
    <div className={'opp-strip' + (flash ? ' flash' : '')} data-testid="opp-strip" role="button" tabIndex={0} aria-label={fmt(UK.oppAria, { name })} style={{ height: oppH }}
      onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(); }}>
      <span className="opp-left">
        <span className="z">{UK.zoneOpp}{hasRooster ? <span className="opp-rooster"><Rooster size={14} /></span> : null}</span>
        <span className="opp-name"><span className="n">{name}</span><span className="big" data-testid="opp-strip-score">{board.score}</span></span>
        <span className="opp-floor" aria-hidden="true">
          {RULES.floor.map((_, k) => {
            const it = board.floor[k];
            return <i key={k} style={{ background: it === 'rooster' ? 'var(--gold)' : it ? GLAZE[it] : undefined }} />;
          })}
        </span>
        {tall ? <span className="opp-pen">−{board.floor.length === 0 ? 0 : RULES.floor.slice(0, penalty).reduce((a, b) => a + b, 0)}</span> : null}
      </span>
      {tall
        ? <span className="opp-board"><BoardView board={board} free={free} cell={20} pitch={24} readOnly /></span>
        : <Mini board={board} m={m} />}
      <span className="opp-enlarge" aria-hidden="true"><Icon name="enlarge" size={16} /></span>
    </div>
  );
}
