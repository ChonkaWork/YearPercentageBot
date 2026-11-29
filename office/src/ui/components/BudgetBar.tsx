import type { ReactElement } from 'react';
import { RULES } from '../../shared/constants';
import { IconCoin, IconHeart } from '../art/glyphs';

export function BudgetBar({ health, max = RULES.health, testId }: { health: number; max?: number; testId?: string }): ReactElement {
  const pct = Math.max(0, Math.min(100, (health / max) * 100));
  return (
    <span className="budget" data-testid={testId}>
      <IconHeart size={14} /><b className="budget-n">{health}</b>
      <span className="budget-bar"><i style={{ width: `${pct}%` }} /></span>
    </span>
  );
}

export function CoinBadge({ n, bump, testId }: { n: number; bump?: boolean; testId?: string }): ReactElement {
  return (
    <span className={`coinbadge ${bump ? 'bump' : ''}`} data-testid={testId}>
      <IconCoin size={16} /><b key={n} className="coin-n">{n}</b>
    </span>
  );
}
