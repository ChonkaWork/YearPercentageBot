// Pieces the reveal and the result share: the eggs of a master by colour, the visitors who came, the winner's line.
import type { ReactElement } from 'react';
import { PatronFace } from '../../art/PatronFace';
import { Pysanka } from '../../art/Pysanka';
import { Star } from '../../art/Icons';
import { cardOf } from '../../content/cards';
import { fmt, PATRON_UK, UK } from '../../content/uk';
import { COLORS, type CardId, type GameView, type PatronId } from '../../shared/types';

/** Painted pysanky in five columns by colour (yellow to black), in the order given, each egg a little over the previous one. */
export function EggGrid({ cards, size, testId }: { cards: readonly CardId[]; size: number; testId?: string }): ReactElement {
  return (
    <div className="egg-grid" data-testid={testId} style={{ ['--egg' as string]: `${size}px` }}>
      {COLORS.map((c) => (
        <div key={c} className={'egg-col col-' + c}>
          {cards.filter((id) => cardOf(id).color === c).map((id) => <span key={id} className="egg-cell" data-card={id}><Pysanka card={cardOf(id)} size={size} /></span>)}
        </div>
      ))}
    </div>
  );
}

/** The visitors who came to a master: a medallion with the renown on a star. */
export function Visitors({ ids, size = 38, className }: { ids: readonly PatronId[]; size?: number; className?: string }): ReactElement {
  return (
    <div className={'visitors ' + (className ?? '')}>
      {ids.map((id) => (
        <span key={id} className="visitor" title={PATRON_UK[id]?.name}>
          <PatronFace id={id} size={size} />
        </span>
      ))}
    </div>
  );
}

export { Star };

/** «Перемагає Оля!» / «Перемога твоя!» / the tie line. In hot seat there is no «you». */
export function winnerLine(v: GameView, names: readonly (string | null)[], hotseat: boolean): string {
  const r = v.result!;
  const name = r.winner === null ? '' : names[r.winner] ?? '';
  if (r.decidedBy === 'second') return fmt(UK.revealTie, { name });
  return !hotseat && r.winner === v.you ? UK.revealWinnerYou : fmt(UK.revealWinner, { name });
}

/** Under the winner's line on the loser's phone (not in hot seat, where nobody is «you»). */
export function loserLine(v: GameView, hotseat: boolean): string | null {
  const r = v.result!;
  return !hotseat && r.winner !== null && r.winner !== v.you ? UK.revealLoserYou : null;
}
