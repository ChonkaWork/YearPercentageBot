import { describe, expect, it } from 'vitest';
import { chooseIntent, chooseToss } from '../ai/bot.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import type { Shown, Step } from '../engine/replay.ts';
import { ALL_OPEN } from '../content/nights.ts';
import { begin, must, playing, scene } from '../engine/testkit.ts';
import { viewFor } from '../engine/view.ts';
import type { GameState, GameView, NightNo, Seat } from '../shared/types.ts';
import { actorOf, applySteps, catchUp, DOZE_MS, isMove, MAX_WAITING, onStage, playbackOf, shownOf, skipAll, timeline } from './playback.ts';

const PACE = { own: false, slow: false, still: false };
/** Every state of a night the partner plays with itself. */
function night(n: NightNo, seed: number): GameState[] {
  let s = begin(newGame(seed, { campaign: ALL_OPEN, night: n, level: 'normal', who: ['stefa', 'maryana'] }));
  const all = [s];
  for (let i = 0; i < 1500 && s.phase === 'play'; i++) {
    const mate: Seat = s.turn === 0 ? 1 : 0;
    const toss = s.tossed ? null : chooseToss(viewFor(s, mate));
    const r = toss ? applyIntent(s, mate, toss, 0) : null;
    s = r?.ok ? r.state : must(s, s.turn, chooseIntent(viewFor(s, s.turn)));
    all.push(s);
  }
  return all;
}
/** What the table draws, without what only the newest view knows. */
const table = (t: Shown): unknown => ({
  turn: t.turn, turnNo: t.turnNo, pool: t.pool, roam: t.roam, order: t.order, open: t.store.open,
  halls: Object.entries(t.halls).map(([h, x]) => [h, x.mess, x.awake, x.asleep, x.back]),
  people: t.players.map((p) => [p.hand.map((c) => c.u), p.deck.length, p.discard.length, p.aides.map((c) => c.u), p.pep, p.gift]),
});
const heads = (q: readonly Step[] | null): string[] => (q ?? []).map((s) => s.head.k);
const end = (s: GameState): GameState => must(s, s.turn, { t: 'end' });

describe('the playback (docs/PLAN.md 6)', () => {
  it('ends on the new view, move by move and in big jumps, over 20 nights', () => {
    const nights = new Set<number>();
    for (let i = 0; i < 20; i++) {
      const states = night(((i % 6) + 1) as NightNo, 100 + i);
      const you = (i % 2) as Seat; const views = states.map((s) => viewFor(s, you));
      expect(states[states.length - 1].phase, `night ${i}`).not.toBe('play');
      nights.add(states[0].setup.night);
      for (let k = 1; k < views.length; k++) {
        const q = playbackOf(views[k - 1], views[k]);
        expect(q, `night ${i}, move ${k}`).not.toBeNull();
        expect(table(applySteps(shownOf(views[k - 1]), q!)), `night ${i}, move ${k}`).toEqual(table(shownOf(views[k])));
      }
      for (let k = 7; k < views.length; k += 7) {
        const q = playbackOf(views[k - 7], views[k]);
        if (q) expect(table(applySteps(shownOf(views[k - 7]), q))).toEqual(table(shownOf(views[k])));
      }
    }
    expect([...nights].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('shows a new table at once when there is nothing to tell it from: a reload, another night, a gap in the log', () => {
    const a = viewFor(scene({ hands: [['mop'], []] }), 0);
    expect(playbackOf(null, a)).toBeNull();
    const other = viewFor(newGame(99), 0);
    expect(playbackOf({ ...a, seq: 5 }, { ...other, seq: 2 })).toBeNull();
    const far = night(1, 3); const last = viewFor(far[far.length - 1], 0);
    expect(playbackOf({ ...viewFor(far[1], 0) }, { ...last, log: last.log.slice(-3) })).toBeNull();
  });

  it('says who does it, whether it blocks the taps, and what stands on the stage', () => {
    const s = scene({ night: 6, who: ['stefa', 'hnat'], awake: { nature: ['boar', 0] }, roam: ['nature', 0], hands: [['mop'], ['mop']], aides: [[], ['record']], knack: false });
    const q = playbackOf(viewFor(s, 0), viewFor(end(s), 0))!;
    expect(heads(q)).toEqual(['end', 'turn', 'event', 'act', 'walk', 'knack', 'aide']);
    expect(q.filter(isMove)).toEqual([]);
    expect(q.filter(onStage).map((x) => x.head.k)).toEqual(['event', 'act', 'walk', 'knack', 'aide']);
    const t = must(s, 1, { ...playing(s, 1, 'mop'), t: 'toss' } as never);
    const [toss] = playbackOf(viewFor(s, 0), viewFor(t, 0))!;
    expect([toss.head.k, actorOf(toss), isMove(toss), onStage(toss)]).toEqual(['toss', 1, true, false]);
  });

  it('puts a gift on the stage, because a counter that is not at zero needs a reason', () => {
    let s = scene({ night: 5, hands: [['sandwich'], []] });
    s = must(s, 0, { t: 'playAll' });
    const q = playbackOf(viewFor(s, 1), viewFor(end(s), 1))!;
    const turn = q.find((x) => x.head.k === 'turn')!;
    expect(onStage(turn)).toBe(true);
    expect(onStage(playbackOf(viewFor(scene(), 0), viewFor(end(scene()), 0))!.find((x) => x.head.k === 'turn')!)).toBe(false);
  });
});

describe('the time of a step', () => {
  const s = scene({ night: 4, mess: [2, 2, 2], awake: { nature: ['boar', 0] }, events: ['yawn'], pep: [5, 1] });
  const q = playbackOf(viewFor(s, 0), viewFor(end(s), 0))!;
  const event = q.find((x) => x.head.k === 'event')!; const act = q.find((x) => x.head.k === 'act')!;
  it('shows every entry inside the step, in order', () => {
    for (const step of q) for (const p of [PACE, { ...PACE, slow: true }, { ...PACE, own: true }, { ...PACE, still: true }]) {
      const { ms, moments } = timeline(step, p);
      expect(moments).toHaveLength(1 + step.then.length);
      moments.forEach((m, i) => { expect(m.land).toBeGreaterThanOrEqual(m.t); expect(m.land).toBeLessThanOrEqual(ms); if (i > 0) expect(m.t).toBeGreaterThanOrEqual(moments[i - 1].t); });
    }
  });
  it('is longer in the first danger phases of a phone, and when somebody dozes off', () => {
    expect(timeline(act, { ...PACE, slow: true }).ms).toBeGreaterThan(timeline(act, PACE).ms * 1.3);
    expect(event.then.some((e) => e.k === 'doze')).toBe(true);
    expect(timeline(event, PACE).ms).toBeGreaterThanOrEqual(1900 + DOZE_MS);
  });
  it('is short for my own moves, but an exhibit that goes back is always celebrated', () => {
    const a = scene({ awake: { nature: ['boar', 0] }, hands: [['mop'], []], pool: { str: 4 } });
    const play = playbackOf(viewFor(a, 0), viewFor(must(a, 0, { t: 'playAll' }), 0))![0];
    expect(timeline(play, { ...PACE, own: true }).ms).toBeLessThan(timeline(play, PACE).ms);
    expect(timeline(play, { ...PACE, own: true }).ms).toBeLessThanOrEqual(400);
    const calm = playbackOf(viewFor(a, 0), viewFor(must(a, 0, { t: 'calm', at: 'nature' }), 0))![0];
    expect(calm.then.some((e) => e.k === 'back')).toBe(true);
    expect(timeline(calm, { ...PACE, own: true }).ms).toBeGreaterThanOrEqual(1300);
  });
});

describe('a lost night waits', () => {
  const s = scene({ mess: [9, 0, 0], awake: { nature: ['boar', 0] }, events: ['hush'] });
  const before = viewFor(s, 0); const after = viewFor(end(s), 0);
  const q = playbackOf(before, after)!;
  it('as a step of its own after the one that did it', () => {
    expect(after.phase).toBe('lost');
    expect(heads(q).slice(-2)).toEqual(['act', 'lost']);
  });
  it('also behind «Далі»', () => {
    const r = skipAll(shownOf(before), q);
    expect(heads(r.queue)).toEqual(['lost']);
    expect(r.shown.halls.nature.mess).toBe(10);
  });
  it('while «Далі» clears every other queue', () => {
    const a = scene({ awake: { nature: ['boar', 0] } }); const b = end(a);
    const r = skipAll(shownOf(viewFor(a, 0)), playbackOf(viewFor(a, 0), viewFor(b, 0))!);
    expect(r.queue).toEqual([]);
    expect(table(r.shown)).toEqual(table(shownOf(viewFor(b, 0))));
  });
});

describe('a phone that slept', () => {
  it('sees the last turn, and the rest at once', () => {
    let s = begin(newGame(4, { campaign: ALL_OPEN, night: 6, who: ['stefa', 'hnat'] }));
    const from: GameView = viewFor(s, 0); let shown = shownOf(from); let q: Step[] = [];
    for (let i = 0; i < 6 && s.phase === 'play'; i++) { const n = end(s); q = [...q, ...playbackOf(viewFor(s, 0), viewFor(n, 0))!]; s = n; }
    const size = (x: Step[]): number => x.reduce((n, y) => n + 1 + y.then.length, 0);
    expect(size(q)).toBeGreaterThan(MAX_WAITING);
    const c = catchUp(shown, q);
    expect(size(c.queue)).toBeLessThanOrEqual(MAX_WAITING);
    expect(c.queue[0].head.k).toBe('turn');
    shown = applySteps(c.shown, c.queue);
    expect(table(shown)).toEqual(table(shownOf(viewFor(s, 0))));
    const few = q.slice(0, 2); expect(catchUp(shownOf(from), few).queue).toBe(few);
  });
});
