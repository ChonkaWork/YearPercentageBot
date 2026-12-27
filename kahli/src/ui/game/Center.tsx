// The middle of the table (docs/PLAN.md 3.3): the rooster while it lies here, then one button per kind with its count.
import { useState, type ReactElement } from 'react';
import { Rooster } from '../../art/Rooster';
import { Tile } from '../../art/Tile';
import { UK, fmt, tilesText } from '../../content/uk';
import { COLORS, type Color, type ColorCount } from '../../shared/types';
import type { Changed } from '../../state/store';
import type { Sel } from '../../game/pick';

export function Center({ center, rooster, sel, mine, changed, onTap }: {
  center: ColorCount; rooster: boolean; sel: Sel | null; mine: boolean; changed: Changed | null; onTap: (color: Color) => void;
}): ReactElement {
  const [about, setAbout] = useState(false);
  const groups = COLORS.filter((k) => center[k] > 0);
  const compact = groups.length + (rooster ? 1 : 0) > 3;
  const aria = groups.length ? fmt(UK.centerAria, { tiles: groups.map((k) => tilesText(center[k], k)).join(', ') }) : fmt(UK.centerAria, { tiles: UK.stoveCellEmpty });
  return (
    <div className={'center' + (mine ? '' : ' dim')} data-testid="center" role="group" aria-label={aria}>
      <span className="z center-z">{UK.zoneCenter}</span>
      {rooster ? (
        <button type="button" className={'rooster-btn' + (compact ? ' compact' : '')} data-testid="rooster" aria-label={`${UK.roosterName}: ${UK.roosterShort}`} onClick={() => setAbout((a) => !a)}>
          <Rooster size={compact ? 32 : 36} />
          {compact ? null : <span className="rooster-cap">{UK.roosterShort}</span>}
        </button>
      ) : null}
      {groups.length === 0 ? <span className="center-empty">{rooster ? UK.centerEmptyRooster : UK.centerEmpty}</span> : null}
      <span className="center-groups">
        {groups.map((k, i) => {
          const isNew = !!changed && changed.pushed.includes(k);
          return (
            <button key={k + (isNew ? String(changed?.key) : '')} type="button" className={'center-group' + (compact ? ' compact' : '') + (sel?.from === 'center' && sel.color === k ? ' lift' : '') + (isNew ? ' new' : '')}
              data-testid={`center-${k}`} aria-label={fmt(UK.groupAria, { tiles: tilesText(center[k], k) })} aria-pressed={sel?.from === 'center' && sel.color === k}
              onClick={() => onTap(k)}>
              <Tile kind={k} size={compact ? 30 : 32} seed={40 + i} />
              <span className="cnt">×{center[k]}</span>
              {isNew ? <span className="ribbon">{UK.changedNewInCenter}</span> : null}
            </button>
          );
        })}
      </span>
      {about ? <button type="button" className="rooster-about" data-testid="rooster-about" onClick={() => setAbout(false)}>{UK.roosterAbout}</button> : null}
    </div>
  );
}
