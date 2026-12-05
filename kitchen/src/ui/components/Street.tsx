// The street: a wooden board with the dice, the sum, and the last three log lines.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { anim, useStage } from '../../game/player';
import { sumOf } from '../../game/helpers';
import { useApp } from '../../state/store';
import { Die } from './Dice';

export function Street({ waiting }: { waiting: boolean }): ReactElement {
  const dice = useStage((s) => s.dice);
  const tumbling = useStage((s) => s.tumbling);
  const land = useStage((s) => s.land);
  const lines = useStage((s) => s.lines);
  const openSheet = useApp((s) => s.openSheet);
  const sum = sumOf(dice);
  const dbl = dice.length === 2 && dice[0] === dice[1];
  const last = lines.slice(-3);
  return (
    <section className="street">
      <div className="board" data-testid="board" data-dice={tumbling ? '' : dice.join(',')} data-rolling={tumbling ? 1 : 0} onClick={() => anim.skip()}>
        <span className="board-hole" aria-hidden="true" />
        <div className="dice" key={tumbling ? 'rolling' : land}>
          {dice.map((f, i) => <Die key={i} face={f} className={tumbling ? 'tumble' : 'landed'} style={tumbling ? { animationDelay: `${i * 60}ms` } : undefined} />)}
        </div>
        <div className="board-text" aria-live="polite">
          {dice.length > 0 && !tumbling ? (
            <>
              <span className="sum" data-testid="sum" aria-label={fmt(UK.diceAria, { sum })}>{fmt(UK.diceSum, { sum })}</span>
              {dbl ? <span className="double">{UK.diceDouble}</span> : null}
            </>
          ) : dice.length === 0 && waiting ? <span className="wait">{UK.waitTheirTurn}</span> : null}
        </div>
      </div>
      <button type="button" className="street-log" data-testid="log-open" onClick={() => openSheet({ k: 'log' })} aria-label={UK.logTitle}>
        {last.map((l, i) => <span key={l.id} className={'log-line age' + (last.length - 1 - i)} data-testid="log-line">{l.text}</span>)}
      </button>
    </section>
  );
}
