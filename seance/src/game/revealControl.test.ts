import { afterEach, describe, expect, it } from 'vitest';
import { RULES } from '../content/features.ts';
import { chooseDream } from '../ai/ghostBot.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { viewFor } from '../engine/view.ts';
import { rng } from '../shared/rng.ts';
import { useGameUi } from './gameUi.ts';
import { revealBusy, revealControl } from './revealControl.ts';

type Job = { at: number; fn: () => void };
function fakeTimer() {
  let now = 0; const jobs: Job[] = [];
  return {
    timer: { set: (fn: () => void, ms: number) => { const j = { at: now + ms, fn }; jobs.push(j); return j; }, clear: (t: unknown) => { const i = jobs.indexOf(t as Job); if (i >= 0) jobs.splice(i, 1); } },
    advance(ms: number) { now += ms; for (const j of jobs.filter((x) => x.at <= now).sort((a, b) => a.at - b.at)) { jobs.splice(jobs.indexOf(j), 1); j.fn(); } },
  };
}

afterEach(() => { revealControl.stop(); revealControl.useTimer(null); useGameUi.getState().reset(); });

describe('revealControl', () => {
  it('stays busy from the unseen pick until the timeline ends; a tap skips', () => {
    const ft = fakeTimer(); revealControl.useTimer(ft.timer);
    let s = newGame(RULES, 11, { now: 0, ghost: 0 });
    const v0 = viewFor(RULES, s, 1);
    expect(revealControl.observe(v0, false)).toBeNull();            // the first view only marks what is seen
    s = (applyIntent(RULES, s, 0, chooseDream(viewFor(RULES, s, 0), 'kind', rng(1)), 0) as { state: typeof s }).state;
    const v1 = viewFor(RULES, s, 1);
    expect(revealBusy(v1)).toBe(false);
    const r = viewFor(RULES, s, 0).rounds[0];
    s = (applyIntent(RULES, s, 1, { t: 'pick', card: r.target as number }, 0) as { state: typeof s }).state;
    const v2 = viewFor(RULES, s, 1);
    expect(revealBusy(v2)).toBe(true);                               // before the effect has even run
    revealControl.observe(v1, false);
    const plan = revealControl.observe(v2, false);
    expect(plan?.hit).toBe(true);
    expect(useGameUi.getState().reveal?.stage).toBe('lift');
    ft.advance(900); expect(useGameUi.getState().reveal?.stage).toBe('verdict');
    ft.advance(1500); expect(useGameUi.getState().reveal?.stage).toBe('settle');
    expect(revealBusy(v2)).toBe(true);
    ft.advance(800); expect(useGameUi.getState().reveal).toBeNull(); expect(revealBusy(v2)).toBe(false);
    revealControl.observe(v2, false);                                // nothing replays
    expect(useGameUi.getState().reveal).toBeNull();
  });
  it('skip ends the reveal at once', () => {
    const ft = fakeTimer(); revealControl.useTimer(ft.timer);
    let s = newGame(RULES, 3, { now: 0, ghost: 0 });
    revealControl.observe(viewFor(RULES, s, 1), false);
    s = (applyIntent(RULES, s, 0, chooseDream(viewFor(RULES, s, 0), 'kind', rng(1)), 0) as { state: typeof s }).state;
    const r = viewFor(RULES, s, 0).rounds[0];
    s = (applyIntent(RULES, s, 1, { t: 'pick', card: r.cards.map((_, i) => i).find((i) => i !== r.target) as number }, 0) as { state: typeof s }).state;
    revealControl.observe(viewFor(RULES, s, 1), false);
    expect(useGameUi.getState().reveal).not.toBeNull();
    revealControl.skip();
    expect(useGameUi.getState().reveal).toBeNull();
  });
});
