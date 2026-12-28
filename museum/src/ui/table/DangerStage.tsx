// What the museum does, one step at a time, and what works by itself after it (docs/PLAN.md 6). It lies over the storeroom and
// the people: the halls, my cards and the counters stay in sight. When somebody's pep goes, their bulbs come onto the stage.
import type { ReactElement } from 'react';
import { CardArt, EventArt, Exhibit, Icon, Keeper } from '../../art/index.ts';
import { UK, clockText, stepText } from '../../content/uk.ts';
import type { Step } from '../../engine/replay.ts';
import type { Seat } from '../../shared/types.ts';
import type { Table } from './data.ts';
import { Bulbs, dozing } from './People.tsx';
import { font, sizeFor } from './places.ts';
import { nextStep } from './playbackControl.ts';
import { Words } from './Words.tsx';

function Picture({ step, t }: { step: Step; t: Table }): ReactElement {
  const e = step.head;
  switch (e.k) {
    case 'event': return <EventArt id={e.id} size={96} />;
    case 'act': case 'walk': return <Exhibit id={e.id} state="act" size={96} />;
    case 'wake': return <Exhibit id={e.id} state="fresh" size={96} />;
    case 'aide': return <CardArt id={e.card.c} w={96} />;
    case 'knack': return <Keeper id={e.who} mood="glad" size={92} />;
    case 'turn': return <Keeper id={t.v.players[e.seat].who} mood="glad" size={92} />;
    // the night grows old: the clock strikes, the window turns pale
    default: return <span className={'window ' + e.k}><i /><i /><i /><i /><b>{clockText(t.v.turnNo)}</b></span>;
  }
}

export function DangerStage({ t }: { t: Table }): ReactElement | null {
  const { beat } = t;
  if (!beat || !t.stage) return null;
  const lost = beat.step.head.k === 'lost';
  // a lost night: the step that did it stays, and under it what it did
  const step = lost && beat.before ? beat.before : beat.step;
  const text = stepText(step, t.names);
  const entries = [step.head, ...step.then];
  const tired = ([0, 1] as Seat[]).filter((s) => entries.some((e) => (e.k === 'pep' && e.who === s)));
  const size = sizeFor(text, 220, lost || tired.length > 1 ? 3 : 4, 14.5, 12, 'text');
  return (
    <button type="button" className={'stage' + (lost ? ' lost' : '')} data-testid="danger-stage" data-at="stage" data-step={beat.step.head.k} style={{ height: t.L.stageH }} onClick={nextStep}>
      <span className="stage-in" key={step.head.seq}>
        <span className="stage-art" data-at="stage-art"><Picture step={step} t={t} /></span>
        <span className="stage-text">
          <span className="stage-words" style={{ ...font('dangerText', size), lineHeight: 1.22 }}><Words text={text} /></span>
          {tired.length > 0 ? <span className="stage-peps">{tired.map((s) => <span key={s} className="stage-pep" data-at={`stage-pep-${s}`}><Keeper id={t.v.players[s].who} mood={dozing(t, s) ? 'doze' : 'calm'} size={tired.length > 1 ? 22 : 26} /><Bulbs n={t.v.players[s].pep} size={tired.length > 1 ? 13 : 17} /></span>)}</span> : null}
          {lost ? <span className="stage-lost"><Icon name="mess" size={18} />{stepText(beat.step, t.names)}</span> : null}
        </span>
      </span>
      <span className="sr">{UK.btnSkip}</span>
    </button>
  );
}
