// The two caretakers: portrait, name, pep, what is in the deck and the discard pile, helpers, and what the partner has promised
// (docs/PLAN.md 4.5). The partner says in a bubble what they have just done.
import type { ReactElement } from 'react';
import { CardArt, Icon, Keeper } from '../../art/index.ts';
import { RULES } from '../../content/cards.ts';
import { KEEPER_UK, UK, cardName, fmt } from '../../content/uk.ts';
import { rulesFor } from '../../engine/rules.ts';
import type { LogEntry, Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { openPerson } from './actions.ts';
import type { Table } from './data.ts';
import { sizeFor } from './places.ts';
import { Words } from './Words.tsx';

export function Bulbs({ n, size }: { n: number; size: number }): ReactElement {
  return <span className="t-bulbs" role="img" aria-label={fmt(UK.pepAria, { n })}>{Array.from({ length: RULES.pepMax }, (_, i) => <span key={i} className={i < n ? 'on' : 'off'}><Icon name={i < n ? 'bulb' : 'bulbOff'} size={size} /></span>)}</span>;
}

/** Whoever dozes off in this step, until the next one begins. */
export function dozing(t: Table, seat: Seat): boolean {
  const step = t.beat?.step; const now = t.beat?.entry;
  if (!step || !now) return false;
  const d = [step.head, ...step.then].find((e): e is LogEntry & { k: 'doze' } => e.k === 'doze' && e.who === seat);
  return !!d && now.seq >= d.seq;
}

function Half({ seat, t }: { seat: Seat; t: Table }): ReactElement {
  const p = t.v.players[seat]; const r = rulesFor(t.v); const mine = seat === t.me;
  const name = mine && t.mode !== 'hotseat' ? UK.you : t.names[seat] || KEEPER_UK[p.who].short;
  const step = t.beat?.step;
  const wink = step && ((step.head.k === 'knack' && step.head.who === p.who) || step.then.some((e) => e.k === 'knack' && e.who === p.who));
  const hop = step?.head.k === 'aide' ? step.head.card.u : null;
  const gifts = ([['str', p.gift.str], ['coin', p.gift.coin], ['card', p.gift.draw]] as const).filter(([, n]) => n > 0);
  const room = (t.L.W - 20) / 2 - 36 - 15;
  return (
    <button type="button" className={['half', t.v.turn === seat && !t.museum ? 'on' : '', r.pep ? 'full' : ''].filter(Boolean).join(' ')} data-testid={mine ? 'me' : 'mate'} data-at={`person-${seat}`} onClick={() => openPerson(seat)}>
      <span className={'face' + (wink ? ' wink' : '')} data-at={`face-${seat}`}>
        <Keeper id={p.who} mood={dozing(t, seat) ? 'doze' : wink ? 'glad' : 'calm'} size={36} />
        {gifts.length > 0 ? <span className="gifts" data-testid={`gift-${seat}`}>{gifts.map(([k, n]) => <span key={k} className="gift">+{n}<Icon name={k} size={10} /></span>)}</span> : null}
      </span>
      <span className="t-who">
        <b className="who-name" style={{ fontSize: sizeFor(name, room, 1, 13.5, 9.5, 'head') }}>{name}</b>
        <span className="who-piles">
          <span data-at={`deck-${seat}`} key={`d${p.deck.length}`}>{fmt(UK.deckShort, { n: p.deck.length })}</span>
          <span data-at={`disc-${seat}`} key={`s${p.discard.length}`}>{fmt(UK.discardShort, { n: p.discard.length })}</span>
        </span>
        {r.pep || p.aides.length > 0 ? (
          <span className="who-row">
            {r.pep ? <Bulbs n={p.pep} size={9.5} /> : null}
            {p.aides.map((c) => <span key={c.u} className={'aide' + (hop === c.u ? ' hop' : '')} data-at={`aide-${c.u}`} title={cardName(c.c)}><CardArt id={c.c} w={17} /></span>)}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/** What the partner has just done, over the storeroom, with its tail at their portrait. */
function Bubble(): ReactElement | null {
  const said = useApp((s) => s.mateSays);
  return said ? <p className="bubble" key={said.n} data-testid="mate-says" role="status"><Words text={said.text} /></p> : null;
}

export function People({ t }: { t: Table }): ReactElement {
  return (
    <div className="people">
      {t.museum ? null : <Bubble />}
      <Half seat={t.mate} t={t} />
      <Half seat={t.me} t={t} />
    </div>
  );
}
