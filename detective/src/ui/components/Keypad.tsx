import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { IconErase } from './Icons';

export function Keypad({ digits, value, onChange }: { digits: number; value: string; onChange(v: string): void }): ReactElement {
  const press = (d: string): void => { if (value.length < digits) onChange(value + d); };
  const cells = Array.from({ length: digits }, (_, i) => value[i] ?? '');
  return (
    <div>
      <div className="codedisp" data-testid="code-display" aria-live="polite">
        {cells.map((c, i) => <div key={i} className={`cell${i === value.length ? ' cur' : ''}`}>{c}</div>)}
      </div>
      <div className="keypad" style={{ marginTop: 12 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button type="button" key={d} className="key" data-testid={`keypad-${d}`} aria-label={fmt(UK.codeAria, { n: d })} onClick={() => press(d)}>{d}</button>
        ))}
        <button type="button" className="key" data-testid="keypad-erase" aria-label={UK.btnErase} onClick={() => onChange(value.slice(0, -1))} disabled={value.length === 0}><IconErase /></button>
        <button type="button" className="key" data-testid="keypad-0" aria-label={fmt(UK.codeAria, { n: 0 })} onClick={() => press('0')}>0</button>
        <span />
      </div>
    </div>
  );
}
