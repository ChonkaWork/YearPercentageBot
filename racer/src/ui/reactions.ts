// View model of the co-op reaction row (HUD chip menu). Pure and clock-free: callers pass `now` in ms.
import { REACTION_COUNT } from '../shared/reactions';

export const ROW_AUTOCLOSE_MS = 3000;
export const SHAKE_MS = 360;

export class ReactionRow {
  open = false;
  private since = 0;

  /** Tap on the chip: opens a closed row, closes an open one. */
  toggle(now: number): void {
    if (this.open) this.open = false;
    else {
      this.open = true;
      this.since = now;
    }
  }
  close(): void {
    this.open = false;
  }
  /** Remaining ms before the row closes itself (0 when closed or expired). */
  remaining(now: number): number {
    return this.open ? Math.max(0, ROW_AUTOCLOSE_MS - (now - this.since)) : 0;
  }
  /** Closes the row once it has been open for ROW_AUTOCLOSE_MS. Returns true when the state changed. */
  tick(now: number): boolean {
    if (this.open && now - this.since >= ROW_AUTOCLOSE_MS) {
      this.open = false;
      return true;
    }
    return false;
  }
  /**
   * A button was tapped: `send` returns false when the session ignored it (rate limit). Sent closes the row;
   * a limited tap leaves it open for a shake. Taps on a closed row or with a bad kind do nothing.
   */
  choose(kind: number, send: (kind: number) => boolean): 'sent' | 'limited' | 'ignored' {
    if (!this.open || !Number.isInteger(kind) || kind < 0 || kind >= REACTION_COUNT) return 'ignored';
    if (send(kind)) {
      this.open = false;
      return 'sent';
    }
    return 'limited';
  }
}

/** Keyboard: H honks, 1..4 are the reactions. Anything else is null. */
export function reactionForKey(code: string): number | null {
  if (code === 'KeyH') return 0;
  const m = /^(?:Digit|Numpad)([1-4])$/.exec(code);
  return m ? Number(m[1]) : null;
}
