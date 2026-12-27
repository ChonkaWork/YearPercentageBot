// The staged reveal (docs/PLAN.md 12): the jobs drop under the two fires one by one, the fires grow, then the winner.
// A tap anywhere or `btn-skip` jumps to the table. The picture at time t is `revealFrame` (pure, tested); this drives the clock.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { JobCard, PersonCard, ResultFire, TitleArt } from '../../art/theme';
import { taskOf } from '../../content/cards';
import { fmt, taskName, UK } from '../../content/theme/uk';
import { revealFrame, revealScript } from '../../game/reveal';
import { vibrate } from '../../platform';
import { useViewport } from '../../platform/useViewport';
import { ROLES, type GameView, type Role, type RoleCount, type Seat } from '../../shared/types';
import { useApp } from '../../state/store';

const CARD_W = 112;
const CARD_H = 62;

/** One entry per person of the crew, grouped by craft. */
const crewOf = (n: RoleCount): Role[] => ROLES.flatMap((r) => Array<Role>(n[r]).fill(r));

/** Milliseconds the reveal has been on the screen: a phone put away keeps its place. */
function useClock(ms: number, onDone: () => void): number {
  const [t, setT] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    let seen = 0;
    const tick = (now: number): void => {
      seen += Math.min(100, Math.max(0, now - prev));
      prev = now;
      setT(seen);
      if (seen >= ms) { done.current(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ms]);
  return t;
}

export function Reveal({ v, onDone }: { v: GameView; onDone: () => void }): ReactElement {
  const names = useApp((s) => s.snap.names);
  const mode = useApp((s) => s.snap.mode);
  const vp = useViewport();
  const script = useMemo(() => revealScript(v), [v]);
  const t = useClock(script.ms, onDone);
  const f = revealFrame(script, t);
  const hot = mode === 'hotseat';
  const partner: Seat = v.you === 0 ? 1 : 0;
  const order: [Seat, Seat] = hot ? [0, 1] : [v.you, partner];
  const mine = !hot && script.winner === v.you;
  const scores = v.result!.scores;

  useEffect(() => { vibrate(60); }, []);
  useEffect(() => { if (f.winner && mine) vibrate([60, 70, 60]); }, [f.winner, mine]);

  // the stack of job cards under a fire overlaps as much as it has to
  const most = Math.max(scores[0].tasks.length, scores[1].tasks.length);
  const artW = vp.h >= 620 ? 328 : 248;
  const room = Math.max(CARD_H, Math.min(vp.h, 900) - artW * 150 / 328 - 250);
  const step = most > 1 ? Math.min(CARD_H + 4, (room - CARD_H) / (most - 1)) : CARD_H + 4;

  return (
    <div className="reveal" data-testid="reveal-screen" onClick={onDone}>
      <h2 className="rv-title">{UK.revealClose}</h2>
      <p className="rv-sub" aria-live="polite">
        {f.winner ? '' : f.second ? UK.revealTieSecond : f.tie ? UK.revealTiePeople : UK.revealCloseSub}
      </p>
      <div className="rv-art"><TitleArt width={artW} /></div>
      <div className="rv-sides">
        {order.map((s) => {
          const won = f.winner && script.winner === s;
          const lost = f.winner && script.winner !== s;
          const grown = 0.6 + Math.min(0.4, f.jobs[s].length * 0.06);
          const people = Math.min(f.counted, scores[s].people);
          return (
            <div key={s} className={'rv-side' + (won ? ' win' : '') + (lost ? ' lost' : '')} data-testid={`reveal-side-${s}`}>
              <div className="rv-fire"><span style={{ transform: `scale(${won ? 1.15 : lost ? 0.5 : grown})` }}><ResultFire big={won || (!lost && f.jobs[s].length > 0)} size={72} /></span></div>
              <p className="rv-name">{names[s]}</p>
              <p className="rv-score" key={f.score[s]} data-testid={`reveal-score-${s}`}>{f.score[s]}</p>
              {f.tie ? (
                <div className="rv-people">
                  <p>{fmt(UK.revealPeople, { n: people })}</p>
                  <div>{v.camps[s].home.slice(0, people).map((id) => <span key={id}><PersonCard id={id} width={40} /></span>)}</div>
                </div>
              ) : f.noTasks[s] ? <p className="note">{UK.revealNoTasks}</p> : (
                <div className="rv-jobs" style={{ height: most ? CARD_H + step * (most - 1) : 0 }}>
                  {f.jobs[s].map((id, i) => {
                    const task = taskOf(id);
                    const crew = crewOf(task.crew);
                    return (
                      <div key={id} className="rv-job" style={{ top: i * step }}>
                        <JobCard name={taskName(id)} points={task.points} crew={crew} have={crew.map(() => true)} width={CARD_W} />
                        {i === f.jobs[s].length - 1 && !f.winner ? <span className="rv-plus">+{task.points}</span> : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="rv-end" aria-live="polite">
        {f.winner ? (
          <>
            <p className="rv-head" data-testid="reveal-headline">{mine ? UK.revealWinnerYou : fmt(UK.revealWinner, { name: names[script.winner] ?? '' })}</p>
            {!hot && !mine ? <p className="rv-loser">{UK.revealLoserYou}</p> : null}
          </>
        ) : null}
      </div>
      <button type="button" className="btn rv-skip" data-testid="btn-skip" onClick={(e) => { e.stopPropagation(); onDone(); }}>{UK.revealSkip}</button>
    </div>
  );
}
