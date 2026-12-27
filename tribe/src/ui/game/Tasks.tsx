// The three open jobs: name, crew pips, points, and what they mean right now (docs/PLAN.md 4.3, 5.1).
import type { ReactElement } from 'react';
import { JobCard } from '../../art/theme';
import { taskOf } from '../../content/cards';
import { crewText, fmt, NOUNS, plural, taskName, UK } from '../../content/theme/uk';
import { doable, other } from '../../engine/rules';
import { pipsOf } from '../../game/pick';
import type { CardId, GameView, TurnPreview } from '../../shared/types';

export function Tasks({ v, preview, chosen, width, height, opening, showing, onTap }: {
  v: GameView; preview: TurnPreview | null; chosen: string | null; width: number; height: number; opening: number | null; showing: boolean; onTap: (id: string) => void;
}): ReactElement {
  const mine = v.camps[v.you].home;
  const home: CardId[] = preview ? [...mine, ...preview.come] : mine;
  const theirs = doable(v.tasks, preview ? preview.theirs : v.camps[other(v.you)].home);
  const ready = doable(v.tasks, home);
  return (
    <div className="g-tasks" data-testid="tasks" style={{ height }}>
      {v.tasks.map((id, i) => {
        if (!id) return <div key={i} data-testid={`task-slot-${i}`} style={{ width, height }}><div className="g-task-empty" data-testid={`task-empty-${i}`}>{showing && v.pileLeft > 0 ? null : UK.taskSlotEmpty}</div></div>;
        const task = taskOf(id);
        const pips = pipsOf(task, home);
        const hot = ready.includes(id);
        const on = chosen === id;
        const threat = !!preview?.threats.some((t) => t.task === id);
        const tag = on ? null : threat ? UK.taskThreat : hot ? UK.taskReady : null;
        return (
          <div key={i} data-testid={`task-slot-${i}`} style={{ width, height }}>
            <button key={id} type="button" data-testid={`task-${id}`} onClick={() => onTap(id)} aria-pressed={on}
              className={'g-task' + (on ? ' on' : hot ? ' hot' : '') + (opening === i ? ' opening' : '')}
              style={{ width, height }} aria-label={fmt(UK.taskAria, { name: taskName(id), points: plural(task.points, NOUNS.point), crew: crewText(task.crew) })}>
              <JobCard name={taskName(id)} points={task.points} crew={pips.crew} have={pips.have} width={width} hot={hot || on} theirs={theirs.includes(id)} />
              {tag ? <span className={'g-task-tag' + (threat ? ' threat' : '')} style={{ top: Math.round(height * 56 / 62) }}>{tag}</span> : null}
            </button>
          </div>
        );
      })}
    </div>
  );
}
