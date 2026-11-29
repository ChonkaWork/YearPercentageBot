// The text panel under the two small boards of the dual stage: the total.
import { fmt2, UK2 } from '../../content2/uk2';
import type { StageView } from '../../game2/revealPlayer';
import type { RevealStep } from '../../game2/revealScript';
import type { Seat } from '../../shared/types';

interface PanelProps { step: RevealStep; view: StageView; seat: Seat; names: [string, string] }

export function TotalPanel({ step, view, seat, names }: PanelProps) {
  const v = step.visual;
  if (v.t !== 'total') return null;
  const opp: Seat = seat === 0 ? 1 : 0;
  const win = v.winner;
  const text = !view.verdict ? '' : win === 'tie' ? UK2.results2Tie : win === seat ? UK2.results2Win : fmt2(UK2.results2Lose, { name: names[opp] });
  const margin = Math.abs(v.totals[0] - v.totals[1]);
  return (
    <div className="rv-panel rv-total" data-testid="total-panel" data-winner={String(win)}>
      <div className="rv-totals">
        {([seat, opp] as const).map((s, k) => (
          <div key={k} className={`rv-tcol ${k === 0 ? 'own' : 'opp'}${view.verdict && win === s ? ' winner' : ''}`} data-testid={`total-${k === 0 ? 'own' : 'opp'}`}>
            <span className="rv-tname">{names[s]}</span>
            <b className="rv-tnum">{view.roll[s]}</b>
          </div>
        ))}
      </div>
      <div className={`rv-verdict${view.verdict ? ' on' : ''}`} data-testid="verdict">
        <span>{text}</span>
        {view.verdict && win !== 'tie' && margin > 0 && <small>{fmt2(UK2.results2Margin, { n: margin })}</small>}
        {view.verdict && win !== 'tie' && margin === 0 && <small>{UK2.results2TieBreak}</small>}
      </div>
    </div>
  );
}
