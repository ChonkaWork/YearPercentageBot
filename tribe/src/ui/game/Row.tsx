// The path: eight fixed places, 4 x 2, the oldest first; after a change the cards close ranks (docs/PLAN.md 4.3).
import { useLayoutEffect, useRef, type ReactElement } from 'react';
import { CakeCard, PersonCard, type CardState } from '../../art/theme';
import { nameLines } from '../../art/theme/wrap';
import { PEOPLE_UK } from '../../content/theme/names';
import { isCake, roleOf, RULES } from '../../content/cards';
import { fmt, UK } from '../../content/theme/uk';
import { ZONE } from '../../game/layout';
import { reducedMotion } from '../../platform';
import type { CardId, TurnPreview } from '../../shared/types';
import type { Selection } from '../../state/store';

export interface CardLook { state?: CardState; order?: number; tag?: string }

/** How each card of the path looks under a pick, or without one. */
export function cardLooks(row: CardId[], sel: Selection | null, preview: TurnPreview | null, fresh: CardId[], moreComing: boolean): Map<CardId, CardLook> {
  const out = new Map<CardId, CardLook>();
  row.forEach((id, i) => {
    let look: CardLook = {};
    if (sel?.kind === 'call' && preview) {
      const at = preview.come.indexOf(id);
      look = at >= 0 ? { state: 'coming', order: at + 1 } : { state: roleOf(id) === sel.role ? 'staying' : 'dim' };
    } else if (sel?.kind === 'lure') {
      const cake = preview?.cake ?? row.find(isCake);
      look = id === cake ? { state: 'coming' } : { state: 'dim' };
    } else if (fresh.includes(id)) look = { state: 'new', tag: UK.cardNew };
    else if (i === 0 && row.length >= RULES.rowMax && moreComing) look = { state: 'oldest', tag: UK.rowOldest };
    if (preview?.leave.includes(id)) look = { state: 'pushed', tag: UK.cardPushed };
    out.set(id, look);
  });
  return out;
}

export function Row({ row, looks, cardW, cardH, dim, landing, onTap }: {
  row: CardId[]; looks: Map<CardId, CardLook>; cardW: number; cardH: number; dim: boolean;
  landing: Map<CardId, number>;        // playback: cards that are still flying in, and for how long
  onTap: (id: CardId) => void;
}): ReactElement {
  const shown = row.slice(-RULES.rowMax);
  const root = useRef<HTMLDivElement>(null);
  const places = useRef(new Map<CardId, number>());
  useLayoutEffect(() => {
    const before = places.current;
    const now = new Map(shown.map((id, i) => [id, i] as const));
    places.current = now;
    if (reducedMotion()) return;
    for (const [id, i] of now) {
      const j = before.get(id);
      if (j === undefined || j === i) continue;
      const dx = ((j % 4) - (i % 4)) * (cardW + ZONE.gap);
      const dy = (Math.floor(j / 4) - Math.floor(i / 4)) * (cardH + ZONE.gap);
      root.current?.querySelector(`[data-testid="card-${id}"]`)?.animate?.([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
    }
  });
  return (
    <div ref={root} className={'g-row' + (dim ? ' theirs' : '')} data-testid="row" role="group" aria-label={fmt(UK.rowAria, { n: shown.length })}
      style={{ gridTemplateColumns: `repeat(4, ${cardW}px)`, gridAutoRows: cardH }}>
      {Array.from({ length: RULES.rowMax }, (_, i) => {
        const id = shown[i];
        if (id === undefined) return <div key={i} className="g-slot empty" data-testid={`row-slot-${i}`}>{UK.rowSlotEmpty}</div>;
        const look = looks.get(id) ?? {};
        const wait = landing.get(id);
        // a three-line nickname leaves no room for a tag under it: the tag then lies over the foot of the portrait
        const high = !!look.tag && look.state !== 'new' && !isCake(id) && nameLines(PEOPLE_UK[id].name).lines.length > 2;
        const drawn = high ? { ...look, tag: undefined } : look;
        return (
          <div key={i} className={'g-slot' + (look.state ? ` is-${look.state}` : '')} data-testid={`row-slot-${i}`}>
            <button key={id} type="button" className={'g-card' + (wait !== undefined ? ' landing' : '')} style={wait !== undefined ? { animationDelay: `${wait}ms` } : undefined}
              data-testid={`card-${id}`} onClick={() => onTap(id)} aria-pressed={look.state === 'coming'}>
              {isCake(id) ? <CakeCard width={cardW} height={cardH} {...drawn} /> : <PersonCard id={id} width={cardW} height={cardH} {...drawn} />}
              {high ? <span className={'g-card-tag ' + look.state} style={{ bottom: Math.round(cardW * 50 / 80) }}>{look.tag}</span> : null}
            </button>
          </div>
        );
      })}
    </div>
  );
}
