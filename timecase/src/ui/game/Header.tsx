// The game header (docs/PLAN.md 3.3): the time chip, the two counts, the hint button.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { requestHintScroll } from '../../game/notebookNav';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { IconHint } from '../common/Icons';

export function Header({ v }: { v: GameView }): ReactElement {
  const setTab = useApp((s) => s.setTab);
  const other = v.side === 'past' ? 'present' : 'past';
  return (
    <header className="game-head" data-testid="game-header">
      <span className="side-chip" data-testid="side-chip" data-side={v.side}>{v.sides[v.side].name}</span>
      <div className="counts" data-testid="counts">
        <span data-testid="count-mine">{fmt(UK.headerMine, { n: v.mine.opened, total: v.mine.total })}</span>
        <span data-testid="count-partner" className="muted">{fmt(UK.headerPartner, { side: v.sides[other].name, n: v.partner.opened, total: v.partner.total })}</span>
      </div>
      <button type="button" className="icon-btn" data-testid="header-hint" aria-label={UK.headerHint} onClick={() => { requestHintScroll(); setTab('notebook'); }}>
        <IconHint />
      </button>
    </header>
  );
}
