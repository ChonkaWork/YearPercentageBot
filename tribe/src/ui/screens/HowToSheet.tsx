// How to play (docs/PLAN.md 4.6): five short pages, each with a live example; dots, «Далі» / «Назад», swipe.
// Footer: the hints switch and, in a game, «Вийти з гри».
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Icon } from '../../art/theme';
import { fmt, UK } from '../../content/theme/uk';
import { markHowToSeen } from '../../state/profile';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { HowToScene } from './HowToScenes';
import { HintsSwitch } from './shellParts';

export function HowToSheet(): ReactElement {
  const open = useApp((s) => s.openShellSheet);
  const inGame = useApp((s) => s.snap.status === 'game');
  const [i, setI] = useState(0);
  const down = useRef<{ x: number; y: number } | null>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(markHowToSeen, []);
  const pages = UK.how;
  const page = pages[i]!;
  const last = i === pages.length - 1;
  const go = (n: number): void => { if (n >= 0 && n < pages.length) setI(n); };
  useEffect(() => { body.current?.scrollTo(0, 0); }, [i]);

  // a swipe turns the page; a tap stays a tap
  const onUp = (e: React.PointerEvent): void => {
    const d = down.current;
    down.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - d.y) * 1.5) go(i + (dx < 0 ? 1 : -1));
  };

  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} onClose={() => open(null)} noClose>
      <button type="button" className="howto-x" data-testid="howto-sheet-close" aria-label={UK.btnClose} onClick={() => open(null)}><Icon name="cross" size={20} /></button>
      <div className="howto-scroll" ref={body} onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={onUp} onPointerCancel={() => { down.current = null; }}>
        <article key={page.id} className="howto-page" data-testid={`howto-page-${page.id}`}>
          <h3>{page.h}</h3>
          <p>{page.p}</p>
          <HowToScene id={page.id} />
          <p className="howto-ex">{page.ex}</p>
          {last ? <p className="howto-tip">{UK.howTip}</p> : null}
        </article>
      </div>
      <div className="howto-nav">
        <button type="button" className="btn" data-testid="howto-back" style={{ visibility: i === 0 ? 'hidden' : 'visible' }} onClick={() => go(i - 1)}>{UK.btnPrev}</button>
        <div className="dots" role="img" aria-label={fmt(UK.howPage, { n: i + 1, of: pages.length })}>
          {pages.map((p, n) => <i key={p.id} className={n === i ? 'on' : ''} />)}
        </div>
        <button type="button" className="btn primary" data-testid="howto-next" onClick={() => (last ? open(null) : go(i + 1))}>{last ? UK.btnClose : UK.btnNext}</button>
      </div>
      <div className="howto-foot">
        <HintsSwitch testId="howto-hints" />
        {inGame ? <button type="button" className="btn" data-testid="btn-leave" onClick={() => open('leave')}>{UK.btnLeave}</button> : null}
      </div>
    </Sheet>
  );
}
