// STUB (step 0). WS-B replaces this file (docs/PLAN.md 5.7): taps on parts, the hands sheet, the drawer sheet, the door, the tilt.
// Contract: `<ClockTab v={view} />`, rendered by src/ui/slots.ts for the 'clock' tab. It renders its own sheets from `useApp(s => s.sheet)` ('hands' | 'drawer').
import type { ReactElement } from 'react';
import { ClockHost } from '../../clock/ClockHost';
import type { PartId } from '../../clock/api';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { clockModelOf } from '../../state/clockModel';
import { useApp } from '../../state/store';

const PART_AT: Partial<Record<PartId, string>> = { dial: 'part:dial', backdoor: 'part:backdoor', drawer: 'part:drawer', bflap: 'part:bflap', letter: 'part:letter', under: 'part:under', plate: 'part:backdoor' };

export function ClockTab({ v }: { v: GameView }): ReactElement {
  const ui = useApp((s) => s.clock);
  const showNode = useApp((s) => s.showNode);
  const onTap = (part: PartId): void => {
    if (part.startsWith('rosette')) { send({ t: 'rosette', i: Number(part.slice(7)) }); return; }
    const at = PART_AT[part];
    const id = [...v.available, ...v.opened].find((n) => n.at === at)?.id;
    if (id) showNode(id);
  };
  return (
    <div data-testid="tab-clock-content">
      <ClockHost model={clockModelOf(v, ui)} reducedMotion={false} onTap={onTap} />
    </div>
  );
}
