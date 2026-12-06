// A digit keypad for the card index (docs/PLAN.md 3.6): test ids `keypad-<n>`, `keypad-erase`, and the display `code-display`.
import type { ReactElement } from 'react';
import { UK } from '../../content/uk';

export function Keypad({ value, digits, onChange, onSubmit, disabled }: {
  value: string; digits: number; onChange: (v: string) => void; onSubmit?: () => void; disabled?: boolean;
}): ReactElement {
  const press = (n: number): void => { if (!disabled && value.length < digits) onChange(value + String(n)); };
  return (
    <div className="keypad">
      <div className="code-display" data-testid="code-display" aria-live="polite">
        {Array.from({ length: digits }, (_, i) => <span key={i} className="code-digit">{value[i] ?? '_'}</span>)}
      </div>
      <div className="keypad-grid">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button key={n} type="button" className="btn keypad-key" data-testid={`keypad-${n}`} disabled={disabled} onClick={() => press(n)}>{n}</button>
        ))}
        <button type="button" className="btn keypad-key" data-testid="keypad-erase" disabled={disabled || value === ''} onClick={() => onChange(value.slice(0, -1))}>{UK.keypadErase}</button>
        <button type="button" className="btn keypad-key" data-testid="keypad-0" disabled={disabled} onClick={() => press(0)}>0</button>
        {onSubmit
          ? <button type="button" className="btn primary keypad-key" data-testid="btn-index" disabled={disabled || value.length !== digits} onClick={onSubmit}>{UK.btnIndexFind}</button>
          : <span />}
      </div>
    </div>
  );
}
