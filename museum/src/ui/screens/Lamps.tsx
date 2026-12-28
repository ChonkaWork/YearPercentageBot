// The six nights as lamps with their best stars (the Title's campaign strip and the night of the setup). WS-B owns this file.
import type { ReactElement } from 'react';
import { Icon } from '../../art/index.ts';
import { isOpen, lampOf } from '../../content/nights.ts';
import { NIGHT_UK, UK, fmt } from '../../content/uk.ts';
import { NIGHTS, type Campaign, type NightNo } from '../../shared/types.ts';

/** A hanging lamp with the number of the night on its shade. `open` = lit, else dark with a padlock. */
export function LampPicture({ n, open }: { n: NightNo; open: boolean }): ReactElement {
  return (
    <span className={'lamp-pic' + (open ? ' lit' : '')} aria-hidden="true">
      <svg width="40" height="40" viewBox="0 0 40 40">
        <path d="M20 0V7" stroke="var(--brassLo)" strokeWidth="2" />
        {open ? <ellipse cx="20" cy="33" rx="13" ry="6" fill="var(--lamp)" opacity=".35" /> : null}
        {open ? <circle cx="20" cy="31" r="5" fill="var(--lamp)" /> : null}
        <path d="M10 9Q20 3 30 9L37 30Q20 34 3 30Z" fill={open ? 'var(--gold)' : 'var(--wood)'} />
        <path d="M30 9L37 30Q29 32 24 32Z" fill={open ? 'var(--brass)' : 'var(--parquet)'} />
      </svg>
      {open ? <b>{n}</b> : <i><Icon name="lock" size={18} /></i>}
    </span>
  );
}

function Stars({ n }: { n: number }): ReactElement {
  return <span className="lamp-stars" aria-hidden="true">{[1, 2, 3].map((i) => <Icon key={i} name={i <= n ? 'star' : 'starOff'} size={12} />)}</span>;
}

/** With `onPick` every lamp is a button `night-<n>` (a closed one too: the screen says why), else the strip `lamps`. */
export function Lamps({ campaign, night, onPick }: { campaign: Campaign; night?: NightNo; onPick?: (n: NightNo) => void }): ReactElement {
  return (
    <div className="lamps" data-testid="lamps">
      {NIGHTS.map((n) => {
        const stars = lampOf(campaign, n);
        const open = isOpen(campaign, n);
        const label = fmt(UK.campaignLampAria, { n, name: NIGHT_UK[n].name, state: !open ? UK.lampLocked : stars === 0 ? UK.lampOpen : '★'.repeat(stars) });
        const inner = <><LampPicture n={n} open={open} />{open ? <Stars n={stars} /> : <span className="lamp-stars" />}</>;
        const cls = 'lamp' + (n === night ? ' on' : '') + (open ? '' : ' locked');
        return onPick
          ? <button type="button" key={n} className={cls} data-testid={`night-${n}`} aria-label={label} aria-pressed={n === night} onClick={() => onPick(n)}>{inner}</button>
          : <span key={n} className={cls} aria-label={label} role="img">{inner}</span>;
      })}
    </div>
  );
}
