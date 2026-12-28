// The help: three tabs and the ways out (docs/PLAN.md 4.7). From the Title: the first tab, without the third. WS-B owns this file.
import { useState, type ReactElement } from 'react';
import { KEEPER_UK, NIGHT_UK, UK, fmt, ideaText, limitOf, wordsOf } from '../../content/uk.ts';
import { leaveGame, send } from '../../game/sessionHost.ts';
import { useApp, type HelpTab } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Confirm } from '../common/Confirm.tsx';
import { Sheet } from '../common/Sheet.tsx';
import './floor.ts';
import { IdeaScene } from './IdeaScene.tsx';

export function HelpSheet(): ReactElement {
  const snap = useApp((s) => s.snap);
  const tab = useApp((s) => s.helpTab);
  const off = useApp((s) => s.hints.off);
  const [ask, setAsk] = useState<'stop' | 'leave' | null>(null);
  const close = (): void => { useApp.getState().openHelp(false); };
  const v = snap.status === 'game' ? snap.view : null;
  const night = v ? v.setup.night : 1;
  const limit = v ? limitOf(v) : 10;
  const tabs: HelpTab[] = v ? ['how', 'words', 'night'] : ['how', 'words'];
  const at = tabs.includes(tab) ? tab : 'how';
  return (
    <>
      <Sheet testId="help-sheet" title={UK.helpTitle} onClose={close}>
        <div className="help-tabs" role="tablist">{tabs.map((t) => <Button key={t} testId={`help-${t}`} on={at === t} onClick={() => useApp.getState().setHelpTab(t)}>{UK.helpTabs[t]}</Button>)}</div>
        {at === 'how' ? <ol className="help-how">{UK.how.map((x) => <li key={x.h}><b>{x.h}</b><p>{fmt(x.p, { limit })}</p></li>)}</ol> : null}
        {at === 'words' ? <dl className="help-words">{wordsOf(night, limit).map((x) => <div key={x.w}><dt>{x.w}</dt><dd>{x.p}</dd></div>)}</dl> : null}
        {at === 'night' && v ? (night === 1 ? <p>{UK.helpNightFirst}</p> : (
          <div className="help-night">
            <h3>{NIGHT_UK[night].idea.h}</h3>
            <p>{ideaText(night, limit)}</p>
            {night === 3 ? <p><b>{fmt(UK.setupKnack, { knack: KEEPER_UK[v.setup.who[v.you]].knack })}</b></p> : null}
            <IdeaScene night={night} who={v.setup.who[v.you]} />
          </div>
        )) : null}
        <div className="help-foot">
          <Button testId="hints-toggle" onClick={() => useApp.getState().setHints({ ...useApp.getState().hints, off: !off })}>{`${UK.hintsToggle}: ${off ? UK.hintsOff : UK.hintsOn}`}</Button>
          {v && (v.phase === 'intro' || v.phase === 'play') ? <Button testId="btn-stop" onClick={() => setAsk('stop')}>{UK.btnStop}</Button> : null}
          {v ? <Button testId="btn-leave" onClick={() => setAsk('leave')}>{UK.btnLeave}</Button> : null}
        </div>
      </Sheet>
      {ask === 'stop' ? <Confirm title={UK.btnStop} text={UK.stopConfirm} onNo={() => setAsk(null)} onYes={() => { setAsk(null); close(); send({ t: 'stop' }); }} /> : null}
      {ask === 'leave' ? <Confirm title={UK.btnLeave} text={snap.mode === 'online' ? UK.leaveConfirm : UK.leaveConfirmLocal} onNo={() => setAsk(null)} onYes={() => { setAsk(null); leaveGame(); }} /> : null}
    </>
  );
}
