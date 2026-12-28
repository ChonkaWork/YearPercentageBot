// The night, the level and the caretakers (docs/PLAN.md 4.3). WS-B owns this file.
import type { ReactElement } from 'react';
import { Keeper as KeeperArt } from '../../art/index.ts';
import { isOpen } from '../../content/nights.ts';
import { KEEPER_UK, LEVEL_UK, NIGHT_UK, UK, cardLine, cardName, fmt } from '../../content/uk.ts';
import { CARDS } from '../../content/cards.ts';
import { leaveGame, send } from '../../game/sessionHost.ts';
import { noteMySetupChange } from '../../game/toasts.ts';
import { KEEPERS, LEVELS, other, type Keeper, type NightNo, type Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Lamps } from './Lamps.tsx';
import { Shell } from './Shell.tsx';

const ownCard = (k: Keeper) => CARDS.find((c) => c.own === k)!.id;

export function SetupScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const v = snap.view;
  if (!v) return null;
  const { night, level, who, ready } = v.setup;
  const me = v.you;
  const mate = other(me);
  const mateName = snap.names[mate] ?? '';
  // while the hub cannot be reached nothing can be chosen (docs/PLAN.md 4.9); leaving stays possible
  const down = snap.link === 'reconnecting';
  const pick = (n: NightNo): void => {
    if (!isOpen(v.campaign, n)) return useApp.getState().pushToast(fmt(UK.setupNightLocked, { n: n - 1 }));
    noteMySetupChange({ night: n });
    send({ t: 'night', night: n });
  };
  const keeper = (k: Keeper, seat: Seat): void => {
    if (snap.mode === 'bot' && seat === 0 && who[1] === k) {
      // the partner gives way: it takes the first one that is free
      send({ t: 'keeper', who: KEEPERS.find((x) => x !== k && x !== who[0]) as Keeper }, 1);
    } else if (who[other(seat)] === k) return useApp.getState().pushToast(UK.errors.taken);
    send({ t: 'keeper', who: k }, snap.mode === 'online' ? undefined : seat);
  };
  /** The four cards of one seat. */
  const cards = (seat: Seat, prefix: 'keeper' | 'mate'): ReactElement => (
    <fieldset className="keepers" disabled={down}>
      {KEEPERS.map((k) => {
        const mine = who[seat] === k;
        const theirs = who[other(seat)] === k && !(snap.mode === 'bot' && seat === 0);
        const tag = mine ? (snap.mode === 'hotseat' ? snap.names[seat] : UK.you) : theirs ? snap.names[other(seat)] : null;
        return (
          <button type="button" key={k} data-testid={`${prefix}-${k}`} className={`keeper k-${k}${mine ? ' on' : ''}${theirs ? ' taken' : ''}`}
            aria-pressed={mine} aria-disabled={theirs} onClick={() => keeper(k, seat)}>
            {tag ? <span className="keeper-tag">{tag}</span> : null}
            <span className="keeper-head"><KeeperArt id={k} mood={mine ? 'glad' : 'calm'} size={40} /><b>{KEEPER_UK[k].name}</b></span>
            <span className="keeper-about">{KEEPER_UK[k].about}</span>
            <span className="keeper-own">{fmt(UK.setupOwn, { card: cardName(ownCard(k)) })}<small>{cardLine(ownCard(k))}</small></span>
            {night >= 3 ? <span className="keeper-knack">{fmt(UK.setupKnack, { knack: KEEPER_UK[k].knack })}</span> : null}
          </button>
        );
      })}
    </fieldset>
  );
  /** With the partner from the game: four round portraits are enough to choose who it is. */
  const mates = (
    <div className="mates">
      {KEEPERS.map((k) => (
        <button type="button" key={k} data-testid={`mate-${k}`} className={`mate-pick${who[1] === k ? ' on' : ''}${who[0] === k ? ' taken' : ''}`}
          aria-pressed={who[1] === k} aria-disabled={who[0] === k} onClick={() => keeper(k, 1)}>
          <KeeperArt id={k} mood="calm" size={52} />
          <span>{KEEPER_UK[k].short}</span>
        </button>
      ))}
    </div>
  );
  return (
    <Shell testId="setup-screen" className="setup" foot={
      <>
        {snap.mode === 'online' && ready[mate] && !ready[me] ? <p className="partner-ready" data-testid="partner-ready">{fmt(UK.partnerReady, { name: mateName })}</p> : null}
        <Button kind="primary" className={'big' + (ready[me] ? ' waiting' : down ? '' : ' glow')} testId="btn-ready" disabled={down} onClick={() => send({ t: 'ready', on: !ready[me] })}>
          {ready[me] ? fmt(UK.btnReadyWait, { name: mateName }) : UK.btnReady}
        </Button>
      </>
    }>
      <h2>{UK.setupTitle}</h2>
      <h3 className="rule">{UK.setupNight}</h3>
      <Lamps campaign={v.campaign} night={night} onPick={down ? () => {} : pick} />
      <div className="night-card">
        <b>{NIGHT_UK[night].name}</b>
        <span>{NIGHT_UK[night].short}</span>
      </div>
      <h3 className="rule">{UK.setupLevel}</h3>
      <div className="levels">
        {LEVELS.map((l) => <Button key={l} testId={`level-${l}`} on={level === l} disabled={down} onClick={() => { noteMySetupChange({ level: l }); send({ t: 'level', level: l }); }}>{LEVEL_UK[l].name}</Button>)}
      </div>
      <p className="note center">{LEVEL_UK[level].about}</p>
      {snap.mode === 'hotseat' ? (
        <>
          <h3 className="rule">{UK.hotseatNames[0]}</h3>{cards(0, 'keeper')}
          <h3 className="rule">{UK.hotseatNames[1]}</h3>{cards(1, 'mate')}
        </>
      ) : (
        <>
          <h3 className="rule">{UK.setupWho}</h3>{cards(me, 'keeper')}
          {snap.mode === 'bot' ? <><h3 className="rule">{UK.setupPartner}</h3>{mates}</> : null}
        </>
      )}
      {night < 3 ? <p className="note center">{UK.setupKnackLater}</p> : null}
      <Button className="leave" testId="btn-leave" onClick={leaveGame}>{UK.btnLeave}</Button>
    </Shell>
  );
}
