// The how-to sheet (docs/PLAN.md 3.5): UK.how as eight short cards, each with a picture made of the real game pieces.
import type { ReactElement, ReactNode } from 'react';
import { BasketIcon, Star } from '../../art/Icons';
import { Jar, Pip } from '../../art/Jar';
import { PatronFace } from '../../art/PatronFace';
import { Pysanka } from '../../art/Pysanka';
import { cardOf } from '../../content/cards';
import { UK } from '../../content/uk';
import { markHowToSeen } from '../../state/profile';
import { useApp } from '../../state/store';
import { COLORS, TOKENS } from '../../shared/types';
import { Sheet } from '../common/Sheet';

const egg = (id: string, size: number, down = false): ReactElement => <Pysanka key={id + size + (down ? 'd' : '')} card={cardOf(id)} size={size} faceDown={down} />;
const Arrow = (): ReactElement => <span className="how-arrow" aria-hidden="true">→</span>;
const Plus = (): ReactElement => <span className="how-arrow" aria-hidden="true">+</span>;

/** One picture per card of `UK.how`, in the same order. */
const PICTURES: (() => ReactNode)[] = [
  // what the game is about: three pysanky and the renown star
  () => <>{egg('t-blue', 56)}{egg('g-red', 72)}{egg('n-yellow', 56)}<Star n={20} size={40} /></>,
  // one of four actions: take three, a pair, put aside (+ wax), paint
  () => (
    <span className="how-acts">
      <span className="how-act"><span className="how-row"><Jar kind="yellow" size={26} /><Jar kind="red" size={26} /><Jar kind="green" size={26} /></span></span>
      <span className="how-act"><span className="how-row"><Jar kind="blue" size={26} /><Jar kind="blue" size={26} /></span></span>
      <span className="how-act"><span className="how-row"><BasketIcon size={26} /><Jar kind="wax" size={22} /></span></span>
      <span className="how-act">{egg('s-green', 52)}</span>
    </span>
  ),
  // a painted pysanka is a permanent discount: «Драбинка · червона» costs 2 yellow and 1 blue; with a yellow one the bill shrinks
  () => <>{egg('d-red', 62)}<span className="how-col"><span className="how-row"><Pip token="yellow" n={2} /><Pip token="blue" n={1} /></span><span className="how-row"><Pip token="yellow" n={2} hollow /><Pip token="blue" n={1} /></span></span>{egg('k-yellow', 40)}</>,
  // the basket and wax: three places, a face-down one, the wax that comes with it
  () => <><BasketIcon size={34} />{egg('o-green', 48)}{egg('v-blue', 48, true)}<Plus /><Jar kind="wax" size={30} /></>,
  // ten in hand
  () => (
    <span className="how-row how-ten">
      {[...COLORS, ...COLORS, 'wax', 'wax'].slice(0, 10).map((t, i) => <Jar key={i} kind={t as (typeof TOKENS)[number]} size={22} />)}
    </span>
  ),
  // visitors: a face and what they wish to see
  () => <><PatronFace id="panas" size={56} /><span className="how-row"><Pip token="yellow" n={3} wish /><Pip token="red" n={3} wish /></span><Arrow /><Star n={3} size={36} /></>,
  // the end: 20
  () => <>{egg('b-yellow', 48)}{egg('u-green', 48)}<Arrow /><Star n={20} size={46} /></>,
  // signs: the five dyes and wax, each with its own sign
  () => <span className="how-row how-signs">{TOKENS.map((t) => <Jar key={t} kind={t} size={38} />)}</span>,
];

export function HowToSheet(): ReactElement {
  const inGame = useApp((s) => s.snap.status === 'game' || s.snap.status === 'lobby');
  const openShellSheet = useApp((s) => s.openShellSheet);
  const close = (): void => { markHowToSeen(); openShellSheet(null); };
  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} onClose={close}>
      <ol className="how">
        {UK.how.map((c, i) => (
          <li key={c.h} className="how-card">
            <div className="how-pic" aria-hidden="true">{PICTURES[i]?.()}</div>
            <h3><span className="how-n">{i + 1}</span>{c.h}</h3>
            <p>{c.p}</p>
          </li>
        ))}
      </ol>
      <p className="how-tip">{UK.howTip}</p>
      {inGame ? <button type="button" className="btn btn-ghost how-leave" data-testid="btn-howto-leave" onClick={() => { markHowToSeen(); openShellSheet('leave'); }}>{UK.btnLeave}</button> : null}
    </Sheet>
  );
}
