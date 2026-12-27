// The night, the level and the caretakers (docs/PLAN.md 4.3). Bare in step 0; WS-B owns this file.
import type { ReactElement } from 'react';
import { Keeper as KeeperArt } from '../../art/index.ts';
import { isOpen } from '../../content/nights.ts';
import { KEEPER_UK, LEVEL_UK, NIGHT_UK, UK, fmt } from '../../content/uk.ts';
import { leaveGame, send } from '../../game/sessionHost.ts';
import { KEEPERS, LEVELS, other, type Keeper, type NightNo, type Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Lamps } from './Lamps.tsx';

export function SetupScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const v = snap.view;
  if (!v) return null;
  const { night, level, who, ready } = v.setup;
  const me = v.you;
  const mate = other(me);
  const mateName = snap.names[mate] ?? '';
  const pick = (n: NightNo): void => {
    if (isOpen(v.campaign, n)) send({ t: 'night', night: n });
    else useApp.getState().pushToast(fmt(UK.setupNightLocked, { n: n - 1 }));
  };
  const keeper = (k: Keeper, seat: Seat): void => {
    if (snap.mode === 'bot' && seat === 0 && who[1] === k) {
      // the partner gives way: it takes the first one that is free
      send({ t: 'keeper', who: KEEPERS.find((x) => x !== k && x !== who[0]) as Keeper }, 1);
    } else if (who[other(seat)] === k) return useApp.getState().pushToast(UK.errors.taken);
    send({ t: 'keeper', who: k }, snap.mode === 'online' ? undefined : seat);
  };
  const row = (seat: Seat, prefix: 'keeper' | 'mate'): ReactElement => (
    <div className="grid">
      {KEEPERS.map((k) => (
        <Button key={k} testId={`${prefix}-${k}`} on={who[seat] === k} onClick={() => keeper(k, seat)}>
          <KeeperArt id={k} mood="calm" size={40} /> {KEEPER_UK[k].short}
          {snap.mode !== 'hotseat' && who[other(seat)] === k ? <small> {snap.names[other(seat)]}</small> : null}
        </Button>
      ))}
    </div>
  );
  return (
    <main className="screen" data-testid="setup-screen">
      <h2>{UK.setupTitle}</h2>
      <p>{UK.setupNight}</p>
      <Lamps campaign={v.campaign} night={night} onPick={pick} />
      <p><b>{NIGHT_UK[night].name}</b>. {NIGHT_UK[night].short}</p>
      <p>{UK.setupLevel}</p>
      <div className="row">{LEVELS.map((l) => <Button key={l} testId={`level-${l}`} on={level === l} onClick={() => send({ t: 'level', level: l })}>{LEVEL_UK[l].name}</Button>)}</div>
      <p className="note">{LEVEL_UK[level].about}</p>
      {snap.mode === 'hotseat' ? (
        <>
          <p>{UK.hotseatNames[0]}</p>{row(0, 'keeper')}
          <p>{UK.hotseatNames[1]}</p>{row(1, 'mate')}
        </>
      ) : (
        <>
          <p>{UK.setupWho}</p>{row(me, 'keeper')}
          {snap.mode === 'bot' ? <><p>{UK.setupPartner}</p>{row(1, 'mate')}</> : null}
        </>
      )}
      {snap.mode === 'online' && ready[mate] ? <p className="note">{fmt(UK.partnerReady, { name: mateName })}</p> : null}
      <Button kind="primary" testId="btn-ready" onClick={() => send({ t: 'ready', on: !ready[me] })}>
        {ready[me] ? fmt(UK.btnReadyWait, { name: mateName }) : UK.btnReady}
      </Button>
      <Button testId="btn-leave" onClick={leaveGame}>{UK.btnLeave}</Button>
    </main>
  );
}
