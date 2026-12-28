// The story and the one new idea; nothing moves until both have pressed «Заступаємо» (docs/PLAN.md 4.4). WS-B owns this file.
import type { ReactElement } from 'react';
import { Keeper as KeeperArt } from '../../art/index.ts';
import { KEEPER_UK, NIGHT_UK, UK, fmt, ideaText, limitOf } from '../../content/uk.ts';
import { send } from '../../game/sessionHost.ts';
import { other } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Plate } from '../common/Plate.tsx';
import { IdeaScene } from './IdeaScene.tsx';
import { Shell } from './Shell.tsx';
import { TURN_DRAWINGS } from './TurnDrawings.tsx';

export function IntroScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const v = snap.view;
  if (!v) return null;
  const { night, who, ready } = v.setup;
  const limit = limitOf(v);
  const mine = KEEPER_UK[who[v.you]];
  return (
    <Shell testId="intro-screen" className="intro" foot={
      <Button kind="primary" className={'big' + (ready[v.you] ? ' waiting' : ' glow')} testId="btn-start" disabled={ready[v.you] || snap.link === 'reconnecting'} onClick={() => send({ t: 'start' })}>
        {ready[v.you] ? fmt(UK.btnStartWait, { name: snap.names[other(v.you)] ?? '' }) : UK.btnStart}
      </Button>
    }>
      <header className="intro-head">
        <Plate>{fmt(UK.introNight, { n: night })}</Plate>
        <h2>{NIGHT_UK[night].name}</h2>
      </header>
      <p className="story">{NIGHT_UK[night].story}</p>
      <p className="you-are"><KeeperArt id={who[v.you]} mood="calm" size={36} /><span>{fmt(UK.introYou, { name: mine.name, job: mine.job })}</span></p>
      <section className="idea-card">
        {night > 1 ? <Plate>{UK.introNew}</Plate> : null}
        <h3>{NIGHT_UK[night].idea.h}</h3>
        <p data-testid="idea-text">{ideaText(night, limit)}</p>
        {night === 3 ? <p className="my-knack" data-testid="my-knack">{fmt(UK.setupKnack, { knack: mine.knack })}</p> : null}
      </section>
      {night === 1 ? (
        <>
          <h3 className="rule">{UK.introTurn}</h3>
          <ol className="steps">
            {UK.introSteps.map((s, i) => {
              const Drawing = TURN_DRAWINGS[i];
              return <li key={s.h}><span className="step-art" aria-hidden="true"><Drawing /></span><div><b>{i + 1}. {s.h}</b><p>{s.p}</p></div></li>;
            })}
          </ol>
        </>
      ) : <IdeaScene night={night} who={who[v.you]} />}
      {limit !== 10 ? <p className="note center">{fmt(UK.introLevelNote, { limit })}</p> : null}
    </Shell>
  );
}
