// The sheets over the table (docs/PLAN.md 4.7), all but the help. They show the newest view; the playback waits behind them.
import type { ReactElement } from 'react';
import { CardArt, Exhibit, HallArt, Icon, Keeper } from '../../art/index.ts';
import { CARD_UK, EXHIBIT_UK, HALL_UK, KEEPER_UK, UK, cardLine, cardName, cardText, exhibitLine, fmt, forecastText, giftText, stepText, type Names } from '../../content/uk.ts';
import { cardOf } from '../../content/cards.ts';
import { isDanger, stepsOf } from '../../engine/replay.ts';
import { exhibitAt, rulesFor } from '../../engine/rules.ts';
import { hallChanges, halvesOf, hintOf, storeNote } from '../../game/choose.ts';
import { HALLS, type Card, type CardId, type Hall, type Seat, type Spot } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Sheet } from '../common/Sheet.tsx';
import { closeSheet, tap } from './actions.ts';
import { CardFace } from './Card.tsx';
import type { Table } from './data.ts';
import { Bar, Meter } from './Halls.tsx';
import { Bulbs } from './People.tsx';
import { Words } from './Words.tsx';

function ExhibitSheet({ t, at }: { t: Table; at: Spot }): ReactElement | null {
  const e = exhibitAt(t.v, at);
  if (!e) return null;
  const hall: Hall = at === 'roam' ? t.v.roam!.hall : at; const x = UK.exhibitSheet;
  return (
    <Sheet testId="exhibit-sheet" title={EXHIBIT_UK[e.id].name} onClose={closeSheet}>
      <div className="big-ex"><HallArt hall={hall} w={336} h={196} /><span><Exhibit id={e.id} state={e.fresh ? 'fresh' : 'awake'} size={186} /></span></div>
      <p className="joke">«{EXHIBIT_UK[e.id].say}»</p>
      <dl className="facts">
        <dt>{x.does}</dt><dd className="risk">{exhibitLine(e.id)}</dd>
        <dt>{x.needs}</dt><dd>{e.need}</dd>
        <dt>{x.has}</dt><dd>{e.put}</dd>
      </dl>
      <Bar e={e} />
      <p>{x.then}</p>
      {e.fresh ? <p className="note">{x.fresh}</p> : null}
    </Sheet>
  );
}

function CardSheet({ t, c }: { t: Table; c: CardId }): ReactElement {
  const note = storeNote(t.real, c); const { cost } = cardOf(c);
  return (
    <Sheet testId="card-sheet" title={cardName(c)} onClose={closeSheet}>
      <div className="big-card">
        <b>{cardName(c)}</b>
        <CardArt id={c} w={150} />
        <span><Words text={cardLine(c)} /></span>
        {cost > 0 ? <span className="t-price">{cost}</span> : null}
      </div>
      {note ? <p className="why" data-testid="card-note">{note}</p> : null}
      <p>{cardText(c)}</p>
      <p className="joke">{CARD_UK[c].say}</p>
    </Sheet>
  );
}

function HallSheet({ t, hall }: { t: Table; hall: Hall }): ReactElement {
  const h = t.v.halls[hall]; const x = UK.hallSheet; const { limit } = t.v;
  return (
    <Sheet testId="hall-sheet" title={HALL_UK[hall].name} onClose={closeSheet}>
      <p><b>{x.mess}: {h.mess}/{limit}.</b> {fmt(x.limit, { limit })}</p>
      <Meter hall={hall} mess={h.mess} limit={limit} reach={t.reach[hall]} risky={t.risky[hall]} />
      {t.busy ? null : <p className={t.risky[hall] ? 'why' : ''}>{forecastText(t.forecast, hall)}</p>}
      <h3>{x.back}</h3>
      {h.back.length === 0 ? <p className="note">{x.nobody}</p> : <div className="t-medals big">{h.back.map((id) => <span key={id}><Exhibit id={id} state="back" size={40} /><small>{EXHIBIT_UK[id].short}</small></span>)}</div>}
      {h.asleep > 0 ? <p className="asleep">{Array.from({ length: h.asleep }, (_, i) => <Icon key={i} name="asleep" size={22} />)}{fmt(UK.hallNext, { n: h.asleep })}</p> : null}
    </Sheet>
  );
}

/** «Дрібні з буфету × 4» */
function Pile({ title, cards }: { title: string; cards: readonly CardId[] }): ReactElement {
  const count = new Map<CardId, number>();
  for (const c of cards) count.set(c, (count.get(c) ?? 0) + 1);
  return (
    <section className="t-pile">
      <h3>{title}: {cards.length}</h3>
      {cards.length === 0 ? <p className="note">{UK.personSheet.empty}</p> : <ul>{[...count].map(([c, n]) => <li key={c}><CardArt id={c} w={26} />{cardName(c)}{n > 1 ? ` × ${n}` : ''}</li>)}</ul>}
    </section>
  );
}
const Row = ({ cards }: { cards: readonly Card[] }): ReactElement => <div className="card-row">{cards.map((c) => <span key={c.u} className="card still"><CardFace c={c.c} w={62} h={104} kind="hand" /></span>)}</div>;

function PersonSheet({ t, seat }: { t: Table; seat: Seat }): ReactElement {
  const p = t.v.players[seat]; const x = UK.personSheet; const r = rulesFor(t.v); const k = KEEPER_UK[p.who]; const gift = giftText(p.gift);
  return (
    <Sheet testId="person-sheet" title={t.names[seat] || k.name} onClose={closeSheet}>
      <div className="person-top">
        <Keeper id={p.who} mood="calm" size={64} />
        <div><b>{k.name}</b><p className="note">{k.about}</p>{r.pep ? <Bulbs n={p.pep} size={18} /> : null}</div>
      </div>
      {r.knack ? <p data-testid="person-knack"><b>{fmt(UK.setupKnack, { knack: k.knackName })}.</b> {k.knack}</p> : null}
      {gift ? <p className="gift-line">{fmt(UK.giftNext, { what: gift })}</p> : null}
      <h3>{x.hand}: {p.hand.length}</h3>
      {p.hand.length === 0 ? <p className="note">{x.empty}</p> : <Row cards={p.hand} />}
      {r.aides ? <><h3>{x.aides}: {p.aides.length}</h3>{p.aides.length === 0 ? <p className="note">{x.empty}</p> : <Row cards={p.aides} />}</> : null}
      {p.played.length > 0 ? <Pile title={x.played} cards={p.played.map((c) => c.c)} /> : null}
      <div className="piles"><Pile title={x.deck} cards={p.deck} /><Pile title={x.discard} cards={p.discard.map((c) => c.c)} /></div>
      <p className="note">{x.order}</p>
    </Sheet>
  );
}

function LogSheet({ t }: { t: Table }): ReactElement {
  // what the table has not shown yet is not told either
  const seq = t.beat ? t.beat.entry?.seq ?? t.beat.step.head.seq : t.v.seq;
  const steps = stepsOf(t.v.log.filter((e) => e.seq <= seq)).filter((s) => s.head.k !== 'night' && s.head.k !== 'turn');
  const turns: { n: number; seat: Seat; steps: typeof steps }[] = [];
  for (const s of steps) {
    const last = turns[turns.length - 1];
    if (last && last.n === s.head.turn) last.steps.push(s); else turns.push({ n: s.head.turn, seat: s.head.seat, steps: [s] });
  }
  return (
    <Sheet testId="log-sheet" title={UK.logTitle} onClose={closeSheet}>
      {turns.length === 0 ? <p className="note">{UK.logEmpty}</p> : null}
      {turns.reverse().map((x) => (
        <section key={x.n} className="log-turn">
          <h3>{fmt(UK.logTurn, { n: x.n, name: t.names[x.seat] })}</h3>
          {x.steps.map((s) => <p key={s.head.seq} className={isDanger(s) || s.head.k === 'lost' ? 'risk' : ''}>{stepText(s, t.names)}</p>)}
        </section>
      ))}
    </Sheet>
  );
}

/** One phone: the partner chooses a card of theirs and tosses it over the table. Everything is decided here. */
function MateHandSheet({ t }: { t: Table }): ReactElement {
  const { hand } = t.v.players[t.mate]; const c = t.choosing?.k === 'card' && t.choosing.by === t.mate ? t.choosing : null;
  const changes = hallChanges(t.real, c); const names: Names = t.names;
  const done = (f: () => void) => (): void => { f(); closeSheet(); };
  return (
    <Sheet testId="mate-hand-sheet" title={UK.hotseatToss} onClose={closeSheet}>
      <p className="note">{names[t.mate]}</p>
      {hand.length === 0 ? <p className="note">{UK.personSheet.empty}</p> : null}
      <div className="card-row">
        {hand.map((x) => (
          <button key={x.u} type="button" className={'card pickable' + (c?.card.u === x.u ? ' chosen' : '')} data-testid={`mate-card-${x.u}`} aria-pressed={c?.card.u === x.u} aria-label={`${cardName(x.c)}. ${cardLine(x.c)}.`} onClick={() => tap.mateCard(x.u)}>
            <CardFace c={x.c} w={62} h={104} kind="hand" />
          </button>
        ))}
      </div>
      <p className="mate-hint" data-testid="mate-hint">{c ? hintOf(t.real, c, names) : UK.now.toss.split('. ')[1]}</p>
      <div className="row mate-row">
        {c?.needs === 'half' ? halvesOf(c.card.c).map((x, i) => <Button key={x} kind="primary" testId={`mate-half-${i}`} onClick={done(() => tap.half(i as 0 | 1))}>{x.charAt(0).toUpperCase() + x.slice(1)}</Button>) : null}
        {c?.needs === 'hall' ? HALLS.map((h) => <Button key={h} kind="primary" testId={`mate-hall-${h}`} onClick={done(() => tap.hall(h))}>{`${HALL_UK[h].name} ${changes![h] === 0 ? '0' : `−${-changes![h]}`}`}</Button>) : null}
        {!c || c.needs === null ? <Button kind="primary" testId="mate-toss" disabled={!c} onClick={done(tap.toss)}>{UK.btnToss}</Button> : null}
      </div>
    </Sheet>
  );
}

export function TableSheets({ t }: { t: Table }): ReactElement | null {
  const sheet = useApp((s) => s.sheet);
  switch (sheet?.k) {
    case 'exhibit': return <ExhibitSheet t={t} at={sheet.at} />;
    case 'card': return <CardSheet t={t} c={sheet.c} />;
    case 'hall': return <HallSheet t={t} hall={sheet.hall} />;
    case 'person': return <PersonSheet t={t} seat={sheet.seat} />;
    case 'log': return <LogSheet t={t} />;
    case 'mateHand': return <MateHandSheet t={t} />;
    default: return null;
  }
}
