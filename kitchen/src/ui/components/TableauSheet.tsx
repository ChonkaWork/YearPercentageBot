import type { ReactElement } from 'react';
import { incomeRates } from '../../ai/bots';
import { CONTENT } from '../../content/cards';
import { fmt, MARK_TEXT, markText, UK } from '../../content/uk';
import { useApp } from '../../state/store';
import { KINDS, type Seat } from '../../shared/types';
import { MarkArt } from '../art/CardArt';
import type { TableCtx } from '../hooks';
import { CardPanel } from './CardPanel';
import { CardTile } from './CardTile';
import { KindGlyph } from './Icons';
import { Sheet } from './Sheet';

export function TableauSheet({ c, seat }: { c: TableCtx; seat: Seat }): ReactElement {
  const { v } = c;
  const mine = seat === c.me;
  const selected = useApp((s) => s.selected);
  const select = useApp((s) => s.select);
  const openSheet = useApp((s) => s.openSheet);
  const sel = CONTENT.cards.find((d) => d.id === selected) ?? null;
  const rate = incomeRates(CONTENT, v)[seat];
  const title = mine ? UK.tableauTitleMine : fmt(UK.tableauTitleTheirs, { name: c.name(seat) });
  return (
    <Sheet testId="tableau-sheet" title={title} onClose={() => openSheet(null)}>
      {KINDS.map((k) => {
        const owned = CONTENT.cards.filter((d) => d.kind === k && (v.cards[seat][d.id] ?? 0) > 0);
        return (
          <section key={k} className={`fam k-${k}`}>
            <h3 className="fam-head"><KindGlyph kind={k} size={14} /><b>{UK.kinds[k].name}</b></h3>
            {owned.length === 0 ? <p className="note">{UK.tableauEmpty}</p> : (
              <div className="tiles">
                {owned.map((d) => <CardTile key={d.id} d={d} v={v} me={seat} market={false} count={v.cards[seat][d.id]} selected={selected === d.id} onClick={() => select(selected === d.id ? null : d.id)} />)}
              </div>
            )}
          </section>
        );
      })}
      <section className="fam">
        <h3 className="fam-head"><b>{UK.marksTitle}</b></h3>
        <ul className="mark-list">
          {CONTENT.landmarks.map((m) => {
            const built = v.marks[seat].includes(m.id);
            return (
              <li key={m.id} className={built ? 'built' : ''} data-built={built ? 1 : 0}>
                <MarkArt art={m.art} size={34} />
                <span><b>{MARK_TEXT[m.id].name}</b>{built ? ` · ${UK.markBuilt}` : ''}<br />{markText(CONTENT, m.id)}</span>
              </li>
            );
          })}
        </ul>
      </section>
      <p className="income" data-testid="income">{fmt(UK.incomeLine, { n: (Math.round(rate * 10) / 10).toFixed(1) })}</p>
      {sel ? <div className="panel-dock"><CardPanel d={sel} v={v} me={seat} buy={false} /></div> : null}
    </Sheet>
  );
}
