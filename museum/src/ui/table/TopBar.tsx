// The clock of the night, how many are back, whose turn it is, the log and the help (docs/PLAN.md 4.5).
import type { ReactElement } from 'react';
import { Icon } from '../../art/index.ts';
import { UK, clockText, fmt } from '../../content/uk.ts';
import { HALLS } from '../../shared/types.ts';
import { useApp } from '../../state/store.ts';
import { openSheet } from './actions.ts';
import type { Table } from './data.ts';
import { sizeFor } from './places.ts';

/** It is five o'clock: soon it dawns. */
const LATE = 37;

export function TopBar({ t }: { t: Table }): ReactElement {
  const { v } = t;
  const chip = t.museum ? UK.turnMuseum : v.turn === t.me ? UK.turnYours : t.mode === 'bot' ? UK.turnBot : fmt(UK.turnTheirs, { name: t.names[v.turn] });
  const all = v.order.length + (v.roam ? 1 : 0) + HALLS.reduce((n, h) => n + v.halls[h].asleep + (v.halls[h].awake ? 1 : 0), 0);
  const size = sizeFor(chip, t.L.W - 16 - 58 - 96 - 28, 1, 14, 10.5, 'bold');
  return (
    <header className="top-bar" data-testid="top-bar" aria-label={fmt(UK.topAria, { n: v.setup.night, turn: v.turnNo })}>
      <span className="clock-box">
        <span className={'t-clock' + (v.turnNo >= LATE ? ' late' : '')} data-testid="clock">{clockText(v.turnNo)}</span>
        <span className="score" data-testid="score" aria-label={`${UK.hallSheet.back}: ${v.order.length}/${all}`}><Icon name="dome" size={13} />{v.order.length}/{all}</span>
      </span>
      <span className={'chip ' + (t.museum ? 'museum' : v.turn === t.me ? 'mine' : 'theirs')} data-testid="turn-chip" style={{ fontSize: size }} aria-live="polite">{chip}</span>
      <button type="button" className="round" data-testid="btn-log" aria-label={UK.btnLog} onClick={() => openSheet({ k: 'log' })}><Icon name="log" size={24} /></button>
      <button type="button" className="round" data-testid="btn-help" aria-label={UK.btnHelp} onClick={() => useApp.getState().openHelp(true)}><Icon name="help" size={26} /></button>
    </header>
  );
}
