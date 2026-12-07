// The how-to sheet (docs/PLAN.md 3.10): UK.how as eight short cards, each with a picture made of the real pieces.
// Next to block 3 a live example: one memory and one dream from fixed ids.
import type { ReactElement, ReactNode } from 'react';
import { MannerTile, MemoryCard, MotifTile, PaletteTile, VisionCard } from '../../art/Cards';
import { UK } from '../../content/uk';
import { markHowToSeen } from '../../state/profile';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { NotchBar } from './parts';

export const HOWTO_MEMORY = 'm-clock-key-ink-honey-ring-1';
export const HOWTO_DREAM = 'v-moon-sea-ring-1';
/** Six photographs for the picture of block 2; the first is the example memory. */
export const HOWTO_SPREAD = [HOWTO_MEMORY, 'm-cat-fish-lilac-ash-swarm-2', 'm-boat-moon-sea-ember-row-3', 'm-door-candle-rose-moss-solo-4', 'm-tree-bird-moss-honey-tower-5', 'm-cup-star-ash-ink-giant-6'] as const;
export const HOWTO_IDS: readonly string[] = [HOWTO_MEMORY, HOWTO_DREAM, ...HOWTO_SPREAD];

const Arrow = (): ReactElement => <span className="how-arrow" aria-hidden="true">→</span>;
const Plus = (): ReactElement => <span className="how-arrow" aria-hidden="true">+</span>;
const tile = (n: ReactNode): ReactElement => <span className="how-tile">{n}</span>;
const card = (id: string, kind: 'm' | 'v', n = 1, back = false): ReactElement => (
  <span className="how-card-pic">{kind === 'm' ? <MemoryCard id={id} label={`${n}`} back={back} /> : <VisionCard id={id} label={`${n}`} />}</span>
);

/** One picture per block of `UK.how`, in the same order. */
const PICTURES: (() => ReactNode)[] = [
  // what the game is about: a ghost's dream and the photograph it is about
  () => <>{card(HOWTO_DREAM, 'v')}<Arrow />{card(HOWTO_MEMORY, 'm')}</>,
  // six memories, one of them real
  () => <span className="how-six">{HOWTO_SPREAD.map((id, i) => <span key={id} className={i === 0 ? 'how-mini real' : 'how-mini'}><MemoryCard id={id} label={`${i + 1}`} /></span>)}</span>,
  // a dream out of three pieces, and the nearest memory (the live example)
  () => <>{tile(<MotifTile id="moon" />)}<Plus />{tile(<PaletteTile id="sea" />)}<Plus />{tile(<MannerTile id="ring" />)}<Arrow />{card(HOWTO_DREAM, 'v')}<span className="how-break" />{card(HOWTO_DREAM, 'v')}<span className="how-near" aria-hidden="true">≈</span>{card(HOWTO_MEMORY, 'm')}</>,
  // a guess: a wrong memory turns over, a right one is kept
  () => <>{card(HOWTO_DREAM, 'v')}<Arrow />{card(HOWTO_SPREAD[1], 'm', 2, true)}{card(HOWTO_MEMORY, 'm')}</>,
  // the candle: ten notches, three of them gone
  () => <NotchBar lit={7} max={10} className="how-notches" />,
  // a draft: the whole hand is blown away and new pieces come
  () => <>{tile(<MotifTile id="key" />)}{tile(<PaletteTile id="ember" />)}{tile(<MannerTile id="swarm" />)}<Arrow />{tile(<MotifTile id="fish" />)}{tile(<PaletteTile id="moss" />)}{tile(<MannerTile id="tower" />)}</>,
  // no words: an eye and a candle, nothing to read
  () => <>{tile(<MotifTile id="eye" />)}{tile(<MotifTile id="candle" />)}</>,
  // the next night: the roles swap
  () => <>{tile(<MotifTile id="moth" />)}<span className="how-swap" aria-hidden="true">⇄</span>{tile(<MotifTile id="eye" />)}</>,
];

export function HowToSheet(): ReactElement {
  const inGame = useApp((s) => s.snap.status === 'game' || s.snap.status === 'lobby');
  const openShellSheet = useApp((s) => s.openShellSheet);
  const close = (): void => { markHowToSeen(); openShellSheet(null); };
  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} onClose={close}>
      <ol className="how">
        {UK.how.map((c, i) => (
          <li key={c.h} className="how-block">
            <div className="how-pic" aria-hidden="true">{PICTURES[i]?.()}</div>
            <h3><span className="how-n">{i + 1}</span>{c.h}</h3>
            <p>{c.p}</p>
          </li>
        ))}
      </ol>
      <p className="how-tip">{UK.howTip}</p>
      <p className="how-tip" data-testid="how-art">{UK.howArtNote}</p>
      <button type="button" className="btn btn-ghost" data-testid="btn-credits" onClick={() => openShellSheet('credits')}>{UK.btnCredits}</button>
      {inGame ? <button type="button" className="btn btn-ghost how-leave" data-testid="btn-howto-leave" onClick={() => { markHowToSeen(); openShellSheet('leave'); }}>{UK.btnLeave}</button> : null}
    </Sheet>
  );
}
