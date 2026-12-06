// The Clock tab (docs/PLAN.md 5.7): the clock, the dots of the rosette presses, and the sheets that belong to it (hands, drawer).
// Contract: `<ClockTab v={view} />`, rendered by src/ui/slots.ts for the 'clock' tab. It renders its own sheets from `useApp(s => s.sheet)`.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ClockHost } from '../../clock/ClockHost';
import type { ClockHandle, PartId } from '../../clock/api';
import { forgetHands } from '../../clock/memory';
import { fmt, UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { clockModelOf } from '../../state/clockModel';
import { useApp } from '../../state/store';
import { DrawerSheet } from './DrawerSheet';
import { HandsSheet } from './HandsSheet';
import { useReducedMotion } from './useReducedMotion';

const PART_AT: Partial<Record<PartId, string>> = { dial: 'part:dial', backdoor: 'part:backdoor', plate: 'part:backdoor', drawer: 'part:drawer', bflap: 'part:bflap', letter: 'part:letter', under: 'part:under' };

/** The node of this side that sits at a part of the clock: an available one first (it is the first look), else an opened one. */
function nodeAt(v: GameView, at: string): { id: string; fresh: boolean } | null {
  const a = v.available.find((n) => n.at === at);
  if (a) return { id: a.id, fresh: true };
  const o = v.opened.find((n) => n.at === at);
  return o ? { id: o.id, fresh: false } : null;
}

export function ClockTab({ v }: { v: GameView }): ReactElement {
  const ui = useApp((s) => s.clock);
  const sheet = useApp((s) => s.sheet);
  const showNode = useApp((s) => s.showNode);
  const openSheet = useApp((s) => s.openSheet);
  const setClockUi = useApp((s) => s.setClockUi);
  const pushToast = useApp((s) => s.pushToast);
  const reduced = useReducedMotion();
  const [kind, setKind] = useState<'3d' | 'flat' | null>(null);
  const onHandle = useCallback((h: ClockHandle | null) => setKind(h?.kind ?? null), []);
  const c = v.clock;
  const past = c.side === 'past';

  // a new game starts with the hands where they are: nothing to animate from
  useEffect(() => { if (!v.synced) forgetHands(); }, [v.synced]);

  // the drawer slides out by itself when its fourth rosette is right
  const was = useRef(c.drawer);
  useEffect(() => {
    if (was.current === 'locked' && c.drawer === 'unlocked') setClockUi({ drawerOpen: true });
    was.current = c.drawer;
  }, [c.drawer, setClockUi]);
  // a drawer that is locked again (a new game) or a back door of the other side is never left open
  useEffect(() => { if (c.drawer === 'locked' && ui.drawerOpen) setClockUi({ drawerOpen: false }); }, [c.drawer, ui.drawerOpen, setClockUi]);

  const onTap = (part: PartId): void => {
    if (part.startsWith('rosette')) {
      const first = nodeAt(v, 'part:rosettes');
      // the first tap reads the card on the plinth; every later one is a press
      if (first?.fresh) showNode(first.id);
      else send({ t: 'rosette', i: Number(part.slice(7)) });
      return;
    }
    switch (part) {
      case 'dial': {
        const n = nodeAt(v, 'part:dial');
        if (past && n && !n.fresh) { openSheet({ k: 'hands' }); return; }
        if (n) showNode(n.id);
        if (!past) pushToast(UK.handsStuck);
        else if (!n) openSheet({ k: 'hands' });
        return;
      }
      case 'drawer': {
        if (c.drawer === 'locked') { pushToast(UK.drawerLocked); return; }
        setClockUi({ drawerOpen: true });
        openSheet({ k: 'drawer' });
        const n = nodeAt(v, 'part:drawer');
        if (n?.fresh) showNode(n.id);
        return;
      }
      case 'backdoor': {
        const n = nodeAt(v, 'part:backdoor');
        if (past) { if (n) showNode(n.id); else pushToast(UK.backLockedPast); return; }
        setClockUi({ backOpen: !ui.backOpen });
        if (!ui.backOpen && n?.fresh) showNode(n.id);
        return;
      }
      default: {
        const at = PART_AT[part];
        const n = at ? nodeAt(v, at) : null;
        if (n) showNode(n.id);
      }
    }
  };

  const model = useMemo(() => clockModelOf(v, ui), [v, ui]);
  const dots = [0, 1, 2, 3];
  return (
    <div className="clock-tab" data-testid="clock-tab" data-side={c.side}>
      <div className="clock-tab-stage">
        <ClockHost model={model} reducedMotion={reduced} onTap={onTap} onHandle={onHandle} />
      </div>
      <div className="rosette-dots" data-testid="rosette-dots" data-pressed={c.pressed} aria-label={fmt(UK.rosettePressed, { n: c.pressed })}>
        {dots.map((i) => <span key={i} className={'dot' + (i < c.pressed ? ' on' : '')} data-testid={`rosette-dot-${i}`} />)}
        {c.pressed > 0 ? <span className="rosette-count">{fmt(UK.rosettePressed, { n: c.pressed })}</span> : null}
      </div>
      {kind === '3d' ? <p className="clock-hint">{UK.clockHint}</p> : null}
      {sheet?.k === 'hands' && past ? <HandsSheet v={v} /> : null}
      {sheet?.k === 'drawer' ? <DrawerSheet v={v} /> : null}
    </div>
  );
}
