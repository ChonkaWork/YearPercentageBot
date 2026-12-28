// Coins, strength and what can be done with a button now (docs/PLAN.md 4.5, 5). The gold button is always the one the hint line
// means; a button that cannot do anything now still answers why (`off` instead of `disabled`).
import type { ReactElement, ReactNode } from 'react';
import { Icon } from '../../art/index.ts';
import { UK, buyText } from '../../content/uk.ts';
import { rulesFor } from '../../engine/rules.ts';
import { halvesOf } from '../../game/choose.ts';
import { useApp } from '../../state/store.ts';
import { openSheet, tap } from './actions.ts';
import type { Table } from './data.ts';
import { sizeFor } from './places.ts';
import { seen, skip } from './playbackControl.ts';

function Btn({ id, children, kind = 'plain', glow, off, onClick, w, lines = 2 }: { id: string; children: string; kind?: 'gold' | 'plain' | 'warn'; glow?: boolean; off?: boolean; onClick: () => void; w: number; lines?: number }): ReactElement {
  return (
    <button type="button" className={['act', kind, glow ? 'glow' : '', off ? 'off' : ''].filter(Boolean).join(' ')} data-testid={id} data-at={id} aria-disabled={off || undefined} onClick={onClick}
      style={{ fontSize: sizeFor(children, w - 12, lines, 14, 11, 'bold') }}>{children}</button>
  );
}

function Counter({ icon, n, label, id }: { icon: 'coin' | 'str'; n: number; label: string; id: string }): ReactElement {
  return (
    <span className={'count' + (n < 0 ? ' minus' : '')} data-testid={id} data-at={`pool-${icon}`} data-n={n} role="img" aria-label={`${n < 0 ? '−' : ''}${Math.abs(n)} ${label}`}>
      <span className="count-n" key={n}><Icon name={icon} size={17} /><b>{n < 0 ? `−${-n}` : n}</b></span>
      <small>{label}</small>
    </span>
  );
}

export function ActionBar({ t }: { t: Table }): ReactElement {
  const warned = useApp((s) => s.warned);
  const lostWaits = useApp((s) => s.lostWaits);
  const { v, real, choosing: c } = t;
  const W = t.L.W - 16 - 2 * 48;
  const one = W; const two = (W - 4) / 2; const three = (W - 8) / 3;
  const cancel = (w: number): ReactElement => <Btn id="btn-cancel" onClick={tap.cancel} w={w}>{UK.btnCancel}</Btn>;
  let buttons: ReactNode;
  if (lostWaits) buttons = <Btn id="btn-see" kind="gold" glow onClick={seen} w={one}>{UK.btnSkip}</Btn>;
  else if (t.museum) buttons = <Btn id="btn-skip" onClick={() => skip()} w={one}>{UK.btnSkip}</Btn>;
  else if (c?.k === 'store') buttons = <>{cancel(two)}<Btn id="btn-buy" kind="gold" glow onClick={tap.buy} w={two}>{buyText(c.cost)}</Btn></>;
  else if (c?.k === 'card' && c.needs === 'half') {
    const [a, b] = halvesOf(c.card.c);
    buttons = <><Btn id="btn-half-0" kind="gold" onClick={() => tap.half(0)} w={two}>{a}</Btn><Btn id="btn-half-1" kind="gold" onClick={() => tap.half(1)} w={two}>{b.charAt(0).toUpperCase() + b.slice(1)}</Btn></>;
  } else if (c?.k === 'card' && c.toss) buttons = <>{cancel(two)}<Btn id="btn-toss" kind={c.needs ? 'plain' : 'gold'} glow={!c.needs} off={c.needs !== null} onClick={tap.toss} w={two}>{UK.btnToss}</Btn></>;
  else if (c?.k === 'card') buttons = cancel(one);
  else if (t.theirs && rulesFor(v).toss) buttons = <Btn id="btn-toss" off onClick={tap.toss} w={one}>{real.tossed ? UK.btnTossOff : UK.btnToss}</Btn>;
  else {
    const mate = t.mode === 'hotseat' && t.mine && rulesFor(v).toss;
    const w = mate ? three : two; const { glow } = t;
    buttons = (
      <>
        <Btn id="btn-play-all" kind={glow.playAll ? 'gold' : 'plain'} glow={glow.playAll} off={!t.mine || t.guide?.k !== 'plain'} onClick={tap.playAll} w={w}>{UK.btnPlayAll}</Btn>
        {mate ? <Btn id="btn-mate-hand" off={real.tossed} onClick={() => (real.tossed ? tap.toss() : openSheet({ k: 'mateHand' }))} w={w}>{real.tossed ? UK.btnTossOff : UK.hotseatToss}</Btn> : null}
        <Btn id="btn-end" kind={warned && t.mine ? 'warn' : glow.end ? 'gold' : 'plain'} glow={glow.end} off={!t.mine} onClick={tap.end} w={w}>{warned && t.mine ? UK.btnEndAnyway : UK.btnEnd}</Btn>
      </>
    );
  }
  return (
    <div className="action-bar" data-testid="action-bar">
      <Counter icon="coin" n={v.pool.coins} label={UK.poolCoins} id="pool-coins" />
      <Counter icon="str" n={v.pool.str} label={UK.poolStr} id="pool-str" />
      {buttons}
    </div>
  );
}
