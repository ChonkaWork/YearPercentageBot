import type { ReactElement } from 'react';
import { CONTENT } from '../../content/cards';
import { fmt, UK } from '../../content/uk';
import { myBuyStep } from '../../game/helpers';
import { useApp } from '../../state/store';
import { KINDS } from '../../shared/types';
import type { TableCtx } from '../hooks';
import { MarkButton } from './SeatBar';
import { CardPanel } from './CardPanel';
import { CardTile } from './CardTile';
import { KindGlyph } from './Icons';
import { Sheet } from './Sheet';

export function MarketSheet({ c }: { c: TableCtx }): ReactElement {
  const { v, me } = c;
  const selected = useApp((s) => s.selected);
  const select = useApp((s) => s.select);
  const openSheet = useApp((s) => s.openSheet);
  const sel = CONTENT.cards.find((d) => d.id === selected) ?? null;
  const buying = myBuyStep(v);
  return (
    <Sheet testId="market-sheet" title={UK.marketTitle} tall onClose={() => openSheet(null)} aside={<span className="sheet-purse" data-testid="market-purse">{fmt(UK.marketPurse, { n: v.coins[me] })}</span>}>
      <p className="sheet-hint">{buying ? UK.marketHintBuy : UK.marketHintLook}</p>
      {KINDS.map((k) => (
        <section key={k} className={`fam k-${k}`}>
          <h3 className="fam-head"><KindGlyph kind={k} size={14} /><b>{UK.kinds[k].name}</b><span>{UK.kinds[k].rule}</span></h3>
          <div className="tiles">
            {CONTENT.cards.filter((d) => d.kind === k).map((d) => (
              <CardTile key={d.id} d={d} v={v} me={me} market selected={selected === d.id} onClick={() => select(selected === d.id ? null : d.id)} />
            ))}
          </div>
        </section>
      ))}
      <section className="fam marks-row">
        <h3 className="fam-head"><b>{UK.marksTitle}</b></h3>
        <div className="marks inline">
          {CONTENT.landmarks.map((m) => <MarkButton key={m.id} id={m.id} v={v} t={v} me={me} testId={`market-mark-${m.id}`} />)}
        </div>
      </section>
      {sel ? <div className="panel-dock"><CardPanel d={sel} v={v} me={me} buy /></div> : null}
    </Sheet>
  );
}
