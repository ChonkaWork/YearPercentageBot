// WS9: screens, HUD and visual identity. `AppShell` and `Hud` keep the signatures from PLAN 2.3.
import { lazy, Suspense, type ReactNode } from 'react';
import type { CoopSession } from '../net/session';
import { Shell } from './Shell';

// The dev host (fixtures for 6 regions / 18 tracks, fake sessions) is only compiled in when the
// build sets VITE_UIDEV=1. In a normal build this constant is false and the import is dropped.
const UIDEV = import.meta.env.VITE_UIDEV === '1';
const DevHost = UIDEV ? lazy(() => import('./dev/DevHost').then((m) => ({ default: m.DevHost }))) : null;

export function AppShell(props: { session: CoopSession; raceSlot: ReactNode }): JSX.Element {
  if (DevHost && typeof location !== 'undefined' && new URLSearchParams(location.search).has('uidev')) {
    return (
      <Suspense fallback={null}>
        <DevHost />
      </Suspense>
    );
  }
  return <Shell session={props.session} raceSlot={props.raceSlot} />;
}

export { Hud } from './hud/Hud';
export { PauseMenu, type PauseMenuProps } from './screens/PauseMenu';
export { formatTime, formatClock, formatGap, formatPlace } from './format';
