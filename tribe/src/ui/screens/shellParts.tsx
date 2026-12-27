// Small pieces the shell screens share: the blanket border at the top edge and the hints switch.
import type { ReactElement } from 'react';
import { BlanketBorder } from '../../art/theme';
import { UK } from '../../content/theme/uk';
import { useApp } from '../../state/store';

export function TopBorder(): ReactElement {
  return <div className="top-border"><BlanketBorder width={520} /></div>;
}

/** One row, the whole of it is the button. Switching the hints on again shows them all from the start. */
export function HintsSwitch({ testId }: { testId: string }): ReactElement {
  const hints = useApp((s) => s.hints);
  const setHints = useApp((s) => s.setHints);
  const on = !hints.off;
  return (
    <button type="button" role="switch" aria-checked={on} className={'switch' + (on ? ' on' : '')} data-testid={testId}
      onClick={() => setHints({ off: on, seen: on ? hints.seen : [] })}>
      <span className="switch-text">{UK.hintsToggle}<b>{on ? UK.hintsOn : UK.hintsOff}</b></span>
      <span className="switch-knob" aria-hidden="true" />
    </button>
  );
}
