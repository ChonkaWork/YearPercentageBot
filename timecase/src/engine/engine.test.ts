import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case.ts';
import type { GameState, Intent, IntentError, Seat } from '../shared/types.ts';
import { applyIntent, flagsOf, holds, newGame } from './engine.ts';
import { run, scriptedDone, scriptedSteps } from './testkit.ts';

const T = 1_000_000;
const ORDER = CASE.clock.order;
const ok = (s: GameState, seat: Seat, intent: Intent) => {
  const r = applyIntent(CASE, s, seat, intent, T);
  if (!r.ok) throw new Error(`rejected: ${r.error}`);
  return r;
};
const next = (s: GameState, seat: Seat, intent: Intent): GameState => ok(s, seat, intent).state;
const err = (s: GameState, seat: Seat, intent: Intent): IntentError | null => {
  const r = applyIntent(CASE, s, seat, intent, T);
  return r.ok ? null : r.error;
};
/** Seat 0 is the past, seat 1 the present. */
const started = (): GameState => run(CASE, newGame(CASE), [{ seat: 0, intent: { t: 'ready', on: true } }, { seat: 1, intent: { t: 'ready', on: true } }]);
const synced = (): GameState => next(started(), 0, { t: 'hands', h: 2, m: 15 });
const press = (s: GameState, seat: Seat, seq: number[]): GameState => seq.reduce((st, i) => next(st, seat, { t: 'rosette', i }), s);
const drawers = (): GameState => press(press(synced(), 0, ORDER), 1, ORDER);

describe('setup', () => {
  it('newGame is a brief with the clock at the start and nothing opened', () => {
    const s = newGame(CASE);
    expect(s.phase).toBe('brief');
    expect(s.sides).toEqual(['past', 'present']);
    expect(s.hands).toEqual(CASE.clock.start);
    expect(s.synced).toBe(false);
    expect(s.opened).toEqual([]);
    expect(Object.keys(s.marks)).toEqual(CASE.suspects.map((x) => x.id));
    expect(Object.values(s.answers).every((a) => a === null)).toBe(true);
  });

  it('swap reverses the sides and clears the ready flags; only in brief', () => {
    let s = next(newGame(CASE), 0, { t: 'ready', on: true });
    expect(s.ready).toEqual([true, false]);
    s = next(s, 1, { t: 'swap' });
    expect(s.sides).toEqual(['present', 'past']);
    expect(s.ready).toEqual([false, false]);
    expect(err(started(), 0, { t: 'swap' })).toBe('bad_phase');
  });

  it('both ready starts the game: phase play, startedAt, the two briefing nodes opened', () => {
    const s = started();
    expect(s.phase).toBe('play');
    expect(s.startedAt).toBe(T + 1000);
    expect(s.opened.map((o) => o.id).sort()).toEqual(['a_intro', 'p_intro']);
    expect(s.hands).toEqual(CASE.clock.start);
    expect(err(s, 0, { t: 'ready', on: false })).toBe('bad_phase');
  });

  it('ready can be taken back', () => {
    const s = next(next(newGame(CASE), 0, { t: 'ready', on: true }), 0, { t: 'ready', on: false });
    expect(s.ready).toEqual([false, false]);
  });

  it('intents of play are bad_phase in brief', () => {
    const s = newGame(CASE);
    for (const i of [{ t: 'open', node: 'p_dial' }, { t: 'hands', h: 3, m: 0 }, { t: 'rosette', i: 0 }, { t: 'stash', item: 'heart' }, { t: 'lab' },
      { t: 'index', code: '1408' }, { t: 'pin', node: 'p_dial', on: true }, { t: 'mark', suspect: 'marta', mark: 1 }, { t: 'hint' }, { t: 'final', on: true },
      { t: 'answer', q: 'who', option: 'doctor' }, { t: 'lock', on: true }, { t: 'again', on: true }] as Intent[]) {
      expect(err(s, 0, i), JSON.stringify(i)).toBe('bad_phase');
    }
  });

  it('every accepted intent increments seq, and the input is never mutated', () => {
    const s0 = started();
    const frozen = JSON.stringify(s0);
    const r = ok(s0, 0, { t: 'hands', h: 2, m: 15 });
    expect(JSON.stringify(s0)).toBe(frozen);
    expect(r.state.seq).toBe(s0.seq + 1);
    expect(r.state).not.toBe(s0);
    const steps = scriptedSteps(CASE);
    let s = newGame(CASE);
    for (const st of steps) {
      const before = s.seq;
      s = next(s, st.seat, st.intent);
      if (s.phase !== 'brief' || st.intent.t !== 'again') expect(s.seq).toBe(before + 1);
    }
  });

  it('an unknown intent type is rejected', () => {
    expect(err(started(), 0, { t: 'nope' } as unknown as Intent)).toBe('unknown');
  });
});

describe('flags and conditions', () => {
  it('flagsOf reflects the world', () => {
    let s = started();
    expect(flagsOf(s)).toEqual(new Set(['node:p_intro', 'node:a_intro']));
    s = drawers();
    s = next(s, 0, { t: 'stash', item: 'valer' });
    s = next(s, 1, { t: 'lab' });
    s = next(s, 1, { t: 'index', code: '1408' });
    const f = flagsOf(next(s, 0, { t: 'hands', ...CASE.clock.target }));
    for (const x of ['sync', 'drawer.past', 'drawer.present', 'b', 'stash:valer', 'lab:valer', 'idx:1408', 'node:p_intro']) expect(f.has(x), x).toBe(true);
  });

  it('holds: all, any, none, and a missing condition', () => {
    const f = new Set(['a', 'b']);
    expect(holds(undefined, f)).toBe(true);
    expect(holds(null, f)).toBe(true);
    expect(holds({ all: ['a', 'b'] }, f)).toBe(true);
    expect(holds({ all: ['a', 'c'] }, f)).toBe(false);
    expect(holds({ any: ['c', 'b'] }, f)).toBe(true);
    expect(holds({ any: ['c', 'd'] }, f)).toBe(false);
    expect(holds({ none: ['c'] }, f)).toBe(true);
    expect(holds({ none: ['a'] }, f)).toBe(false);
    expect(holds({ all: ['a'], any: ['b'], none: ['c'] }, f)).toBe(true);
  });
});

describe('open and sync gating', () => {
  it('before sync each side can open exactly its dial', () => {
    const s = started();
    for (const seat of [0, 1] as const) {
      const side = s.sides[seat];
      const free = CASE.nodes.filter((n) => n.side === side && !n.auto && !s.opened.some((o) => o.id === n.id) && holds(n.when, flagsOf(s)));
      expect(free.map((n) => n.id)).toEqual([side === 'past' ? 'p_dial' : 'a_dial']);
    }
    expect(err(s, 0, { t: 'open', node: 'p_rosettes' })).toBe('not_available');
    expect(err(s, 1, { t: 'open', node: 'a_blueprint' })).toBe('not_available');
    expect(err(s, 1, { t: 'rosette', i: 0 })).toBe('not_available');
    expect(err(s, 1, { t: 'index', code: '1408' })).toBe('not_available');
  });

  it('open: not_yours, already_open, unknown id, success moves it to opened in order', () => {
    let s = started();
    expect(err(s, 0, { t: 'open', node: 'a_dial' })).toBe('not_yours');
    expect(err(s, 0, { t: 'open', node: 'zzz' })).toBe('not_yours');
    s = next(s, 0, { t: 'open', node: 'p_dial' });
    expect(err(s, 0, { t: 'open', node: 'p_dial' })).toBe('already_open');
    expect(err(s, 0, { t: 'open', node: 'p_intro' })).toBe('already_open');
    const seqs = s.opened.map((o) => o.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    expect(s.opened.at(-1)).toEqual({ id: 'p_dial', seq: s.seq });
  });

  it('sides can be swapped: seat 0 as the present opens present nodes', () => {
    let s = next(newGame(CASE), 1, { t: 'swap' });
    s = run(CASE, s, [{ seat: 0, intent: { t: 'ready', on: true } }, { seat: 1, intent: { t: 'ready', on: true } }]);
    expect(err(s, 0, { t: 'open', node: 'a_dial' })).toBeNull();
    expect(err(s, 0, { t: 'hands', h: 3, m: 0 })).toBe('not_yours');
    expect(err(s, 1, { t: 'hands', h: 3, m: 0 })).toBeNull();
  });
});

describe('hands', () => {
  it('only the past, valid values, not the same', () => {
    const s = started();
    expect(err(s, 1, { t: 'hands', h: 3, m: 0 })).toBe('not_yours');
    for (const [h, m] of [[0, 0], [13, 0], [3, 7], [3, 60], [3, -5], [1.5, 0], [3, 2.5]]) expect(err(s, 0, { t: 'hands', h, m }), `${h}:${m}`).toBe('bad_value');
    expect(err(s, 0, { t: 'hands', ...CASE.clock.start })).toBe('same');
    expect(err(s, 0, { t: 'hands', h: 12, m: 55 })).toBeNull();
    expect(err(s, 0, { t: 'hands', h: 1, m: 0 })).toBeNull();
  });

  it('the first change syncs; a note only for the target', () => {
    const r = ok(started(), 0, { t: 'hands', h: 2, m: 15 });
    expect(r.state.synced).toBe(true);
    expect(r.state.hands).toEqual({ h: 2, m: 15 });
    expect(r.note).toBeUndefined();
    expect(r.state.bOpen).toBe(false);
  });

  it('the target opens B with a click, and B stays open for good', () => {
    let s = synced();
    const r = ok(s, 0, { t: 'hands', ...CASE.clock.target });
    expect(r.note).toEqual({ k: 'click' });
    s = r.state;
    expect(s.bOpen).toBe(true);
    s = next(s, 0, { t: 'hands', h: 9, m: 0 });
    expect(s.bOpen).toBe(true);
    const again = ok(s, 0, { t: 'hands', ...CASE.clock.target });
    expect(again.note).toBeUndefined();
    expect(again.state.bOpen).toBe(true);
  });

  it('the start hands as the first move are "same", also with the target as the first move', () => {
    const r = ok(started(), 0, { t: 'hands', ...CASE.clock.target });
    expect(r.state.synced && r.state.bOpen).toBe(true);
  });
});

describe('rosettes', () => {
  it('each side presses on its own clock; no feedback before the fourth; the right order unlocks only that side', () => {
    let s = synced();
    for (const i of [ORDER[0], ORDER[1], ORDER[2]]) {
      const r = ok(s, 0, { t: 'rosette', i });
      expect(r.note).toBeUndefined();
      s = r.state;
    }
    expect(s.rosettes.past).toHaveLength(3);
    expect(s.rosettes.present).toEqual([]);
    const r = ok(s, 0, { t: 'rosette', i: ORDER[3] });
    expect(r.note).toEqual({ k: 'drawer' });
    expect(r.state.drawer).toEqual({ past: true, present: false });
    expect(r.state.rosettes.past).toEqual([]);
    expect(r.state.wrongSeq).toBe(0);
  });

  it('a wrong sequence is noted on the fourth press, paid, and the buffer cleared; both sides share the count', () => {
    let s = synced();
    s = press(s, 0, [0, 1, 2]);
    const r = ok(s, 0, { t: 'rosette', i: 3 });
    expect(r.note).toEqual({ k: 'seq_wrong' });
    expect(r.state.wrongSeq).toBe(1);
    expect(r.state.rosettes.past).toEqual([]);
    expect(r.state.drawer.past).toBe(false);
    s = press(r.state, 1, [0, 1, 2, 3]);
    expect(s.wrongSeq).toBe(2);
  });

  it('bad index; presses after unlocking are already_done (only for that side)', () => {
    let s = synced();
    for (const i of [-1, 4, 1.5, NaN]) expect(err(s, 0, { t: 'rosette', i })).toBe('bad_value');
    s = press(s, 0, ORDER);
    expect(err(s, 0, { t: 'rosette', i: 0 })).toBe('already_done');
    expect(err(s, 1, { t: 'rosette', i: 0 })).toBeNull();
  });

  it('the order is the case order, not any other', () => {
    const rev = [...ORDER].reverse();
    const s = press(synced(), 0, rev);
    expect(s.drawer.past).toBe(false);
    expect(s.wrongSeq).toBe(1);
  });
});

describe('stash', () => {
  it('past only, needs its drawer, valid item, not the same', () => {
    let s = synced();
    expect(err(s, 0, { t: 'stash', item: 'heart' })).toBe('locked');
    s = press(s, 0, ORDER);
    expect(err(s, 1, { t: 'stash', item: 'heart' })).toBe('not_yours');
    expect(err(s, 0, { t: 'stash', item: 'wine' })).toBe('bad_value');
    expect(err(s, 0, { t: 'stash', item: null })).toBe('same');
    s = next(s, 0, { t: 'stash', item: 'heart' });
    expect(s.stash).toBe('heart');
    expect(err(s, 0, { t: 'stash', item: 'heart' })).toBe('same');
  });

  it('one bottle fits: another replaces the first; null takes it out; free and unlimited', () => {
    let s = press(synced(), 0, ORDER);
    for (const item of ['heart', 'valer', 'mint', null, 'heart', null] as const) s = next(s, 0, { t: 'stash', item });
    expect(s.stash).toBeNull();
    s = next(s, 0, { t: 'stash', item: 'heart' });
    s = next(s, 0, { t: 'stash', item: 'mint' });
    expect(s.stash).toBe('mint');
    expect(s.hints).toEqual([]);
  });
});

describe('laboratory', () => {
  it('needs the present, its drawer, a bottle, and a bottle not analysed yet', () => {
    let s = drawers();
    expect(err(s, 0, { t: 'lab' })).toBe('not_yours');
    expect(err(s, 1, { t: 'lab' })).toBe('empty');
    expect(err(press(synced(), 0, ORDER), 1, { t: 'lab' })).toBe('locked');
    s = next(s, 0, { t: 'stash', item: 'heart' });
    const r = ok(s, 1, { t: 'lab' });
    expect(r.note).toEqual({ k: 'lab_done', node: 'a_lab_heart' });
    expect(r.state.labs).toEqual(['heart']);
    expect(err(r.state, 1, { t: 'lab' })).toBe('already_done');
    expect(holds({ all: ['lab:heart'] }, flagsOf(r.state))).toBe(true);
  });

  it('a past that has only ever pressed its own rosettes does not give the present a drawer', () => {
    const s = next(press(synced(), 0, ORDER), 0, { t: 'stash', item: 'heart' });
    expect(err(s, 1, { t: 'lab' })).toBe('locked');
  });

  it('the report becomes available and openable', () => {
    let s = next(drawers(), 0, { t: 'stash', item: 'valer' });
    s = next(s, 1, { t: 'lab' });
    expect(err(s, 1, { t: 'open', node: 'a_lab_valer' })).toBeNull();
    expect(err(s, 1, { t: 'open', node: 'a_lab_heart' })).toBe('not_available');
  });
});

describe('card index', () => {
  it('present only, needs sync, four digits, known codes are free', () => {
    const s = synced();
    expect(err(s, 0, { t: 'index', code: '1408' })).toBe('not_yours');
    for (const code of ['', '140', '14081', 'abcd', '14 8', '١٤٠٨']) expect(err(s, 1, { t: 'index', code: code as string }), code).toBe('bad_value');
    const r = ok(s, 1, { t: 'index', code: '1408' });
    expect(r.note).toEqual({ k: 'code_found', node: 'a_rx1' });
    expect(r.state.found).toEqual(['1408']);
    expect(err(r.state, 1, { t: 'index', code: '1408' })).toBe('already_tried');
    expect(r.state.tried).toEqual([]);
  });

  it('a wrong code is noted with the case text, kept in tried, and not asked twice', () => {
    const r = ok(synced(), 1, { t: 'index', code: '0000' });
    expect(r.note).toEqual({ k: 'code_wrong', text: CASE.index.wrongText });
    expect(r.state.tried).toEqual(['0000']);
    expect(err(r.state, 1, { t: 'index', code: '0000' })).toBe('already_tried');
  });

  it('each found code makes its node available', () => {
    let s = synced();
    expect(err(s, 1, { t: 'open', node: 'a_rx1' })).toBe('not_available');
    s = next(s, 1, { t: 'index', code: '1408' });
    expect(err(s, 1, { t: 'open', node: 'a_rx1' })).toBeNull();
    expect(err(s, 1, { t: 'open', node: 'a_parish' })).toBeNull();
  });
});

describe('notebook', () => {
  it('pin: only my opened nodes; unpin; a repeated pin moves to the end', () => {
    let s = started();
    expect(err(s, 0, { t: 'pin', node: 'a_intro', on: true })).toBe('not_open');
    expect(err(s, 0, { t: 'pin', node: 'p_dial', on: true })).toBe('not_open');
    s = next(s, 0, { t: 'open', node: 'p_dial' });
    s = next(s, 0, { t: 'pin', node: 'p_dial', on: true });
    s = next(s, 0, { t: 'pin', node: 'p_intro', on: true });
    expect(s.pins.map((p) => p.id)).toEqual(['p_dial', 'p_intro']);
    s = next(s, 0, { t: 'pin', node: 'p_dial', on: true });
    expect(s.pins.map((p) => p.id)).toEqual(['p_intro', 'p_dial']);
    s = next(s, 0, { t: 'pin', node: 'p_intro', on: false });
    expect(s.pins.map((p) => p.id)).toEqual(['p_dial']);
    expect(err(s, 1, { t: 'pin', node: 'p_dial', on: false })).toBe('not_open');
  });

  it('mark: either seat, 0..2, known suspect', () => {
    let s = started();
    expect(err(s, 0, { t: 'mark', suspect: 'nobody', mark: 1 })).toBe('unknown');
    expect(err(s, 0, { t: 'mark', suspect: 'marta', mark: 3 as 0 })).toBe('unknown');
    s = next(s, 1, { t: 'mark', suspect: 'marta', mark: 2 });
    s = next(s, 0, { t: 'mark', suspect: 'doctor', mark: 1 });
    expect(s.marks.marta).toBe(2);
    expect(s.marks.doctor).toBe(1);
  });
});

describe('hints', () => {
  it('walks the milestones in order, three levels each, and ends with no_hints', () => {
    let s = started();
    const got: string[] = [];
    for (let i = 0; i < 100; i++) {
      const r = applyIntent(CASE, s, 0, { t: 'hint' }, T);
      if (!r.ok) { expect(r.error).toBe('no_hints'); break; }
      s = r.state;
      got.push(`${s.hints.at(-1)!.milestone}/${s.hints.at(-1)!.level}`);
    }
    expect(got.length).toBeGreaterThan(10);
    expect(got.slice(0, 3)).toEqual(['m_sync/1', 'm_sync/2', 'm_sync/3']);
  });

  it('only in play', () => {
    expect(err(newGame(CASE), 0, { t: 'hint' })).toBe('bad_phase');
  });
});

describe('final, answers, lock, again', () => {
  const toFinal = (): GameState => run(CASE, started(), [{ seat: 0, intent: { t: 'final', on: true } }, { seat: 1, intent: { t: 'final', on: true } }]);

  it('one vote does nothing; both move to final one-way', () => {
    let s = next(started(), 0, { t: 'final', on: true });
    expect(s.phase).toBe('play');
    s = next(s, 0, { t: 'final', on: false });
    expect(s.finalVote).toEqual([false, false]);
    s = toFinal();
    expect(s.phase).toBe('final');
    expect(Object.values(s.answers).every((a) => a === null)).toBe(true);
    expect(err(s, 0, { t: 'final', on: false })).toBe('bad_phase');
    expect(err(s, 0, { t: 'open', node: 'p_dial' })).toBe('bad_phase');
    expect(err(s, 0, { t: 'hands', h: 3, m: 0 })).toBe('bad_phase');
    expect(err(s, 0, { t: 'hint' })).toBe('bad_phase');
  });

  it('in final only pin, mark, answer and lock work; opened nodes stay pinnable', () => {
    const s = toFinal();
    expect(err(s, 0, { t: 'pin', node: 'p_intro', on: true })).toBeNull();
    expect(err(s, 0, { t: 'mark', suspect: 'marta', mark: 1 })).toBeNull();
  });

  it('answer: known question and option; clears both locks', () => {
    let s = toFinal();
    expect(err(s, 0, { t: 'answer', q: 'nope', option: 'x' })).toBe('unknown');
    expect(err(s, 0, { t: 'answer', q: 'who', option: 'nobody' })).toBe('unknown');
    for (const q of CASE.questions) s = next(s, 0, { t: 'answer', q: q.id, option: q.answer });
    s = next(s, 0, { t: 'lock', on: true });
    expect(s.locked).toEqual([true, false]);
    s = next(s, 1, { t: 'answer', q: 'who', option: 'marta' });
    expect(s.locked).toEqual([false, false]);
  });

  it('lock needs every answer; both locks finish the game', () => {
    let s = toFinal();
    expect(err(s, 0, { t: 'lock', on: true })).toBe('incomplete');
    expect(err(s, 0, { t: 'lock', on: false })).toBeNull();
    for (const q of CASE.questions) s = next(s, 0, { t: 'answer', q: q.id, option: q.answer });
    s = next(s, 0, { t: 'lock', on: true });
    expect(s.phase).toBe('final');
    s = applyIntent(CASE, s, 1, { t: 'lock', on: true }, 7777).ok ? (applyIntent(CASE, s, 1, { t: 'lock', on: true }, 7777) as { state: GameState }).state : s;
    expect(s.phase).toBe('done');
    expect(s.finishedAt).toBe(7777);
  });

  it('again: both votes start a new brief with the sides swapped', () => {
    let s = scriptedDone(CASE);
    expect(s.phase).toBe('done');
    expect(err(s, 0, { t: 'open', node: 'p_dial' })).toBe('bad_phase');
    s = next(s, 0, { t: 'again', on: true });
    expect(s.phase).toBe('done');
    expect(s.again).toEqual([true, false]);
    s = next(s, 1, { t: 'again', on: true });
    expect(s.phase).toBe('brief');
    expect(s.sides).toEqual(['present', 'past']);
    expect(s.ready).toEqual([false, false]);
    expect(s.opened).toEqual([]);
    expect(s.seq).toBe(0);
    expect(s.hands).toEqual(CASE.clock.start);
  });
});

describe('a full scripted game', () => {
  it('reaches done with the best score, in both side assignments', () => {
    for (const sides of [['past', 'present'], ['present', 'past']] as const) {
      const s = scriptedDone(CASE, [sides[0], sides[1]]);
      expect(s.phase).toBe('done');
      expect(s.bOpen).toBe(true);
      expect(s.drawer).toEqual({ past: true, present: true });
      expect(s.labs).toEqual(['heart']);
      expect(s.found).toEqual(['1408', '2175', '2693', '1187']);
      expect(s.tried).toEqual([]);
      expect(s.wrongSeq).toBe(0);
      expect(s.hints).toEqual([]);
    }
  });
});
