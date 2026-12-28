// The voice of the table: what can be done now, or why the last tap did nothing. Never empty, never higher than two lines
// (docs/PLAN.md 3.3, 4.5, 5.2).
import type { ReactElement } from 'react';
import { HALL_UK, UK, fmt, stepText } from '../../content/uk.ts';
import { endWarning, hintOf, idleHint } from '../../game/choose.ts';
import { useApp } from '../../state/store.ts';
import { guideOf, type Table } from './data.ts';
import { font } from './places.ts';

export function HintLine({ t }: { t: Table }): ReactElement {
  const note = useApp((s) => s.note);
  const warned = useApp((s) => s.warned);
  const botWants = useApp((s) => s.botWants);
  const head = t.beat?.step.head;
  let text: string; let tone = '';
  if (note) { text = note.text; tone = 'why'; }
  else if (head?.k === 'lost') { text = fmt(UK.lostSub, { hall: HALL_UK[head.hall].name, n: t.v.limit }); tone = 'bad'; }
  else if (t.museum) text = UK.now.museum;
  else if (t.busy) text = t.beat ? stepText(t.beat.step, t.names) : UK.now.museum;
  else if (warned && t.mine) { text = endWarning(t.real) ?? UK.now.end; tone = 'why'; }
  else if (t.choosing) text = hintOf(t.real, t.choosing, t.names);
  else text = idleHint(t.real, t.mine ? guideOf(t.real) : null, t.point, t.names, botWants);
  return (
    <div className={'hint ' + tone} data-testid="hint" data-at="hint" role="status" aria-live="polite" style={{ height: t.L.hintH, ...font(t.L.small ? 'hintLow' : 'hint') }}>
      <p key={note ? `n${note.n}` : tone}>{text}</p>
    </div>
  );
}
