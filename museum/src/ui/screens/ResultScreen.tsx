// The end of a night, from `view.last` (docs/PLAN.md 4.8). Each phone leaves it only by its own tap. WS-B owns this file.
import { useEffect, type ReactElement } from 'react';
import { Exhibit, Icon, Keeper as KeeperArt, ResultArt } from '../../art/index.ts';
import { EXHIBIT_UK, HALL_UK, NIGHT_UK, UK, fmt, resultStats, resultTitle, stepText, type Names } from '../../content/uk.ts';
import { STARS } from '../../content/nights.ts';
import { stepsOf, type Step } from '../../engine/replay.ts';
import { leaveGame, send } from '../../game/sessionHost.ts';
import { useViewport } from '../../platform/useViewport.ts';
import { HALLS, type ExhibitId, type NightResult, type Seat } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Plate } from '../common/Plate.tsx';
import { LampPicture } from './Lamps.tsx';
import { Shell } from './Shell.tsx';

/** The last four steps of the night, and which of them filled the hall. */
function howItHappened(r: NightResult): { steps: Step[]; fatal: number } {
  const steps = stepsOf(r.tail).filter((s) => s.head.k !== 'lost').slice(-4);
  let fatal = steps.length - 1;
  steps.forEach((s, i) => { if ([s.head, ...s.then].some((e) => e.k === 'mess' && e.hall === r.lostHall && e.n > 0 && e.now >= r.limit)) fatal = i; });
  return { steps, fatal };
}

function Back({ ids }: { ids: ExhibitId[] }): ReactElement {
  return (
    <ul className="medals">
      {ids.map((id) => <li key={id} title={EXHIBIT_UK[id].name}><Exhibit id={id} state="back" size={38} /></li>)}
    </ul>
  );
}

function Players({ r, names }: { r: NightResult; names: Names }): ReactElement {
  return (
    <div className="players">
      {([0, 1] as Seat[]).map((seat) => {
        const s = r.stats[seat];
        const rows: [string, number][] = [[UK.statBack, s.back], [UK.statTidied, s.tidied], [UK.statBought, s.bought]];
        if (r.night > 1) rows.push([UK.statTossed, s.tossed]);
        if (r.night >= 4) rows.push([UK.statDozed, s.dozed]);
        return (
          <section key={seat} className="player" data-testid={`player-${seat}`}>
            <KeeperArt id={r.who[seat]} mood={r.won ? 'glad' : 'calm'} size={56} />
            <h3 data-testid={`player-name-${seat}`}>{names[seat]}</h3>
            <p className="nick">{resultTitle(r, seat)}</p>
            <ul>{rows.map(([label, n]) => <li key={label}><span>{label}</span><b>{n}</b></li>)}</ul>
          </section>
        );
      })}
    </div>
  );
}

export function ResultScreen(): ReactElement | null {
  const v = useApp((s) => s.snap.view);
  const names = useApp((s) => s.snap.names);
  const { w } = useViewport();
  const last = v?.last;
  // whatever was waiting to be said during the night is old news now
  useEffect(() => { useApp.getState().clearToasts(); }, []);
  if (!v || !last) return null;
  const who: Names = [names[0] ?? UK.hotseatNames[0], names[1] ?? UK.hotseatNames[1]];
  const again = (): void => {
    useApp.getState().setSeenResult(last.game);
    if (v.phase === 'won' || v.phase === 'lost') send({ t: 'again' });   // the partner may have gone on already
  };
  const mess = HALLS.reduce((n, h) => n + last.mess[h], 0);
  const artW = Math.min(w, 520) - 20;
  const how = last.won ? null : howItHappened(last);
  return (
    <Shell testId="result-screen" className={'result ' + (last.won ? 'won' : 'lost')} foot={
      <>
        <div className="result-buttons">
          <Button kind="primary" className="big glow" testId="btn-again" onClick={again}>{!last.won ? UK.btnAgainLost : last.night === 6 ? UK.btnAgainLast : UK.btnAgainWon}</Button>
          <Button testId="btn-to-title" onClick={leaveGame}>{UK.btnToTitle}</Button>
        </div>
        {/* toasts stand here, under the buttons: never over the headline */}
        <div className="toast-slot" aria-hidden="true" />
      </>
    }>
      <div className="art-frame"><ResultArt won={last.won} hall={last.lostHall} w={artW} /></div>
      <h2 className="result-title" data-testid="result-title">{last.won ? UK.wonTitle : UK.lostTitle}</h2>
      {last.won ? (
        <>
          <div className="big-stars" data-testid="stars" data-stars={last.stars} role="img" aria-label={UK.starsText[last.stars]}>
            {[1, 2, 3].map((i) => <span key={i} className={'big-star' + (i <= last.stars ? ' got' : '')} style={{ animationDelay: `${0.25 + i * 0.3}s` }}><Icon name={i <= last.stars ? 'star' : 'starOff'} size={i === 2 ? 58 : 46} /></span>)}
          </div>
          <p className="stars-text">{UK.starsText[last.stars]}</p>
          <p className="won-sub">{UK.wonSub[last.stars]}</p>
          {last.unlocked ? (
            <div className="unlocked" data-testid="unlocked">
              <span className="unlock-lamp"><LampPicture n={last.unlocked} open /></span>
              <b>{fmt(UK.resultUnlocked, { n: last.unlocked, name: NIGHT_UK[last.unlocked].name })}</b>
            </div>
          ) : null}
          {last.night === 6 ? <p className="unlocked done">{UK.campaignDone}</p> : null}
          {last.stars > last.best && last.best > 0 ? <p className="note center">{UK.resultBest}</p>
            : last.stars < 3 ? <p className="note center">{fmt(UK.resultNextStar, { n: last.stars === 1 ? STARS.two : STARS.three })}</p> : null}
          <h3 className="rule">{UK.resultMess}: {mess}</h3>
          <ul className="hall-mess">
            {HALLS.map((h) => <li key={h}><Plate className={'hall-' + h}>{HALL_UK[h].name}</Plate><span><Icon name="mess" size={18} /><b>{last.mess[h]}</b></span></li>)}
          </ul>
          <h3 className="rule">{UK.resultBack}</h3>
          <Back ids={last.back} />
        </>
      ) : (
        <>
          <p className="lost-sub">{fmt(UK.lostSub, { hall: last.lostHall ? HALL_UK[last.lostHall].name : '', n: last.limit })}</p>
          <section className="how" data-testid="lost-how">
            <h3>{UK.lostHow}</h3>
            <ol>{how!.steps.map((s, i) => <li key={s.head.seq} className={i === how!.fatal ? 'fatal' : ''}>{stepText(s, who)}</li>)}</ol>
          </section>
          {last.back.length > 0 ? <><h3 className="rule">{UK.resultBack}</h3><Back ids={last.back} /></> : null}
          <p className="center">{fmt(UK.resultLeft, { n: last.left })}</p>
        </>
      )}
      <Players r={last} names={who} />
      <p className="note center">{resultStats(last)}</p>
    </Shell>
  );
}
