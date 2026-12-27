import { describe, expect, it } from 'vitest';
import { RULES, taskOf } from '../content/cards';
import { UK } from '../content/theme/uk';
import { must, scene } from '../engine/testkit';
import { viewFor } from '../engine/view';
import type { GameState, Seat, TurnIntent } from '../shared/types';
import { idleSel, intentOf, pipsOf, previewOf, stillLegal, tapCard, tapGuest, tapRole, tapTask, type Tap } from './pick';
import { playGame, SEEDS } from './testGames';

const view = (s: GameState, seat: Seat = 0) => viewFor(RULES, s, seat);
const sel = (t: Tap) => { if (!('sel' in t)) throw new Error(JSON.stringify(t)); return t.sel; };

// two boat people and a weaver at my fire, two boat people and a weaver on the path: «Нове вітрило» becomes possible
const jobScene = () => scene({ row: ['p01', 'p15', 'p28', 'p02'], mine: ['p03', 'p04', 'p16'], tasks: ['t10', 't01', 't15'] });

describe('taps', () => {
  it('a person picks their craft with the best job; the same tap clears it', () => {
    const v = view(jobScene());
    const a = sel(tapCard(RULES, v, null, 'p01'))!;
    expect(a).toEqual({ kind: 'call', role: 'r1', task: 't01' });
    expect(previewOf(RULES, v, a)!.come).toEqual(['p01', 'p02']);
    expect(sel(tapCard(RULES, v, a, 'p02'))).toBeNull();
    expect(sel(tapRole(RULES, v, a, 'r1'))).toBeNull();
  });
  it('another craft moves the pick', () => {
    const v = view(jobScene());
    const a = sel(tapCard(RULES, v, null, 'p01'));
    expect(sel(tapCard(RULES, v, a, 'p15'))).toEqual({ kind: 'call', role: 'r2', task: 't10' });
  });
  it('refusals', () => {
    const v = view(jobScene());
    expect(tapRole(RULES, v, null, 'r5')).toEqual({ why: 'Вогнярі: на стежці нікого.' });
    expect(tapRole(RULES, view(jobScene(), 1), null, 'r1')).toEqual({ why: UK.whyNotYourTurn });
    expect(tapCard(RULES, view(jobScene(), 1), null, 'p01')).toEqual({ why: UK.whyNotYourTurn });
    expect(tapCard(RULES, view(scene({ row: ['l1', 'p01'] })), null, 'l1')).toEqual({ why: UK.whyNoGuest });
    expect(sel(tapCard(RULES, v, null, 'p60'))).toBeNull();
  });
  it('the cake: take it, choose a guest, drop', () => {
    const v = view(scene({ row: ['l1', 'p01'], theirs: ['p15', 'p28', 'p16'] }));
    const taken = sel(tapCard(RULES, v, null, 'l1'))!;
    expect(taken).toEqual({ kind: 'lure', role: null, task: null });
    expect(intentOf(taken)).toBeNull();
    expect(previewOf(RULES, v, taken)).toBeNull();
    expect(stillLegal(RULES, v, taken)).toBe(true);
    expect(tapGuest(RULES, v, taken, 'r5')).toEqual({ why: UK.whyNotOver });
    const guest = sel(tapGuest(RULES, v, taken, 'r2'))!;
    expect(previewOf(RULES, v, guest)!.come).toEqual(['p16']);
    expect(sel(tapGuest(RULES, v, guest, 'r2'))).toEqual(taken);
    expect(sel(tapCard(RULES, v, guest, 'l1'))).toBeNull();
  });
  it('a job: dropped, chosen again, switched; the sheet when it cannot be done', () => {
    const v = view(jobScene());
    const a = sel(tapRole(RULES, v, null, 'r1'))!;
    const dropped = sel(tapTask(RULES, v, a, 't01'))!;
    expect(dropped.task).toBeNull();
    expect(sel(tapTask(RULES, v, dropped, 't01'))!.task).toBe('t01');
    expect(tapTask(RULES, v, a, 't15')).toEqual({ open: 't15' });
    expect(tapTask(RULES, v, null, 't01')).toEqual({ open: 't01' });
    const two = view(scene({ row: ['p05', 'p06'], mine: ['p03', 'p16', 'p17'], tasks: ['t01', 't10', 't15'] }));
    const b = sel(tapRole(RULES, two, null, 'r1'))!;
    expect(previewOf(RULES, two, b)!.possible).toEqual(['t10', 't01']);
    expect(b.task).toBe('t10');
    expect(sel(tapTask(RULES, two, b, 't01'))!.task).toBe('t01');
  });
  it('a forced pass stands by itself, with the best job', () => {
    const s = scene({ row: [], mine: ['p01', 'p02', 'p15'], deckLeft: 0, tasks: ['t01', 't15', 't14'] });
    const v = view(s);
    const idle = idleSel(RULES, v)!;
    expect(idle).toEqual({ kind: 'pass', role: null, task: 't01' });
    expect(intentOf(idle)).toEqual({ t: 'pass', task: 't01' });
    expect(sel(tapTask(RULES, v, idle, 't01'))!.task).toBeNull();
    expect(idleSel(RULES, view(jobScene()))).toBeNull();
    expect(idleSel(RULES, view(s, 1))).toBeNull();
  });
  it('stillLegal drops a pick that the new view does not allow', () => {
    const s = jobScene();
    const a = sel(tapRole(RULES, view(s), null, 'r1'))!;
    expect(stillLegal(RULES, view(s), a)).toBe(true);
    expect(stillLegal(RULES, view(s, 1), a)).toBe(false);
    const after = must({ ...s, turn: 0 }, 0, intentOf(a) as TurnIntent);
    expect(stillLegal(RULES, view(after), a)).toBe(false);
    expect(stillLegal(RULES, view(s), { ...a, task: 't15' })).toBe(false);
  });
  it('pips: solid as many as I hold', () => {
    const p = pipsOf(taskOf('t10'), ['p01', 'p15', 'p16', 'p17']);
    expect(p.crew).toEqual(['r1', 'r1', 'r2', 'r2']);
    expect(p.have).toEqual([true, false, true, true]);
  });
});

describe('along whole games', () => {
  it('the preview is what the log says happened', () => {
    let moves = 0;
    for (const seed of SEEDS) {
      for (const m of playGame(seed)) {
        const i = m.intent;
        if (i.t !== 'call' && i.t !== 'lure' && i.t !== 'pass') continue;
        const v = view(m.before, m.seat);
        const p = previewOf(RULES, v, { kind: i.t, role: i.t === 'pass' ? null : i.role, task: i.task })!;
        const log = m.after.log.filter((e) => e.seq > m.before.seq && e.seat === m.seat);
        const call = log.find((e) => e.k === 'call');
        const lure = log.find((e) => e.k === 'lure');
        expect(call?.k === 'call' ? call.cards : lure?.k === 'lure' ? [lure.card] : []).toEqual(p.come);
        const task = log.find((e) => e.k === 'task');
        expect(task?.k === 'task' ? task.crew : []).toEqual(p.crew);
        const back = log.find((e) => e.k === 'back');
        expect(back?.k === 'back' ? back.cards : []).toEqual(p.back);
        moves += 1;
      }
    }
    expect(moves).toBeGreaterThan(600);
  });
});
