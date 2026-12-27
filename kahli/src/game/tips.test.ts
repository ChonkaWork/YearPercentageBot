import { describe, expect, it } from 'vitest';
import { RULES } from '../content/rules';
import { applyIntent, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import { chooseIntent } from '../ai/bot';
import type { TipId } from '../content/uk';
import type { GameState, GameView, LogEntry } from '../shared/types';
import { anchorIds, freshProfile, markSeen, parseHints, roosterTaken, tipFor, TIP_ANCHOR, TIP_IDS, withHintsOn, type HintsProfile, type TipUi } from './tips';

const none: TipUi = { sel: null, broke: 0, overlay: null };
const fresh = (): HintsProfile => freshProfile();
const seenAll = (except: TipId[]): HintsProfile => ({ off: false, seen: TIP_IDS.filter((t) => !except.includes(t)) });

function opening(seed = 3): { state: GameState; me: GameView; them: GameView } {
  const state = newGame(RULES, seed, { now: 0 });
  return { state, me: viewFor(RULES, state, state.turn), them: viewFor(RULES, state, (1 - state.turn) as 0 | 1) };
}

/** The state after `n` bot picks. */
function played(n: number, seed = 5): GameState {
  let s = newGame(RULES, seed, { now: 0 });
  for (let i = 0; i < n; i++) {
    if (s.phase !== 'draft') break;
    const out = applyIntent(RULES, s, s.turn, chooseIntent(RULES, viewFor(RULES, s, s.turn), 'greedy'), 0);
    if (!out.ok) throw new Error(out.error);
    s = out.state;
  }
  return s;
}

describe('tipFor: the rows of the table in 4.3', () => {
  it('firstPick: my turn, nothing selected, no pick of mine yet', () => {
    const { me, them } = opening();
    expect(me.yourTurn).toBe(true);
    expect(tipFor(me, none, fresh())).toBe('firstPick');
    expect(tipFor(them, none, fresh())).toBeNull();                                  // not my turn
    expect(tipFor(me, { ...none, sel: { to: null } }, fresh())).toBe('chooseShelf'); // a selection moves on to the next tip
  });

  it('firstPick does not come back after I have picked', () => {
    const s = played(2);
    const v = viewFor(RULES, s, s.turn);
    expect(v.log.some((e) => e.k === 'pick' && e.seat === v.you)).toBe(true);
    expect(tipFor(v, none, fresh())).not.toBe('firstPick');
  });

  it('chooseShelf: a group is selected, no target yet', () => {
    const { me } = opening();
    expect(tipFor(me, { ...none, sel: { to: null } }, seenAll(['chooseShelf']))).toBe('chooseShelf');
    expect(tipFor(me, { ...none, sel: { to: 0 } }, seenAll(['chooseShelf']))).toBeNull();
  });

  it('overflow: a target is chosen and something would break', () => {
    const { me } = opening();
    expect(tipFor(me, { ...none, sel: { to: 0 }, broke: 2 }, seenAll(['overflow']))).toBe('overflow');
    expect(tipFor(me, { ...none, sel: { to: 'floor' }, broke: 1 }, seenAll(['overflow']))).toBe('overflow');
    expect(tipFor(me, { ...none, sel: { to: 2 }, broke: 0 }, seenAll(['overflow']))).toBeNull();
  });

  it('center: the middle holds tiles, nothing selected, firstPick seen', () => {
    const s = played(1);
    const v = viewFor(RULES, s, s.turn);
    expect(Object.values(v.center).some((n) => n > 0)).toBe(true);
    const seen: HintsProfile = { off: false, seen: TIP_IDS.filter((t) => t !== 'center') };
    expect(tipFor(v, none, seen)).toBe('center');
    expect(tipFor(v, none, { off: false, seen: seen.seen.filter((t) => t !== 'firstPick') })).toBe('firstPick');   // firstPick first
    expect(tipFor(v, { ...none, sel: { to: null } }, seen)).toBeNull();
  });

  it('rooster: a pick with the rooster in this round, mine or theirs', () => {
    let s = newGame(RULES, 9, { now: 0 });
    // find a state where somebody has taken the rooster
    for (let i = 0; i < 40 && s.phase === 'draft'; i++) {
      const e = s.log.find((x: LogEntry) => x.k === 'pick' && x.rooster);
      if (e) break;
      const out = applyIntent(RULES, s, s.turn, chooseIntent(RULES, viewFor(RULES, s, s.turn), 'greedy'), 0);
      if (!out.ok) throw new Error(out.error);
      s = out.state;
    }
    const taker = s.log.find((x) => x.k === 'pick' && x.rooster)!.seat;
    const mine = viewFor(RULES, s, taker);
    const theirs = viewFor(RULES, s, (1 - taker) as 0 | 1);
    const only = seenAll(['rooster']);
    expect(roosterTaken(mine)).toBe('mine');
    expect(roosterTaken(theirs)).toBe('theirs');
    expect(tipFor(mine, none, only)).toBe('rooster');
    expect(tipFor(theirs, none, only)).toBe('rooster');
    expect(anchorIds('rooster', mine)).toEqual(['floor']);
    expect(anchorIds('rooster', theirs)).toEqual(['opp-strip']);
    expect(tipFor(opening().me, none, only)).toBeNull();
  });

  it('lastRound: the view says so', () => {
    const { me } = opening();
    expect(tipFor({ ...me, lastRound: true }, none, seenAll(['lastRound']))).toBe('lastRound');
    expect(tipFor(me, none, seenAll(['lastRound']))).toBeNull();
  });

  it('the playback: tiling first, scoring on the first tile with points > 1, floor on the first shard step with a penalty', () => {
    const { me } = opening();
    const v = { ...me, phase: 'wall' as const };
    const step = (k: string, extra = {}): TipUi => ({ ...none, overlay: { k, ...extra } });
    expect(tipFor(v, step('board'), fresh())).toBe('tiling');
    const rest = seenAll(['scoring', 'floor']);
    expect(tipFor(v, step('tile', { points: 1 }), rest)).toBeNull();
    expect(tipFor(v, step('tile', { points: 3 }), rest)).toBe('scoring');
    expect(tipFor(v, step('floor', { penalty: 0 }), rest)).toBeNull();
    expect(tipFor(v, step('floor', { penalty: 3 }), rest)).toBe('floor');
    expect(tipFor(v, step('tile', { points: 3 }), seenAll([]))).toBeNull();
  });

  it('freePlace: the free stove asks me for a column', () => {
    const { me } = opening();
    const waiting = { ...me, phase: 'wall' as const, toPlace: [null, null] as GameView['toPlace'] };
    const asked = { ...waiting, toPlace: (me.you === 0 ? [{ row: 0, color: 'green', cols: [0, 1] }, null] : [null, { row: 0, color: 'green', cols: [0, 1] }]) as GameView['toPlace'] };
    const rest = seenAll(['freePlace']);
    expect(tipFor(asked, none, rest)).toBe('freePlace');
    expect(tipFor(asked, { ...none, overlay: { k: 'choose' } }, rest)).toBe('freePlace');
    expect(tipFor(waiting, none, rest)).toBeNull();
  });

  it('no tip for the opponent\'s turn, the done phase or a missing view', () => {
    const { them } = opening();
    expect(tipFor(null, none, fresh())).toBeNull();
    expect(tipFor(them, none, fresh())).toBeNull();
    expect(tipFor({ ...them, phase: 'done' }, none, fresh())).toBeNull();
  });
});

describe('the hints profile', () => {
  it('a seen tip never returns', () => {
    const { me } = opening();
    let h = fresh();
    expect(tipFor(me, none, h)).toBe('firstPick');
    h = markSeen(h, 'firstPick');
    expect(tipFor(me, none, h)).toBeNull();
    expect(markSeen(h, 'firstPick')).toBe(h);
  });

  it('off silences every tip', () => {
    const { me } = opening();
    for (const ui of [none, { ...none, sel: { to: null } }, { ...none, sel: { to: 1 }, broke: 3 }, { ...none, overlay: { k: 'tile', points: 4 } }]) {
      expect(tipFor(me, ui, { off: true, seen: [] })).toBeNull();
    }
  });

  it('turning the hints on again starts them over; turning them off keeps the list', () => {
    const h: HintsProfile = { off: false, seen: ['firstPick', 'center'] };
    const off = withHintsOn(h, false);
    expect(off).toEqual({ off: true, seen: ['firstPick', 'center'] });
    expect(withHintsOn(off, true)).toEqual({ off: false, seen: [] });
    expect(withHintsOn(h, true)).toBe(h);
  });

  it('parses what is stored; garbage and step 0\'s plain strings are harmless', () => {
    expect(parseHints(null)).toEqual(fresh());
    expect(parseHints('on')).toEqual(fresh());
    expect(parseHints('off')).toEqual({ off: true, seen: [] });
    expect(parseHints('{bad')).toEqual(fresh());
    expect(parseHints(JSON.stringify({ off: true, seen: ['firstPick', 'nope', 'firstPick', 7] }))).toEqual({ off: true, seen: ['firstPick'] });
  });

  it('the hints of the end-of-round playback sit at the bottom, clear of the board they talk about', () => {
    for (const id of ['tiling', 'scoring', 'floor', 'freePlace'] as const) expect(TIP_ANCHOR[id].prefer).toBe('bottom');
  });
});
