import { useState } from 'react';
import type { ReactElement } from 'react';
import { CARDS, EMPLOYEES, FLOORS } from '../../content/cards';
import { FLOOR_NAME, fmt, HOW_TO, KEYWORD, UI } from '../../content/uk';
import { X } from '../../content/ws3';
import { RULES } from '../../shared/constants';
import type { Keyword } from '../../shared/types';
import { KwGlyph } from '../art/glyphs';
import { DeckCardTile } from './DeckCardTile';
import { InspectCard, InspectUnit } from './Inspect';
import { Sheet } from './Sheet';
import { UnitTile } from './UnitTile';

const VARS = { health: RULES.health, staffCost: RULES.staffCost, refreshCost: RULES.refreshCost, sellValue: RULES.sellValue, shredCost: RULES.shredCost, pressureFrom: RULES.pressureFrom, maxRounds: RULES.maxRounds };
const KWS: Keyword[] = ['taunt', 'shield', 'toxic', 'overtime', 'reborn', 'cleave'];

function Gallery({ onBack }: { onBack(): void }): ReactElement {
  const [pick, setPick] = useState<{ kind: 'u' | 'c'; id: string } | null>(null);
  const hire = EMPLOYEES.filter((e) => !e.token);
  const tokens = EMPLOYEES.filter((e) => e.token);
  return (
    <>
      <button type="button" className="btn small" data-testid="btn-gallery-back" onClick={onBack}>← {UI.howTo}</button>
      {FLOORS.map((f) => (
        <section key={f} className="gal-sec">
          <h3>{FLOOR_NAME[f]}</h3>
          <div className="gal-grid">
            {hire.filter((e) => e.floor === f).map((e) => (
              <UnitTile key={e.id} unit={{ id: e.id, gold: false, atk: e.atk, hp: e.hp, kw: e.kw }} size="market" testId={`gal-${e.id}`} onClick={() => setPick({ kind: 'u', id: e.id })} />
            ))}
          </div>
        </section>
      ))}
      <section className="gal-sec">
        <h3>{X.galleryTokens}</h3>
        <div className="gal-grid">
          {tokens.map((e) => <UnitTile key={e.id} unit={{ id: e.id, gold: false, atk: e.atk, hp: e.hp, kw: e.kw }} size="market" testId={`gal-${e.id}`} onClick={() => setPick({ kind: 'u', id: e.id })} />)}
        </div>
      </section>
      <section className="gal-sec">
        <h3>{UI.marketCards}</h3>
        <div className="gal-cards">
          {CARDS.map((c) => <DeckCardTile key={c.id} id={c.id} size="hand" testId={`gal-${c.id}`} onClick={() => setPick({ kind: 'c', id: c.id })} />)}
        </div>
      </section>
      {pick?.kind === 'u' ? <InspectUnit unit={(() => { const e = EMPLOYEES.find((x) => x.id === pick.id)!; return { id: e.id, gold: false, atk: e.atk, hp: e.hp, kw: e.kw }; })()} onClose={() => setPick(null)} testId="gal-inspect" /> : null}
      {pick?.kind === 'c' ? <InspectCard id={pick.id} onClose={() => setPick(null)} testId="gal-inspect" /> : null}
    </>
  );
}

export function HowTo({ onClose }: { onClose(): void }): ReactElement {
  const [gallery, setGallery] = useState(false);
  return (
    <Sheet title={gallery ? X.gallery : UI.howTo} onClose={onClose} testId="howto-sheet">
      {gallery ? <Gallery onBack={() => setGallery(false)} /> : (
        <div className="howto">
          {HOW_TO.map((s) => (
            <section key={s.title}>
              <h3>{s.title}</h3>
              {s.text.map((t, i) => <p key={i}>{fmt(t, VARS)}</p>)}
            </section>
          ))}
          <section>
            <h3>{X.keywords}</h3>
            <ul className="kwlist">
              {KWS.map((k) => <li key={k}><span className="kwicon"><KwGlyph kw={k} size={18} /></span><span><b>{KEYWORD[k].name}</b>. {KEYWORD[k].text}</span></li>)}
            </ul>
          </section>
          <button type="button" className="btn wide" data-testid="btn-gallery" onClick={() => setGallery(true)}>{X.gallery}</button>
        </div>
      )}
    </Sheet>
  );
}
