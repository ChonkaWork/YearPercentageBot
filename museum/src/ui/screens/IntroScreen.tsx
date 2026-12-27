// The story and the one new idea; nothing moves until both have pressed «Заступаємо» (docs/PLAN.md 4.4). WS-B owns this file.
import type { ReactElement } from 'react';
import { KEEPER_UK, NIGHT_UK, UK, fmt, ideaText, limitOf } from '../../content/uk.ts';
import { send } from '../../game/sessionHost.ts';
import { other } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { Button } from '../common/Button.tsx';
import { Plate } from '../common/Plate.tsx';
import { IdeaScene } from './IdeaScene.tsx';

export function IntroScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const v = snap.view;
  if (!v) return null;
  const { night, who, ready } = v.setup;
  const limit = limitOf(v);
  const mine = KEEPER_UK[who[v.you]];
  return (
    <main className="screen" data-testid="intro-screen">
      <Plate>{fmt(UK.introNight, { n: night })}</Plate>
      <h2>{NIGHT_UK[night].name}</h2>
      <p>{NIGHT_UK[night].story}</p>
      <p className="note">{fmt(UK.introYou, { name: mine.name, job: mine.job })}</p>
      {night > 1 ? <Plate>{UK.introNew}</Plate> : null}
      <h2>{NIGHT_UK[night].idea.h}</h2>
      <p>{ideaText(night, limit)}</p>
      {night === 1
        ? <ol>{UK.introSteps.map((s) => <li key={s.h}><b>{s.h}.</b> {s.p}</li>)}</ol>
        : <IdeaScene night={night} who={who[v.you]} />}
      {limit !== 10 ? <p className="note">{fmt(UK.introLevelNote, { limit })}</p> : null}
      <Button kind="primary" testId="btn-start" disabled={ready[v.you]} onClick={() => send({ t: 'start' })}>
        {ready[v.you] ? fmt(UK.btnStartWait, { name: snap.names[other(v.you)] ?? '' }) : UK.btnStart}
      </Button>
    </main>
  );
}
