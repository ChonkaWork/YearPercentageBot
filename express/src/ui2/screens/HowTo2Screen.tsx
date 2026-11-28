// Placeholder of the night how-to (V2). V5 replaces it with swipeable cards and demos; the test ids are the contract.
import { useState } from 'react';
import { UK } from '../../content/uk';
import { howTo2Cards } from '../../content2/uk2';
import { useGame } from '../../state';

export function HowTo2Screen() {
  const nav = useGame((s) => s.nav);
  const s2 = useGame((s) => s.session2);
  const cards = howTo2Cards();
  const [i, setI] = useState(0);
  const last = i === cards.length - 1;
  const close = (): void => nav(s2 && s2.status === 'playing' ? 'game2' : 'title');
  return (
    <div className="screen howto2-screen" data-testid="howto2-screen">
      <div className="screen-inner">
        <div className="panel">
          <h2>{i + 1}. {cards[i].title.replace(/\.$/, '')}</h2>
          <p>{cards[i].body}</p>
        </div>
        <button className="btn primary" data-testid="howto2-next" onClick={() => (last ? close() : setI(i + 1))}>{last ? UK.start : UK.next}</button>
        <button className="btn quiet" data-testid="howto2-close" onClick={close}>{UK.close}</button>
      </div>
    </div>
  );
}
