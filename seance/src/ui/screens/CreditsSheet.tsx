// The credits of the art deck: every engraving with its title, author, date, Commons page and licence (docs/CREDITS.md has the same list).
// Its own chunk: the list is read only when this sheet opens.
import { useEffect, useState, type ReactElement } from 'react';
import { artUrl } from '../../art/Cards';
import { fmt, UK } from '../../content/uk';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';

interface Credit { id: string; title: string; author: string; date: string; page: string; license: string }

export default function CreditsSheet(): ReactElement {
  const openShellSheet = useApp((s) => s.openShellSheet);
  const [list, setList] = useState<Credit[] | null>(null);
  useEffect(() => { void import('../../content/engravings.json').then((m) => setList(m.default as Credit[])); }, []);
  return (
    <Sheet testId="credits-sheet" title={UK.creditsTitle} onClose={() => openShellSheet('howto')}>
      <p className="credits-text">{UK.creditsText}</p>
      {list ? <p className="credits-count" data-testid="credits-count">{fmt(UK.creditsCount, { n: list.length })}</p> : <p className="credits-count">{UK.creditsLoading}</p>}
      <ul className="credits" data-testid="credits-list">
        {(list ?? []).map((c) => (
          <li className="credit" key={c.id} data-testid={`credit-${c.id}`}>
            <img className="credit-img" src={artUrl(c.id)} alt="" loading="lazy" decoding="async" width="48" height="67" />
            <div className="credit-txt">
              <b>{c.title}</b>
              <span>{c.author}, {c.date}</span>
              <span>{UK.creditsLicense}: {c.license}</span>
              <a href={c.page} target="_blank" rel="noopener noreferrer">{UK.creditsSource}: {c.page.replace(/^https?:\/\//, '')}</a>
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
