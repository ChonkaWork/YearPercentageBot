// What the picked patch would cost and do, before the player pays (docs/PLAN.md 4.5), or the hint for the bonus patch.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import type { MovePreview } from '../../engine/preview';
import type { PieceDef, Seat } from '../../shared/types';
import { PatchSvg } from './Patch';
import { Hourglass, Spider, Spool } from './Icons';

export interface PreviewProps {
  def?: PieceDef;
  rot?: 0 | 1 | 2 | 3;
  flip?: boolean;
  from?: number;                  // my thread now
  preview?: MovePreview;
  otherName?: string;
  you?: Seat;
  latka?: boolean;
}

export function PreviewPanel({ def, rot, flip, from, preview, otherName, you, latka }: PreviewProps): ReactElement {
  if (latka || !def || !preview || from === undefined) {
    return <div className="preview" data-testid="preview"><p className="preview-hint">{UK.placeHintLatka}</p></div>;
  }
  return (
    <div className="preview" data-testid="preview">
      <div className="preview-card">
        <span className="card-name">{def.name}</span>
        <span className="card-shape"><PatchSvg def={def} rot={rot} flip={flip} cell={9} /></span>
        <span className="card-chips">
          <span className="chip"><Spool size={11} />{def.cost}</span>
          <span className="chip"><Hourglass size={11} />{def.time}</span>
          {def.spiders > 0 ? <span className="chip"><Spider size={11} />{def.spiders}</span> : null}
        </span>
      </div>
      <ul className="preview-lines">
        <li data-testid="pv-pay">{fmt(UK.previewPay, { from, to: preview.threadAfter })}</li>
        <li data-testid="pv-move">{fmt(UK.previewMove, { from: preview.from, to: preview.to })}{preview.bells > 0 ? ' · ' + fmt(UK.previewBell, { n: preview.income }) : ''}</li>
        {preview.latky > 0 ? <li data-testid="pv-latka">{UK.previewLatka}</li> : null}
        {preview.next !== null ? <li data-testid="pv-next">{preview.next === you ? UK.previewTurnStays : fmt(UK.previewTurnPasses, { name: otherName ?? '' })}</li> : null}
      </ul>
    </div>
  );
}
