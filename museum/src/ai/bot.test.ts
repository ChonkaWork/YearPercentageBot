import { describe, expect, it } from 'vitest';
import { ALL_OPEN, newCampaign, nightOf } from '../content/nights.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { followGuide } from '../engine/guide.ts';
import { plausibleGame } from '../engine/plausible.ts';
import { begin, must, playing, scene } from '../engine/testkit.ts';
import { whyNot } from '../engine/rules.ts';
import { viewFor } from '../engine/view.ts';
import { KEEPERS, LEVELS, NIGHTS, other, type GameState, type Intent, type NightNo, type Seat } from '../shared/types.ts';
import { chooseIntent, chooseToss, wantsHelp } from './bot.ts';

type Mind = (s: GameState) => Intent;
const clever: Mind = (s) => chooseIntent(viewFor(s, s.turn));
function finish(start: GameState, mind: Mind, toss = true): GameState {
  let s = start; let n = 0;
  while (s.phase === 'play') {
    if (++n > 5000) throw new Error('endless');
    if (toss) { const m = other(s.turn); const t = chooseToss(viewFor(s, m)); if (t) { s = must(s, m, t); if (s.phase !== 'play') break; } }
    const i = mind(s); expect(whyNot(viewFor(s, s.turn), s.turn, i)).toBeNull(); s = must(s, s.turn, i);
  }
  return s;
}
const nightWith = (seed: number, night: NightNo, level = LEVELS[1]): GameState => begin(newGame(seed, { campaign: ALL_OPEN, night, level, who: [KEEPERS[seed % 4], KEEPERS[(seed + 1 + (seed >> 2) % 3) % 4]] }));

describe('the partner bot', () => {
  it('plays every night on every level to its end with legal moves only', () => { for (const n of NIGHTS) for (const l of LEVELS) for (let g = 0; g < 4; g++) expect(['won', 'lost']).toContain(finish(nightWith(g + 60, n, l), clever).phase); });
  it('is deterministic and blind to what is hidden', () => {
    for (let g = 0; g < 12; g++) {
      let s = nightWith(g + 7, ((g % 6) + 1) as NightNo);
      for (let i = 0; i < 60 && s.phase === 'play'; i++) {
        const t = structuredClone(s); t.seed = 1; t.rs = 2; t.store.deck.reverse(); t.events.deck.reverse(); for (const p of t.players) p.deck.reverse(); for (const h of Object.values(t.halls)) h.queue = h.queue.map(() => 'boar');
        const a = clever(s); expect(clever(t)).toEqual(a); expect(chooseToss(viewFor(t, other(t.turn)))).toEqual(chooseToss(viewFor(s, other(s.turn)))); s = must(s, s.turn, a);
      }
    }
  });
  it('never acts for the human', () => {
    const s = nightWith(3, 2); expect(() => chooseIntent(viewFor(s, other(s.turn)))).toThrow(); expect(chooseToss(viewFor(s, s.turn))).toBeNull(); expect(wantsHelp(viewFor(s, other(s.turn)))).toBeNull();
    const intents = new Set<string>(); let x = s; for (let i = 0; i < 40 && x.phase === 'play'; i++) { const a = clever(x); intents.add(a.t); x = must(x, x.turn, a); } for (const t of intents) expect(['play', 'calm', 'buy', 'end']).toContain(t);
  });
  it('closes the intro, gets ready and goes on by itself', () => {
    let s = newGame(1); expect(chooseIntent(viewFor(s, 1))).toEqual({ t: 'ready', on: true }); s = must(must(s, 0, { t: 'ready', on: true }), 1, { t: 'ready', on: true }); expect(chooseIntent(viewFor(s, 1))).toEqual({ t: 'start' });
  });
  it('wins when it can, and saves the hall that is about to fall', () => {
    const win = scene({ awake: { nature: ['boar', 0] }, hands: [['mop', 'mop', 'mop', 'change', 'rag'], []], mess: [4, 0, 9] }); expect(finish(win, clever).last).toMatchObject({ won: true, turns: win.turnNo });
    const save = scene({ awake: { nature: ['bear', 0], home: ['samovar', 0] }, asleep: { home: ['carpet'] }, hands: [['rag', 'mop'], []], mess: [3, 1, 9] }); let s = must(save, 0, clever(save)); s = must(s, 0, clever(s)); expect(s.halls.home.mess).toBe(8);
  });
  it('tosses the card that brings an exhibit back', () => {
    const s = scene({ night: 2, turn: 1, awake: { nature: ['bear', 0], home: ['samovar', 0] }, hands: [['change', 'whistle', 'change'], ['mop', 'mop']], mess: [2, 2, 6] }); const need = s.halls.home.awake!.need; s.halls.home.awake!.put = need - 7;
    expect(chooseToss(viewFor(s, 0))).toEqual({ ...playing(s, 0, 'whistle'), t: 'toss' });
  });
  it('asks for a card only when that would really help', () => {
    const base = { night: 2 as NightNo, turn: 1 as Seat, awake: { nature: ['bear', 0] as [string, number], home: ['samovar', 0] as [string, number] }, mess: [2, 2, 7] as [number, number, number] };
    const s = scene({ ...base, hands: [['whistle', 'change'], []] }); s.halls.home.awake!.put = s.halls.home.awake!.need - 3; expect(wantsHelp(viewFor(s, 1))).toMatchObject({ card: s.players[0].hand[0].u });
    expect(wantsHelp(viewFor(scene({ ...base, hands: [['change', 'change'], []] }), 1))).toBeNull();
  });
  it('is quick: no decision takes 50 ms', () => {
    let slow = 0; let sum = 0; let n = 0;
    for (let g = 0; g < 12; g++) { let s = nightWith(g + 90, ((g % 2) + 5) as NightNo); while (s.phase === 'play') { const v = viewFor(s, s.turn); const w = viewFor(s, other(s.turn)); const t0 = performance.now(); const a = chooseIntent(v); chooseToss(w); wantsHelp(v); const dt = performance.now() - t0; if (n++ > 200) { slow = Math.max(slow, dt); sum += dt; } s = must(s, s.turn, a); } }
    expect(sum / n).toBeLessThan(3); expect(slow).toBeLessThan(50);
  });
  it('plays better than somebody who only follows the hints', () => {
    const score = (mind: Mind, toss: boolean): number => { let w = 0; for (let g = 0; g < 60; g++) if (finish(nightWith(g + 1000, ((g % 3) + 1) as NightNo), mind, toss).phase === 'won') w += 1; return w; };
    expect(score(clever, true)).toBeGreaterThan(score(followGuide, false) + 10);
  });
});

describe('a whole campaign with two bots', () => {
  it('opens night after night until the mammoth is back, and every state can be saved', () => {
    for (const level of ['easy', 'normal'] as const) {
      let s = newGame(level === 'easy' ? 41 : 42, { campaign: newCampaign(), level, who: ['tymko', 'maryana'] }); let nights = 0;
      while (s.campaign.stars[5][level] === 0) {
        if (++nights > 200) throw new Error('never won');
        const n = s.setup.night; s = begin(s); expect(s.setup.night).toBe(n); expect(nightOf(n).id).toBe(n); s = finish(s, clever);
        expect(plausibleGame(JSON.parse(JSON.stringify(s)))).toBe(true); const won = s.phase === 'won';
        const r = applyIntent(s, 0, { t: 'again' }, 0); expect(r.ok).toBe(true); if (r.ok) s = r.state; expect(s.setup.night).toBe(won && n < 6 ? n + 1 : n);
      }
      expect(s.campaign.stars.every((x) => x[level] > 0)).toBe(true); expect(nights).toBeGreaterThanOrEqual(6);
    }
  });
});
