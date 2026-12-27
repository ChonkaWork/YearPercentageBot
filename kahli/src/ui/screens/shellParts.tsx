// Small pieces of the shell screens (Title, Lobby, how-to): the fan of tiles, the stitched border, the stove glyph, the switch.
import type { ReactElement } from 'react';
import { GLAZE } from '../../art/palette';
import { Tile } from '../../art/Tile';
import { RULES } from '../../content/rules';
import { UK } from '../../content/uk';
import type { Color } from '../../shared/types';

/** Three tiles, slightly fanned, as on the sketch: the bird, the flower, the deer. */
export function TileFan({ size = 56 }: { size?: number }): ReactElement {
  const kinds: Color[] = ['green', 'ochre', 'terra'];
  return (
    <div className="fan" aria-hidden="true" style={{ height: size + 14 }}>
      {kinds.map((k, i) => (
        <span key={k} className={'fan-t fan-' + i} style={{ width: size, height: size, marginLeft: i === 0 ? 0 : -size * 0.14 }}>
          <Tile kind={k} size={size} seed={i * 3 + 2} />
        </span>
      ))}
    </div>
  );
}

/** A cross-stitch border: lozenges in ochre and terracotta with small green dots between them. */
export function Stitch(): ReactElement {
  return (
    <svg className="stitch" viewBox="0 0 120 10" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="stitch-p" width="20" height="10" patternUnits="userSpaceOnUse">
          <path d="M5 1.5L8.5 5L5 8.5L1.5 5Z" fill="#e2a72a" />
          <path d="M5 3.4L6.6 5L5 6.6L3.4 5Z" fill="#a53f24" />
          <circle cx="15" cy="5" r="1.5" fill="#35a06a" />
        </pattern>
      </defs>
      <rect width="120" height="10" fill="url(#stitch-p)" />
    </svg>
  );
}

/** The stove at a glance: painted (every cell has its kind) or free (plain clay). */
export function StoveGlyph({ free, cell = 7 }: { free: boolean; cell?: number }): ReactElement {
  return (
    <span className="glyph" aria-hidden="true" style={{ gridTemplateColumns: `repeat(5, ${cell}px)`, gridAutoRows: `${cell}px` }}>
      {RULES.layout.flat().map((k, i) => <i key={i} style={{ background: free ? '#d8b48a' : GLAZE[k], opacity: free ? 0.9 : 1 }} />)}
    </span>
  );
}

export function Chevron(): ReactElement {
  return <svg width="12" height="18" viewBox="0 0 12 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M3 3l6 6-6 6" /></svg>;
}

/** The hints switch: one row, the whole row is the button. */
export function HintsSwitch({ on, onToggle, testId }: { on: boolean; onToggle: () => void; testId: string }): ReactElement {
  return (
    <button type="button" role="switch" aria-checked={on} className={'switch-row' + (on ? ' on' : '')} data-testid={testId} onClick={onToggle}>
      <span className="sw-text"><span>{UK.hintsToggle}</span><b>{on ? UK.hintsOn : UK.hintsOff}</b></span>
      <span className="sw" aria-hidden="true"><i /></span>
    </button>
  );
}
