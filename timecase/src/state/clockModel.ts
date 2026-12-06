// The ClockModel (docs/PLAN.md 5.1) a screen passes to <ClockHost> / <Clock3D>: the clock of the view plus the local ui state.
import type { ClockModel } from '../clock/api';
import type { GameView } from '../shared/types';
import type { UiState } from './store';

export function clockModelOf(v: GameView, ui: UiState['clock']): ClockModel {
  const c = v.clock;
  return {
    side: c.side,
    hands: c.hands,
    preview: c.side === 'past' ? ui.preview : null,
    signs: c.signs,
    rosettes: c.rosettes,
    pressed: c.pressed,
    drawer: c.drawer,
    drawerOpen: ui.drawerOpen && c.drawer === 'unlocked',
    drawerItem: c.drawerItem?.id ?? null,
    keyInDrawer: c.keyInDrawer,
    backOpen: c.side === 'present' && ui.backOpen,
    bFlap: c.bFlap,
    tilted: c.side === 'present' && ui.tilted,
    inscriptions: c.inscriptions,
  };
}
