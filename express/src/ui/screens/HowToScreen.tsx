import { useEffect, useMemo, useRef, useState } from 'react';
import { howToCards, UK } from '../../content/uk';
import { gameAudio } from '../../game/audioHost';
import { useGame } from '../../state';
import { DEMOS } from './HowToDemos';

export function HowToScreen() {
  const nav = useGame((s) => s.nav);
  const session = useGame((s) => s.session);
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const cards = useMemo(() => howToCards(), []);
  const last = i === cards.length - 1;

  const close = (): void => { gameAudio.playSfx('back'); nav(session && session.status === 'playing' ? 'game' : 'title'); };
  const go = (n: number): void => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
    setI(n);
  };
  const next = (): void => { gameAudio.playSfx('click'); if (last) close(); else go(i + 1); };

  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    const onScroll = (): void => setI(Math.max(0, Math.min(cards.length - 1, Math.round(el.scrollLeft / el.clientWidth))));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [cards.length]);

  return (
    <div className="screen howto-screen" data-testid="howto-screen">
      <div className="howto-wrap">
        <div className="howto-track" ref={track} data-testid="howto-track">
          {cards.map((c, n) => {
            const Demo = DEMOS[n];
            return (
              <div className="howto-card" key={n} data-testid={`howto-card-${n}`}>
                <div className="panel">
                  <h2>{n + 1}. {c.title.replace(/\.$/, '')}</h2>
                  <Demo />
                  <p>{c.body}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="dots">{cards.map((_, n) => <i key={n} className={n === i ? 'on' : ''} />)}</div>
        <div className="howto-actions">
          <button className="btn quiet" data-testid="howto-close" onClick={close}>{UK.close}</button>
          <button className="btn primary" data-testid="howto-next" onClick={next}>{last ? UK.start : UK.next}</button>
        </div>
      </div>
    </div>
  );
}
