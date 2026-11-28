// WS0 stub. WS6 replaces this with the real two-thumb controls.
import type { InputManager } from './index';
import type { Settings } from '../shared/types';

export function TouchControls(props: {
  input: InputManager;
  scheme: Settings['controlScheme'];
  autoAccel: boolean;
  meter: number;
}): JSX.Element {
  return (
    <div data-testid="touch-controls" data-scheme={props.scheme} data-meter={Math.round(props.meter)} hidden />
  );
}
