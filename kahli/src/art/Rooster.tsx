// STUB (step 0). WS-A replaces the body with the clay whistle of docs/PLAN.md 10.4 and keeps the props.
import type { ReactElement } from 'react';

export function Rooster({ size }: { size: number }): ReactElement {
  return <span aria-hidden="true" data-testid="rooster-art" style={{ display: 'inline-block', width: size, height: size, borderRadius: '50%', background: 'var(--glaze-ochre)', border: '2px solid var(--glaze-terra)' }} />;
}
