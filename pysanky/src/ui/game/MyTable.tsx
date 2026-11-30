import type { ReactElement } from 'react';
import { BasketIcon, Sign } from '../../art/Icons';
import { Jar } from '../../art/Jar';
import { DyeEgg } from '../../art/Pysanka';
import { SIGN_INK } from '../../art/palette';
import { RULES } from '../../content/cards';
import { TOKEN_UK, UK, fmt } from '../../content/uk';
import { COLORS } from '../../shared/types';
import { useApp } from '../../state/store';
import { MiniCard } from './Card';
import { faceDown, useTable } from './table';

export function MyTable({ bump }: { bump: string | null }): ReactElement {
  const { me, mode } = useTable();
  const open = useApp((s) => s.openGameSheet);
  return (
    <div className="my-table" data-testid="my-table">
      {COLORS.map((c) => (
        <span key={c} className={'my-cell' + (bump === c ? ' bump' : '')} aria-label={fmt(UK.discountAria, { color: TOKEN_UK[c].name, n: me.discounts[c], m: me.tokens[c] })} data-testid={`my-${c}`}>
          <span className="my-egg"><DyeEgg color={c} size={30} /><b style={{ color: SIGN_INK[c] }}>{me.discounts[c]}</b></span>
          <span className="my-jar"><Jar kind={c} size={16} /><i>{me.tokens[c]}</i></span>
        </span>
      ))}
      <span className="my-cell wax" aria-label={fmt(UK.waxAria, { n: me.tokens.wax })}>
        <span className="my-egg"><Sign token="wax" size={24} /></span>
        <span className="my-jar"><i>{me.tokens.wax}</i></span>
      </span>
      <span className={'my-count' + (me.tokenCount >= RULES.handLimit ? ' full' : '')} aria-label={fmt(UK.tokensAria, { n: me.tokenCount, max: RULES.handLimit })} data-testid="token-count">{me.tokenCount}<small>/{RULES.handLimit}</small></span>
      <button type="button" className="basket" data-testid="basket" aria-label={fmt(UK.reservedAria, { n: me.reserved.length, max: RULES.reserveLimit })} onClick={() => open({ k: 'basket' })}>
        {me.reserved.length === 0 ? <><BasketIcon size={18} /><span>{UK.basketEmpty}</span></> : me.reserved.map((r, i) => <span key={i} className="basket-mini"><MiniCard id={r.card} hidden={faceDown(r, mode)} tier={r.tier} /></span>)}
      </button>
    </div>
  );
}
