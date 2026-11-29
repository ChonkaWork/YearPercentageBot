// Inspect sheets: a big card with everything the tile cannot show.
import type { ReactElement, ReactNode } from 'react';
import { card, emp } from '../../content/cards';
import { DEPT, FLOOR_NAME, fmt, GOLD_NAME, KEYWORD, UI } from '../../content/uk';
import { X } from '../../content/ws3';
import type { Dept, Keyword } from '../../shared/types';
import { DeptGlyph, KwGlyph } from '../art/glyphs';
import { DeckCardTile } from './DeckCardTile';
import { Sheet } from './Sheet';
import { UnitTile } from './UnitTile';
import type { TileUnit } from './UnitTile';

const KW_ORDER: Keyword[] = ['taunt', 'shield', 'toxic', 'overtime', 'reborn', 'cleave'];

export function DeptChip({ dept }: { dept: Dept }): ReactElement {
  return <span className="chip" style={{ borderColor: `var(--d-${dept})` }}><DeptGlyph dept={dept} size={14} />{DEPT[dept].name}</span>;
}

export function KeywordList({ kw, temp }: { kw: Keyword[]; temp?: Keyword[] }): ReactElement | null {
  const all = KW_ORDER.filter((k) => kw.includes(k) || temp?.includes(k));
  if (all.length === 0) return null;
  return (
    <ul className="kwlist">
      {all.map((k) => (
        <li key={k}><span className="kwicon"><KwGlyph kw={k} size={18} /></span><span><b>{KEYWORD[k].name}</b>{temp?.includes(k) && !kw.includes(k) ? X.kwTemp : ''}. {KEYWORD[k].text}</span></li>
      ))}
    </ul>
  );
}

export function InspectUnit({ unit, badge, onClose, footer, testId = 'inspect-sheet', title }: {
  unit: TileUnit; badge?: '×2' | '×3' | null; onClose(): void; footer?: ReactNode; testId?: string; title?: string;
}): ReactElement {
  const d = emp(unit.id);
  const ability = unit.gold ? d.textGold : d.text;
  return (
    <Sheet title={title ?? d.name} onClose={onClose} testId={testId} footer={footer}>
      <div className="inspect">
        <div className="inspect-card"><UnitTile unit={unit} size="big" badge={badge} testId="inspect-tile" /></div>
        <div className="chips">
          <DeptChip dept={d.dept} />
          {d.token ? null : <span className="chip">{FLOOR_NAME[d.floor]}</span>}
          {unit.gold ? <span className="chip gold">{GOLD_NAME}</span> : null}
        </div>
        <KeywordList kw={unit.kw} temp={unit.temp} />
        {ability ? <p className="ability" data-testid="inspect-text">{ability}</p> : <p className="note">{X.noAbility}</p>}
        <p className="flavor">{d.flavor}</p>
      </div>
    </Sheet>
  );
}

export function InspectCard({ id, boardDepts, onClose, footer, testId = 'inspect-sheet' }: {
  id: string; boardDepts?: Dept[]; onClose(): void; footer?: ReactNode; testId?: string;
}): ReactElement {
  const c = card(id);
  const active = !!c.dept && !!boardDepts?.includes(c.dept);
  return (
    <Sheet title={c.name} onClose={onClose} testId={testId} footer={footer}>
      <div className="inspect">
        <div className="inspect-card wide"><DeckCardTile id={id} size="big" ally={active} /></div>
        <div className="chips">
          {c.dept ? <DeptChip dept={c.dept} /> : null}
          {c.cost > 0 ? <span className="chip">{c.cost} {c.cost === 1 ? 'монета' : 'монети'}</span> : null}
        </div>
        <p className="ability" data-testid="inspect-text">{c.text}</p>
        {c.allyText && c.dept ? (
          <p className={`ally-line ${active ? 'on' : ''}`}>
            {fmt(UI.allyOn, { dept: DEPT[c.dept].name, text: c.allyText })}
            {boardDepts ? <em>{active ? UI.allyActive : fmt(UI.allyInactive, { dept: DEPT[c.dept].name })}</em> : null}
          </p>
        ) : null}
        <p className="flavor">{c.flavor}</p>
      </div>
    </Sheet>
  );
}
