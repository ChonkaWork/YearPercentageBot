// The scripted solution (docs/PLAN.md 10.3): `nextStep(view)` is the next intent my side can do now, written from the view only.
// It hard-codes what the players would work out between them (the order, the hour, the codes, the answers). It lives in the solo chunk
// and in tests; the debug API loads it with `await import()`, so an online bundle without ?debug never requests it.
import type { GameView, Intent } from '../shared/types.ts';

/** Rosette places in pressing order (case.json `clock.order`). */
export const SOLUTION_ORDER = [3, 0, 2, 1];
export const SOLUTION_TARGET = { h: 4, m: 10 };
/** The three ciphered numbers, then the true number from the prescription book. */
export const SOLUTION_CODES = ['1408', '2175', '2693', '1187'];
export const SOLUTION_ITEM = 'heart';
export const SOLUTION_ANSWERS: Record<string, string> = { who: 'doctor', when: 'w3', how: 'drops', source: 'amp', why: 'expose' };

/** Order: ready; past: any `hands`; both: open everything available; past and present: the four rosettes; past: stash heart; present: lab;
 *  past: hands 4:10; present: index x 4; both: final; present: the five answers; both: lock. */
export function nextStep(v: GameView): Intent | null {
  const past = v.side === 'past';
  if (v.phase === 'brief') return v.ready[v.seat] ? null : { t: 'ready', on: true };
  if (v.phase === 'play') {
    const c = v.clock;
    if (!v.synced) return past ? { t: 'hands', h: c.hands.h === 2 ? 3 : 2, m: 15 } : null;
    if (v.available.length > 0) return { t: 'open', node: v.available[0].id };
    if (c.drawer === 'locked') return { t: 'rosette', i: SOLUTION_ORDER[c.pressed] };
    if (past) {
      if (v.canStash && c.drawerItem?.id !== SOLUTION_ITEM && v.tray) return { t: 'stash', item: SOLUTION_ITEM };
      if (c.hands.h !== SOLUTION_TARGET.h || c.hands.m !== SOLUTION_TARGET.m) return { t: 'hands', ...SOLUTION_TARGET };
    } else {
      if (v.lab?.canSend) return { t: 'lab' };
      const code = SOLUTION_CODES.find((x) => !v.index?.found.includes(x) && !v.index?.tried.includes(x));
      if (code && v.index) return { t: 'index', code };
    }
    // the present waits for the laboratory and the letter, so that nothing is left unread when the past votes
    if (!past && (!v.lab?.done.includes(SOLUTION_ITEM) || c.bFlap !== 'open')) return null;
    return v.finalVote[v.seat] ? null : { t: 'final', on: true };
  }
  if (v.phase === 'final') {
    const qs = v.questions ?? [];
    if (!past) {
      const q = qs.find((x) => v.answers[x.id] !== SOLUTION_ANSWERS[x.id]);
      if (q) return { t: 'answer', q: q.id, option: SOLUTION_ANSWERS[q.id] };
    }
    const all = qs.length > 0 && qs.every((x) => v.answers[x.id] === SOLUTION_ANSWERS[x.id]);
    return all && !v.locked[v.seat] ? { t: 'lock', on: true } : null;
  }
  return null;
}
