// The album (docs/PLAN.md 3.8): one block per finished memory. A bottom sheet in the game, the body of the result screen.
import type { ReactElement } from 'react';
import { MemoryCard as MemoryArt, VisionCard } from '../../art/Cards.tsx';
import { fmt, UK } from '../../content/uk.ts';
import type { RoundView } from '../../shared/types.ts';
import { Sheet } from '../common/Sheet.tsx';

/** The blocks alone: `all` also lists the memories that were never found (the result screen). */
export function AlbumBody({ rounds, all = false }: { rounds: RoundView[]; all?: boolean }): ReactElement {
  const items = rounds.map((r, k) => ({ r, k })).filter(({ r }) => (all ? r.target !== null : r.found && r.target !== null));
  if (items.length === 0) return <p className="album-empty" data-testid="album-empty">{UK.albumEmpty}</p>;
  return (
    <div className="album-list">
      {items.map(({ r, k }) => (
        <section className={'album-block' + (r.found ? '' : ' lost')} key={k} data-testid={`album-${k + 1}`}>
          <h3>{fmt(UK.albumMemory, { n: k + 1 })}</h3>
          <div className="album-row">
            <figure className="album-photo">
              <MemoryArt id={r.cards[r.target as number]} />
              <figcaption className="album-badge">{r.found ? UK.albumTarget : UK.albumLost}</figcaption>
            </figure>
            <div className="album-dreams">{r.visions.map((id) => <span className="ad" key={id}><VisionCard id={id} /></span>)}</div>
          </div>
          {r.out.length > 0 ? (
            <div className="album-wrong">
              {r.out.map((c) => (
                <figure className="aw" key={c}><MemoryArt id={r.cards[c]} /><span className="cross" aria-hidden="true" /><figcaption>{UK.albumWrong}</figcaption></figure>
              ))}
            </div>
          ) : null}
          <p className="album-line">{fmt(UK.albumFound, { dreams: r.visions.length, wrong: r.out.length })}</p>
        </section>
      ))}
    </div>
  );
}

export function AlbumSheet({ rounds, all = false, onClose }: { rounds: RoundView[]; all?: boolean; onClose: () => void }): ReactElement {
  return (
    <Sheet testId="album-sheet" title={UK.albumTitle} onClose={onClose}>
      <AlbumBody rounds={rounds} all={all} />
    </Sheet>
  );
}
