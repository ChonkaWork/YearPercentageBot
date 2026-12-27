// How to play (docs/PLAN.md 3.7): a pager of short cards, each with a live example; then the five kinds; then, on the free stove, its card.
// Footer: the hints switch and, in a game, «Вийти з гри». Keeps `howto-sheet`, closes through `openShellSheet(null)`, marks the how-to seen.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Icon } from '../../art/Icons';
import { Tile } from '../../art/Tile';
import { fmt, KIND_UK, UK } from '../../content/uk';
import { urlParams } from '../../game/sessionHost';
import { withHintsOn } from '../../game/tips';
import { COLORS } from '../../shared/types';
import { loadFree, markHowToSeen } from '../../state/profile';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { HowToScene } from './HowToScenes';
import { HintsSwitch } from './shellParts';

type Page = { id: string };

export function HowToSheet(): ReactElement {
  const close = useApp((s) => s.openShellSheet);
  const snap = useApp((s) => s.snap);
  const hints = useApp((s) => s.hints);
  const setHints = useApp((s) => s.setHints);
  const inGame = snap.status === 'game';
  // the free card: the stove of the current game, or the one chosen on the Title
  const free = snap.status === 'game' || snap.status === 'lobby' ? snap.free : urlParams().has('free') || loadFree();
  const pages: Page[] = [...UK.how.map((h) => ({ id: h.id })), { id: 'kinds' }, ...(free ? [{ id: 'free' }] : [])];
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd');
  useEffect(() => { markHowToSeen(); }, []);
  const go = (n: number): void => { if (n < 0 || n >= pages.length) return; setDir(n > i ? 'fwd' : 'back'); setI(n); };
  const page = pages[i];
  const last = i === pages.length - 1;

  // a swipe turns the page; a tap stays a tap
  const down = useRef<{ x: number; y: number } | null>(null);
  const onDown = (e: React.PointerEvent): void => { down.current = { x: e.clientX, y: e.clientY }; };
  const onUp = (e: React.PointerEvent): void => {
    const d = down.current;
    down.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - d.y) * 1.5) go(i + (dx < 0 ? 1 : -1));
  };

  const card = ((): ReactElement => {
    const h = UK.how.find((x) => x.id === page.id);
    if (h) {
      return (
        <>
          <h3 className="howto-h">{h.h}</h3>
          <p className="howto-p">{h.p}</p>
          <HowToScene id={h.id} />
          <p className="howto-ex">{h.ex}</p>
        </>
      );
    }
    if (page.id === 'free') return <><h3 className="howto-h">{UK.howFree.h}</h3><p className="howto-p">{UK.howFree.p}</p></>;
    return (
      <>
        <p className="howto-p">{UK.howKinds}</p>
        <ul className="kinds">
          {COLORS.map((k, n) => (
            <li key={k}><Tile kind={k} size={52} seed={n + 4} /><span>{KIND_UK[k].name}</span></li>
          ))}
        </ul>
        <p className="howto-tip">{UK.howTip}</p>
      </>
    );
  })();

  return (
    <Sheet testId="howto-sheet" title={UK.howTitle} onClose={() => close(null)} noClose>
      <button type="button" className="howto-x" data-testid="howto-sheet-close" aria-label={UK.btnClose} onClick={() => close(null)}><Icon name="cross" size={22} /></button>
      <div className="howto-pager" data-testid="howto-pager" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { down.current = null; }}>
        <div key={page.id} className={'howto-page ' + dir} data-testid={`howto-page-${page.id}`}>{card}</div>
      </div>
      <div className="howto-nav">
        <button type="button" className="btn" data-testid="howto-back" style={{ visibility: i === 0 ? 'hidden' : 'visible' }} onClick={() => go(i - 1)}>{UK.btnBack}</button>
        <div className="dots" role="img" aria-label={fmt(UK.howPage, { n: i + 1, of: pages.length })}>
          {pages.map((p, n) => <i key={p.id} className={n === i ? 'on' : ''} data-testid={`howto-dot-${n}`} />)}
        </div>
        {last
          ? <button type="button" className="btn primary" data-testid="howto-next" onClick={() => close(null)}>{UK.btnClose}</button>
          : <button type="button" className="btn primary" data-testid="howto-next" onClick={() => go(i + 1)}>{UK.btnNext}</button>}
      </div>
      <div className="howto-foot">
        <HintsSwitch testId="howto-hints" on={!hints.off} onToggle={() => setHints(withHintsOn(hints, hints.off))} />
        {inGame ? <button type="button" className="btn" data-testid="howto-leave" onClick={() => close('leave')}>{UK.btnLeave}</button> : null}
      </div>
    </Sheet>
  );
}
