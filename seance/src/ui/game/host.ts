// The one seam between the game screens and the shell: the snapshot, sending an intent, the hot-seat seat, the how-to.
import { reducedMotion, vibrate } from '../../platform';
import { send, setSeat as hostSetSeat } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import type { Snapshot } from '../../shared/session';
import type { Intent, Seat } from '../../shared/types';

export const useSnap = (): Snapshot => useApp((s) => s.snap);
export const sendIntent = (i: Intent): void => send(i);
export const setSeat = (s: Seat): void => hostSetSeat(s);
export const openHowTo = (): void => useApp.getState().openShellSheet('howto');
export const buzz = (p: number | number[]): void => vibrate(p);
export const reduced = (): boolean => reducedMotion();
