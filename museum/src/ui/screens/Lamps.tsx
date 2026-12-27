// The six nights as lamps with their best stars (the Title's campaign strip and the night of the setup). WS-B owns this file.
import type { ReactElement } from 'react';
import { isOpen, lampOf } from '../../content/nights.ts';
import { NIGHT_UK, UK, fmt } from '../../content/uk.ts';
import { NIGHTS, type Campaign, type NightNo } from '../../shared/types.ts';

/** With `onPick` every lamp is a button `night-<n>` (a closed one too: the screen says why), else the strip `lamps`. */
export function Lamps({ campaign, night, onPick }: { campaign: Campaign; night?: NightNo; onPick?: (n: NightNo) => void }): ReactElement {
  return (
    <div className="lamps" data-testid="lamps">
      {NIGHTS.map((n) => {
        const stars = lampOf(campaign, n);
        const open = isOpen(campaign, n);
        const label = fmt(UK.campaignLampAria, { n, name: NIGHT_UK[n].name, state: !open ? UK.lampLocked : stars === 0 ? UK.lampOpen : '★'.repeat(stars) });
        const text = `${n}${open ? '★'.repeat(stars) : ' ×'}`;
        return onPick
          ? <button type="button" key={n} className={'lamp' + (n === night ? ' on' : '') + (open ? '' : ' locked')} data-testid={`night-${n}`} aria-label={label} aria-pressed={n === night} onClick={() => onPick(n)}>{text}</button>
          : <span key={n} className={'lamp' + (open ? '' : ' locked')} aria-label={label} role="img">{text}</span>;
      })}
    </div>
  );
}
