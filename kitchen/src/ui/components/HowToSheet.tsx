import type { ReactElement } from 'react';
import { CONTENT } from '../../content/cards';
import { fmt, howVars, UK } from '../../content/uk';
import { useApp } from '../../state/store';
import { KINDS } from '../../shared/types';
import { KindGlyph } from './Icons';
import { Sheet } from './Sheet';

export function HowToSheet(): ReactElement {
  const openSheet = useApp((s) => s.openSheet);
  const vars = howVars(CONTENT);
  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} tall onClose={() => openSheet(null)}>
      <ol className="how">
        {UK.how.map((s) => <li key={s.h} className="how-card"><h3>{s.h}</h3><p>{fmt(s.p, vars)}</p></li>)}
      </ol>
      <h3 className="how-kinds-title">{UK.howKindsTitle}</h3>
      <ul className="how-kinds">
        {KINDS.map((k) => (
          <li key={k}><span className={`chip big k-${k}`}><KindGlyph kind={k} size={14} /><b>{UK.kinds[k].one}</b></span><span>{UK.kinds[k].rule}</span></li>
        ))}
      </ul>
      <p className="how-tip">{UK.howTip}</p>
    </Sheet>
  );
}
