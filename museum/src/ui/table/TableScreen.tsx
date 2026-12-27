// The table (docs/PLAN.md 4.5, 5). In step 0: the view as text and every legal intent as a button. WS-A owns this file.
import type { ReactElement } from 'react';
import { CARD_UK, EXHIBIT_UK, HALL_UK, KEEPER_UK, UK, cardName, exhibitLine } from '../../content/uk.ts';
import { legalIntents } from '../../engine/rules.ts';
import { send } from '../../game/sessionHost.ts';
import { HALLS, SPOTS, other, type GameView, type Intent } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { HintLine } from './HintLine.tsx';
import { LogSheet } from './LogSheet.tsx';
import { TopBar } from './TopBar.tsx';

function text(v: GameView): string {
  const halls = HALLS.map((h) => {
    const { mess, awake, asleep, back } = v.halls[h];
    const who = awake ? `${EXHIBIT_UK[awake.id].name} ${awake.put}/${awake.need} (${exhibitLine(awake.id)})` : UK.hallQuiet;
    return `${HALL_UK[h].name} ${mess}/${v.limit}: ${who}; ${asleep}; ${back.map((id) => EXHIBIT_UK[id].short).join(', ')}`;
  });
  const people = v.players.map((p) => `${KEEPER_UK[p.who].short} (${p.pep}): ${p.hand.map((c) => CARD_UK[c.c].name).join(', ')}`);
  const roam = v.roam ? [`${EXHIBIT_UK[v.roam.id].short} ${HALL_UK[v.roam.hall].at} ${v.roam.put}/${v.roam.need}`] : [];
  const store = v.store.open.map((c) => (c ? cardName(c.c) : UK.storeEmpty)).join(', ');
  return [...halls, ...roam, `${UK.storeTitle}: ${store}`, ...people, `${v.pool.coins} ${UK.poolCoins}, ${v.pool.str} ${UK.poolStr}`].join('\n');
}

function label(v: GameView, i: Intent): string {
  const hand = v.players.flatMap((p) => p.hand);
  if (i.t === 'play' || i.t === 'toss') {
    const card = hand.find((c) => c.u === i.card);
    return [i.t, card ? cardName(card.c) : i.card, i.pick || '', i.hall ? HALL_UK[i.hall].name : ''].filter(Boolean).join(' ');
  }
  if (i.t === 'buy') { const c = v.store.open[i.slot]; return `buy ${c ? cardName(c.c) : i.slot}`; }
  if (i.t === 'calm' || i.t === 'take') return `${i.t} ${SPOTS.indexOf(i.at) === 3 ? i.at : HALL_UK[i.at as 'nature'].name}`;
  return i.t;
}

export function TableScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const sheet = useApp((s) => s.sheet);
  const v = snap.view;
  if (!v) return null;
  const mine = legalIntents(v, v.you).filter((i) => i.t !== 'stop');
  // one phone: the partner's tosses are offered too
  const theirs = snap.mode === 'hotseat' ? legalIntents(v, other(v.you)).filter((i) => i.t === 'toss') : [];
  return (
    <main className="screen" data-testid="table-screen">
      <TopBar />
      <pre className="stub-text">{text(v)}</pre>
      <HintLine />
      <div className="row wrap">
        {mine.map((i, n) => <Button key={n} testId={`legal-${n}`} onClick={() => send(i)}>{label(v, i)}</Button>)}
        {theirs.map((i, n) => <Button key={`t${n}`} testId={`mate-legal-${n}`} onClick={() => send(i, other(v.you))}>{label(v, i)}</Button>)}
      </div>
      {sheet?.k === 'log' ? <LogSheet /> : null}
    </main>
  );
}
