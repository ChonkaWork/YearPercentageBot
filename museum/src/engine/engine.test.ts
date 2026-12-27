import { describe, expect, it } from 'vitest';
import { cardOf, CARDS, OWN_CARD, RULES, startingDeck, storeroom } from '../content/cards.ts';
import { eventDeck } from '../content/events.ts';
import { EXHIBITS, exhibitOf } from '../content/exhibits.ts';
import { ALL_OPEN, isOpen, newCampaign, nightOf, NIGHT_DEFS, rulesOf, STARS } from '../content/nights.ts';
import { rng } from '../shared/rng.ts';
import { HALLS, KEEPERS, LEVELS, NIGHTS, type GameState, type Hall, type Intent, type LogEntry, type NightNo, type Seat } from '../shared/types.ts';
import { applyIntent, newGame } from './engine.ts';
import { allCards, plausibleGame } from './plausible.ts';
import { legalIntents, movesOf, rulesFor, whyNot } from './rules.ts';
import { begin, must, playing, refusal, scene } from './testkit.ts';

const kinds = (s: GameState): LogEntry['k'][] => s.log.map((e) => e.k);
const hand = (s: GameState, q: Seat): string[] => s.players[q].hand.map((c) => c.c);
const mess = (s: GameState): number[] => HALLS.map((h) => s.halls[h].mess);
const night = (n: NightNo, seed = 1): GameState => begin(newGame(seed, { campaign: ALL_OPEN, night: n }));

describe('setup and intro', () => {
  it('a new room stands in the setup of the first night that is not won', () => {
    const s = newGame(5);
    expect(s.phase).toBe('setup'); expect(s.setup.night).toBe(1); expect(s.setup.level).toBe('normal'); expect(s.game).toBe(0);
    const c = newCampaign(); c.stars[0].easy = 1; c.stars[1].hard = 2;
    expect(newGame(5, { campaign: c }).setup.night).toBe(3);
    expect(plausibleGame(s)).toBe(true);
  });
  it('closed nights and taken caretakers are refused, and a change of night or level asks both again', () => {
    let s = newGame(5);
    expect(refusal(s, 0, { t: 'night', night: 2 })).toBe('locked');
    expect(refusal(s, 0, { t: 'keeper', who: 'hnat' })).toBe('taken');
    s = must(s, 0, { t: 'ready', on: true }); s = must(s, 1, { t: 'level', level: 'hard' });
    expect(s.setup.ready).toEqual([false, false]);
    s = must(s, 0, { t: 'ready', on: true }); s = must(s, 1, { t: 'level', level: 'hard' });   // no change, nothing to ask again
    expect(s.setup.ready).toEqual([true, false]);
    s = must(s, 1, { t: 'keeper', who: 'tymko' });
    expect(s.setup.who).toEqual(['stefa', 'tymko']); expect(s.setup.ready).toEqual([true, false]);
    s = must(s, 0, { t: 'ready', on: false }); expect(s.setup.ready).toEqual([false, false]);
  });
  it('the museum waits until both phones have closed the intro', () => {
    let s = newGame(5);
    s = must(s, 0, { t: 'ready', on: true }); s = must(s, 1, { t: 'ready', on: true });
    expect(s.phase).toBe('intro'); expect(s.turnNo).toBe(0); expect(kinds(s)).toEqual(['night']);
    expect(refusal(s, 0, { t: 'end' })).toBe('bad_phase');
    s = must(s, 1, { t: 'start' }, 1000);
    expect(s.phase).toBe('intro'); expect(kinds(s)).toEqual(['night']);
    s = must(s, 0, { t: 'start' }, 2000);
    expect(s.phase).toBe('play'); expect(s.turnNo).toBe(1); expect(s.startedAt).toBe(2000);
    expect(kinds(s).slice(0, 3)).toEqual(['night', 'turn', 'event']);
  });
  it('the first turn alternates from night to night', () => {
    let s = begin(newGame(5)); expect(s.turn).toBe(0);
    s = must(s, 1, { t: 'stop' }); expect(s.phase).toBe('setup'); expect(s.campaign).toEqual(newCampaign());
    s = begin(s); expect(s.game).toBe(2); expect(s.turn).toBe(1);
  });
});

describe('what a night deals', () => {
  it('ten cards each, five of them in the hand; four open in the storeroom, one of them cheap and one new', () => {
    for (const n of NIGHTS) for (let seed = 1; seed <= 30; seed++) {
      let s = newGame(seed, { campaign: ALL_OPEN, night: n });
      s = must(s, 0, { t: 'ready', on: true }); s = must(s, 1, { t: 'ready', on: true });
      for (const p of s.players) { expect(p.hand.length).toBe(RULES.hand); expect(p.deck.length).toBe(10 - RULES.hand); }
      const open = s.store.open.map((c) => cardOf(c!.c));
      expect(open.length).toBe(RULES.open); expect(open.some((c) => c.cost <= 3)).toBe(true);
      if (n > 1 && CARDS.some((c) => c.from === n && c.cost > 0)) expect(open.some((c) => c.from === n)).toBe(true);
      expect(s.events.deck.length).toBe(eventDeck(rulesFor(s), false).length);
      expect(plausibleGame(s)).toBe(true);
    }
  });
  it('the exhibits that are new in a night always come, and the light ones wake up first', () => {
    for (const n of NIGHTS) for (let seed = 1; seed <= 30; seed++) {
      let s = newGame(seed, { campaign: ALL_OPEN, night: n });
      s = must(s, 0, { t: 'ready', on: true }); s = must(s, 1, { t: 'ready', on: true });
      for (const h of HALLS) {
        const ids = [...s.halls[h].queue, ...(s.halls[h].awake ? [s.halls[h].awake!.id] : [])];
        expect(ids.length).toBe(nightOf(n).exhibits[h]);
        for (const e of EXHIBITS.filter((x) => x.hall === h && x.from === n)) expect(ids).toContain(e.id);
        const needs = ids.map((id) => exhibitOf(id).need); expect(needs).toEqual(needs.slice().sort((a, b) => b - a));
        expect(s.halls[h].awake !== null).toBe(nightOf(n).awake.includes(h));
      }
      expect(s.roam?.id ?? null).toBe(n === 6 ? 'mammoth' : null);
    }
  });
  it('levels change strength, disorder at the start, the limit and the quiet events', () => {
    const at = (level: 'easy' | 'normal' | 'hard'): GameState => must(must(must(newGame(3), 0, { t: 'level', level }), 0, { t: 'ready', on: true }), 1, { t: 'ready', on: true });
    const [e, n, h] = LEVELS.map(at);
    const need = (s: GameState): number => s.halls.nature.awake!.need;
    expect(need(e)).toBeLessThan(need(n)); expect(need(h)).toBeGreaterThan(need(n));
    expect(rulesFor(h).limit).toBeLessThan(rulesFor(n).limit); expect(mess(h)[0]).toBeGreaterThan(mess(n)[0]);
    const quiet = (s: GameState): number => s.events.deck.filter((x) => x === 'hush').length;
    expect(quiet(e)).toBeGreaterThan(quiet(n));
  });
  it('the same seed gives the same night', () => { expect(night(4, 77)).toEqual(night(4, 77)); expect(night(4, 77)).not.toEqual(night(4, 78)); });
});

describe('the danger phase', () => {
  it('goes: event, exhibits from the left, wake-ups; who woke up now does nothing yet', () => {
    let s = scene({ awake: { nature: ['boar', 0], home: ['samovar', 0] }, asleep: { antiq: ['armor'] }, events: ['draft', 'hush'] });
    s = must(s, 0, { t: 'end' });
    expect(kinds(s).filter((k) => ['turn', 'event', 'act', 'wake'].includes(k))).toEqual(['turn', 'event', 'act', 'act', 'wake']);
    expect(mess(s)).toEqual([2, 0, 1]);                                // draught 1 + boar 1, samovar 1
    expect(s.halls.antiq.awake).toMatchObject({ id: 'armor', put: 0, fresh: true });
    expect(s.pool.coins).toBe(0);
    s = must(s, 1, { t: 'end' });
    expect(s.halls.antiq.awake!.fresh).toBe(false); expect(s.pool.coins).toBe(-1);
  });
  it('every kind of nuisance', () => {
    const after = (o: Parameters<typeof scene>[0]): GameState => must(scene({ turn: 1, night: 6, ...o }), 1, { t: 'end' });
    expect(after({ awake: { nature: ['bear', 0] } }).pool.str).toBe(-1);
    expect(after({ awake: { antiq: ['cannon', 0] }, mess: [3, 2, 1] }).halls.home.mess).toBe(3);           // the tidiest hall
    expect(after({ awake: { antiq: ['cannon', 0] }, mess: [2, 2, 2] }).halls.nature.mess).toBe(4);         // the left one when equal
    const owl = after({ awake: { nature: ['owl', 0] }, hands: [['mop', 'rag', 'change'], []] });
    expect(owl.players[0].hand.length).toBe(2); expect(owl.players[0].discard.length).toBe(1);
    const clock = after({ awake: { nature: ['bear', 5], home: ['clock', 3] }, roam: ['nature', 1] });
    expect([clock.halls.nature.awake!.put, clock.halls.home.awake!.put, clock.roam!.put]).toEqual([4, 2, 0]);
    expect(after({ awake: { nature: ['pike', 0] } }).players.map((p) => p.pep)).toEqual([4, 5]);
    expect(after({ awake: { home: ['featherbed', 0] } }).players.map((p) => p.pep)).toEqual([4, 4]);
    expect(mess(after({ awake: { nature: ['boar', 0], home: ['phone', 0] }, events: ['party'] }))).toEqual([2, 1, 1]);   // the phone rings where it is tidiest
    expect(mess(after({ events: ['rain'] }))).toEqual([1, 1, 1]);
    expect(after({ events: ['tip'] }).pool.coins).toBe(1);
  });
  it('a hall at the limit ends the night at once', () => {
    const s = must(scene({ mess: [9, 0, 0], awake: { nature: ['boar', 0], home: ['samovar', 0] } }), 0, { t: 'end' }, 60000);
    expect(s.phase).toBe('lost'); expect(mess(s)).toEqual([10, 0, 0]);
    expect(s.last).toMatchObject({ won: false, lostHall: 'nature', stars: 0, left: 2, limit: 10, minutes: 1 });
    expect(s.last!.tail.map((e) => e.k)).toEqual(['turn', 'event', 'act', 'mess', 'lost']);
    expect(refusal(s, 1, { t: 'end' })).toBe('bad_phase');
  });
  it('spent events are shuffled again: the quiet ones are out, the loud ones in', () => {
    let s = scene({ night: 2, events: ['hush'] });
    s = must(s, 0, { t: 'end' }); expect(s.events.late).toBe(false);
    s = must(s, 1, { t: 'end' }); expect(s.events.late).toBe(true); expect(kinds(s)).toContain('late');
    const all = [...s.events.deck, s.events.now!].sort();
    expect(all).toEqual(eventDeck(rulesFor(s), true).sort()); expect(all).not.toContain('hush'); expect(all).toContain('rain');
  });
  it('from dawn on every hall gets one disorder more', () => {
    const s = must(scene({ turnNo: RULES.dawn - 1 }), 0, { t: 'end' });
    expect(kinds(s).slice(2, 7)).toEqual(['turn', 'dawn', 'mess', 'mess', 'mess']); expect(mess(s)).toEqual([1, 1, 1]);
    expect(mess(must(scene({ turnNo: RULES.dawn - 2 }), 0, { t: 'end' }))).toEqual([0, 0, 0]);
  });
});

describe('a turn', () => {
  it('coins and strength come from cards, and what is left burns', () => {
    let s = scene({ hands: [['change', 'change', 'mop', 'rag'], ['mop']], mess: [0, 3, 0] });
    s = must(s, 0, { t: 'playAll' });
    expect(s.pool).toEqual({ coins: 2, str: 2 }); expect(hand(s, 0)).toEqual(['rag']);      // tidying needs a choice
    expect(refusal(s, 0, { t: 'playAll' })).toBe('no_plain');
    expect(refusal(s, 0, playing(s, 0, 'rag'))).toBe('need_hall');
    s = must(s, 0, playing(s, 0, 'rag', 'antiq')); expect(mess(s)).toEqual([0, 2, 0]);
    s = must(s, 0, { t: 'end' }); expect(s.turn).toBe(1); expect(s.pool).toEqual({ coins: 0, str: 0 });
    expect(s.players[0].hand.length).toBe(5); expect(s.players[0].discard.length).toBe(4); expect(s.players[0].played).toEqual([]);
  });
  it('strength stays on an exhibit between turns; it can be taken back only in the turn it was put', () => {
    let s = scene({ awake: { nature: ['bear', 0] }, pool: { str: 5 } });
    s = must(s, 0, { t: 'calm', at: 'nature' }); expect(s.halls.nature.awake).toMatchObject({ put: 5, now: 5 }); expect(s.pool.str).toBe(0);
    s = must(s, 0, { t: 'take', at: 'nature' }); expect(s.halls.nature.awake).toMatchObject({ put: 0, now: 0 }); expect(s.pool.str).toBe(5);
    expect(refusal(s, 0, { t: 'take', at: 'nature' })).toBe('nothing_to_take');
    s = must(s, 0, { t: 'calm', at: 'nature' }); s = must(s, 0, { t: 'end' });
    expect(s.halls.nature.awake).toMatchObject({ put: 5, now: 0 });
    expect(refusal(s, 1, { t: 'take', at: 'nature' })).toBe('nothing_to_take');
  });
  it('an exhibit goes back behind the glass and its hall gets 3 tidier; strength that is not needed stays', () => {
    let s = scene({ awake: { nature: ['boar', 1], home: ['samovar', 0] }, asleep: { nature: ['bear'] }, mess: [5, 0, 1], pool: { str: 9 } });
    const need = s.halls.nature.awake!.need - 1;
    s = must(s, 0, { t: 'calm', at: 'nature' });
    expect(s.halls.nature).toMatchObject({ mess: 2, awake: null, back: ['boar'] }); expect(s.pool.str).toBe(9 - need);
    expect(s.order).toEqual(['boar']); expect(s.stats[0].back).toBe(1); expect(s.phase).toBe('play');
    s = must(s, 0, { t: 'end' }); expect(s.halls.nature.awake).toMatchObject({ id: 'bear', fresh: true });
  });
  it('the last exhibit wins the night, and the disorder left makes the stars', () => {
    const end = (m: [number, number, number]): GameState => must(scene({ awake: { nature: ['boar', 0] }, mess: m, pool: { str: 9 } }), 0, { t: 'calm', at: 'nature' });
    const sum = STARS.three;
    expect(end([3, 0, sum]).last).toMatchObject({ won: true, stars: 3, unlocked: null, lostHall: null });
    expect(end([3, 1, sum]).last!.stars).toBe(2);
    expect(end([3, 9, 9]).last!.stars).toBe(1);
    const s = end([0, 0, 0]); expect(s.phase).toBe('won'); expect(s.campaign.stars[0].normal).toBe(3); expect(kinds(s).pop()).toBe('won');
  });
  it('a bought card goes to the discard pile, and a new one lies in its place', () => {
    let s = scene({ pool: { coins: 5 }, open: ['gloves', 'broom', null, 'sign'], shop: ['ladder'] });
    expect(refusal(s, 0, { t: 'buy', slot: 3 })).toBe('no_coins'); expect(refusal(s, 0, { t: 'buy', slot: 2 })).toBe('no_slot'); expect(refusal(s, 0, { t: 'buy', slot: 7 })).toBe('no_slot');
    s = must(s, 0, { t: 'buy', slot: 0 });
    expect(s.store.open.map((c) => c?.c ?? null)).toEqual(['ladder', 'broom', null, 'sign']); expect(s.pool.coins).toBe(5 - cardOf('gloves').cost);
    expect(s.players[0].discard.map((c) => c.c)).toEqual(['gloves']);
    s = scene({ pool: { coins: 9 }, open: ['gloves', null, null, null] }); s = must(s, 0, { t: 'buy', slot: 0 }); expect(s.store.open[0]).toBeNull();
  });
  it('an empty deck is made of the discard pile again', () => {
    let s = scene({ hands: [['mop'], []], decks: [['rag', 'change'], []], discards: [['change', 'change', 'change'], []] });
    s = must(s, 0, { t: 'end' });
    expect(s.players[0].hand.length).toBe(5); expect(s.players[0].hand.slice(0, 2).map((c) => c.c)).toEqual(['rag', 'change']);
    expect(s.players[0].deck.length).toBe(1); expect(s.players[0].discard).toEqual([]);
    expect(s.log.find((e) => e.k === 'draw')).toMatchObject({ shuffled: true });
  });
  it('a mean event can take more than there is: the first coins and the first strength then fill the hole', () => {
    let s = must(scene({ events: ['mouse'], hands: [[], ['mop']], turn: 0 }), 0, { t: 'end' });
    expect(s.pool.str).toBe(-1); s = must(s, 1, { t: 'playAll' }); expect(s.pool.str).toBe(1);
  });
});

describe('cards', () => {
  const play = (c: string, o: Parameters<typeof scene>[0] = {}, hall: Hall | null = null, pick: 0 | 1 = 0): GameState => {
    const s = scene({ night: 6, who: ['maryana', 'tymko'], hands: [[c], []], ...o }); return must(s, 0, playing(s, 0, c, hall, pick));
  };
  it('strength for every exhibit that is awake', () => {
    expect(play('ledger', { awake: { nature: ['boar', 0], home: ['samovar', 0] }, roam: ['home', 0] }).pool.str).toBe(3);
    expect(play('ledger').pool.str).toBe(0);
  });
  it('drawing', () => { expect(play('keys').players[0].hand.length).toBe(2); expect(play('lamp')).toMatchObject({ pool: { str: 2 } }); });
  it('either, or', () => {
    expect(play('knife').pool).toEqual({ coins: 0, str: 3 }); expect(play('knife', {}, null, 1).pool).toEqual({ coins: 3, str: 0 });
    const s = scene({ hands: [['mop'], []] }); expect(refusal(s, 0, playing(s, 0, 'mop', null, 1))).toBe('no_or');
  });
  it('for the partner: they start their next turn with it', () => {
    let s = play('radio'); expect(s.pool.str).toBe(1); expect(s.players[1].gift.str).toBe(2);
    s = must(s, 0, { t: 'end' }); expect(s.pool.str).toBe(2); expect(s.players[1].gift.str).toBe(0);
    s = must(play('note', { hands: [['note'], ['mop']] }), 0, { t: 'end' }); expect(s.players[1].hand.length).toBe(2);
    s = must(play('sandwich'), 0, { t: 'end' }); expect(s.pool.coins).toBe(1);
  });
  it('helpers stay and work at once and at the start of every turn', () => {
    let s = play('cat', { mess: [0, 4, 0] }); expect(mess(s)).toEqual([0, 3, 0]); expect(s.players[0].aides.map((c) => c.c)).toEqual(['cat']);
    s = must(s, 0, { t: 'end' }); expect(mess(s)).toEqual([0, 3, 0]); expect(s.players[0].aides.length).toBe(1);
    s = must(s, 1, { t: 'end' }); expect(mess(s)).toEqual([0, 2, 0]);
    s = must(must(play('piggy', { aides: [['record'], []] }), 0, { t: 'end' }), 1, { t: 'end' }); expect(s.pool).toEqual({ coins: 1, str: 1 });
  });
  it('every card of the game can be played', () => {
    for (const c of CARDS) for (const pick of c.or ? [0, 1] as const : [0] as const) {
      const s = play(c.id, { mess: [2, 2, 2] }, c.effects.some((e) => e.k === 'tidy' && e.where === 'pick') ? 'home' : null, pick);
      expect(s.players[0].hand.filter((x) => x.c === c.id && x.u === 1001)).toEqual([]);
    }
  });
});

describe('night 2: tossing', () => {
  const on = (o: Parameters<typeof scene>[0] = {}): GameState => scene({ night: 2, turn: 1, hands: [['whistle', 'rag', 'radio'], ['mop']], ...o });
  const toss = (s: GameState, q: Seat, c: string, hall: Hall | null = null): Intent => ({ ...playing(s, q, c, hall), t: 'toss' } as Intent);
  it('works on the caretaker on turn, costs the tosser a card, once a turn', () => {
    let s = on(); s = must(s, 0, toss(s, 0, 'whistle'));
    expect(s.pool.str).toBe(3); expect(hand(s, 0)).toEqual(['rag', 'radio']); expect(s.players[0].discard.map((c) => c.c)).toEqual(['whistle']); expect(s.stats[0].tossed).toBe(1);
    expect(refusal(s, 0, toss(s, 0, 'rag', 'home'))).toBe('tossed');
    s = must(s, 1, { t: 'end' }); expect(s.turn).toBe(0); expect(s.players[0].hand.length).toBe(2);           // no new card for the tossed one
    s = must(s, 0, { t: 'end' }); expect(s.tossed).toBe(false);
  });
  it('«партнеру» then means the tosser', () => { let s = on(); s = must(s, 0, toss(s, 0, 'radio')); expect(s.pool.str).toBe(1); expect(s.players[0].gift.str).toBe(2); });
  it('is refused on night 1, in one\'s own turn, and without a hall', () => {
    expect(refusal(on({ night: 1 }), 0, toss(on(), 0, 'whistle'))).toBe('no_toss');
    expect(refusal(on(), 1, toss(on(), 1, 'mop'))).toBe('your_turn');
    expect(refusal(on(), 0, toss(on(), 0, 'rag'))).toBe('need_hall');
    expect(refusal(on(), 0, { t: 'toss', card: 9, pick: 0, hall: null })).toBe('no_card');
    expect(refusal(on(), 0, { t: 'end' })).toBe('not_your_turn');
  });
  it('a tossed helper works only once', () => { let s = on({ night: 5, hands: [['record'], []] }); s = must(s, 0, toss(s, 0, 'record')); expect(s.pool.str).toBe(1); expect(s.players.map((p) => p.aides.length)).toEqual([0, 0]); });
});

describe('night 3: abilities', () => {
  it('Стефа: the first tidying of a turn is stronger', () => {
    let s = scene({ night: 3, knack: true, hands: [['rag', 'rag'], []], mess: [0, 0, 6] });
    s = must(s, 0, playing(s, 0, 'rag', 'home')); expect(mess(s)[2]).toBe(4);
    s = must(s, 0, playing(s, 0, 'rag', 'home')); expect(mess(s)[2]).toBe(3);
    s = scene({ night: 3, knack: true, hands: [['rag', 'rag'], []], mess: [0, 0, 1] });
    s = must(s, 0, playing(s, 0, 'rag', 'home')); expect(s.knack).toBe(true);                                 // nothing left to tidy: not used up
  });
  it('Гнат: one strength at the start of a turn', () => { expect(must(scene({ night: 3 }), 0, { t: 'end' }).pool.str).toBe(1); expect(must(scene({ night: 2 }), 0, { t: 'end' }).pool.str).toBe(0); });
  it('Мар\'яна: the first purchase of a turn is cheaper', () => {
    let s = scene({ night: 3, who: ['maryana', 'hnat'], knack: true, pool: { coins: 7 }, open: ['broom', 'broom', null, null] });
    s = must(s, 0, { t: 'buy', slot: 0 }); expect(s.pool.coins).toBe(5); expect(refusal(must(s, 0, { t: 'buy', slot: 1 }), 0, { t: 'buy', slot: 1 })).toBe('no_slot');
    expect(must(s, 0, { t: 'buy', slot: 1 }).pool.coins).toBe(1);                                            // only the first one
    s = scene({ night: 3, who: ['maryana', 'hnat'], knack: true, pool: { coins: 1 }, open: ['ledger', null, null, null] });
    expect(must(s, 0, { t: 'buy', slot: 0 }).pool.coins).toBe(0);                                            // never below 1
  });
  it('Тимко: a new card for a tossed one', () => {
    let s = scene({ night: 3, who: ['tymko', 'hnat'], turn: 1, hands: [['mop', 'mop'], []] });
    s = must(s, 0, { ...playing(s, 0, 'mop'), t: 'toss' } as Intent); expect(hand(s, 0)).toEqual(['mop', 'change']);
  });
  it('none of it before night 3', () => {
    let s = begin(newGame(1, { campaign: ALL_OPEN, night: 2, who: ['maryana', 'stefa'] })); expect(s.knack).toBe(false);
    s = begin(newGame(1, { campaign: ALL_OPEN, night: 3, who: ['maryana', 'stefa'] })); expect(s.knack).toBe(true);
  });
});

describe('night 4: pep', () => {
  it('at zero a caretaker dozes off: one disorder everywhere, and full pep again', () => {
    const s = must(scene({ night: 4, pep: [5, 1], events: ['yawn'] }), 0, { t: 'end' });
    expect(kinds(s)).toContain('doze'); expect(mess(s)).toEqual([1, 1, 1]); expect(s.players[1].pep).toBe(RULES.pepMax); expect(s.stats[1].dozed).toBe(1);
  });
  it('pep does not grow over the top', () => {
    let s = scene({ night: 4, hands: [['coffee', 'tea'], []], pep: [4, 5] });
    s = must(s, 0, { t: 'playAll' }); expect(s.players.map((p) => p.pep)).toEqual([5, 5]); expect(s.pool).toEqual({ coins: 2, str: 2 });
  });
});

describe('night 6: the mammoth', () => {
  it('walks to the next hall and misbehaves there; brought back, it tidies the hall it stands in', () => {
    let s = scene({ night: 6, roam: ['home', 0], mess: [0, 5, 0] });
    s = must(s, 0, { t: 'end' }); expect(s.roam!.hall).toBe('nature'); expect(mess(s)).toEqual([1, 5, 0]);
    s = must(s, 1, { t: 'end' }); expect(s.roam!.hall).toBe('antiq'); expect(mess(s)).toEqual([1, 6, 0]);
    s.pool.str = 99; s = must(s, 0, { t: 'calm', at: 'roam' });
    expect(s.roam).toBeNull(); expect(mess(s)).toEqual([1, 3, 0]); expect(s.phase).toBe('won'); expect(s.order).toEqual(['mammoth']);
  });
});

describe('after a night', () => {
  const won = (n: NightNo, campaign = newCampaign()): GameState => { const s = scene({ night: n, awake: { nature: ['boar', 0] }, pool: { str: 30 } }); s.campaign = campaign; return must(s, 0, { t: 'calm', at: 'nature' }, 5000); };
  it('a win opens the next night, once', () => {
    const s = won(1); expect(s.last!.unlocked).toBe(2); expect(isOpen(s.campaign, 2)).toBe(true); expect(isOpen(s.campaign, 3)).toBe(false);
    const again = won(1, s.campaign); expect(again.last!.unlocked).toBeNull(); expect(again.last!.best).toBe(3);
  });
  it('again: the next night after a win, the same after a loss; the result stays until the next night begins', () => {
    let s = must(won(1), 1, { t: 'again' }); expect(s.phase).toBe('setup'); expect(s.setup.night).toBe(2); expect(s.setup.ready).toEqual([false, false]); expect(s.last?.won).toBe(true);
    expect(refusal(s, 0, { t: 'again' })).toBe('bad_phase'); expect(plausibleGame(s)).toBe(true);
    s = begin(s); expect(s.last).toBeNull(); expect(s.game).toBe(2);
    s = must(scene({ night: 3, mess: [9, 0, 0], awake: { nature: ['boar', 0] } }), 0, { t: 'end' }); s = must(s, 0, { t: 'again' }); expect(s.setup.night).toBe(3);
    expect(must(won(6), 0, { t: 'again' }).setup.night).toBe(6);
  });
  it('a worse result does not spoil a better one', () => {
    const c = newCampaign(); c.stars[0].normal = 3; const s = scene({ awake: { nature: ['boar', 0] }, mess: [9, 9, 9], pool: { str: 30 } }); s.campaign = c;
    expect(must(s, 0, { t: 'calm', at: 'nature' }).campaign.stars[0].normal).toBe(3);
  });
});

describe('the reducer', () => {
  it('never changes its input, and what is legal is exactly what is accepted', () => {
    const freeze = (x: unknown): void => { if (typeof x === 'object' && x !== null && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } };
    const rnd = rng(11); const seen = new Set<string>();
    for (let g = 0; g < 24; g++) {
      let s = newGame(g + 1, { campaign: ALL_OPEN, night: ((g % 6) + 1) as NightNo, level: LEVELS[g % 3], who: [KEEPERS[g % 4], KEEPERS[(g + 1 + (g >> 2) % 3) % 4]] });
      const total = (): number => allCards(s).length;
      for (let i = 0; i < 220 && s.game < 3; i++) {
        freeze(s); const before = JSON.stringify(s); const q = (rnd() < 0.5 ? 0 : 1) as Seat;
        const all = movesOf(s, q); const n = s.phase === 'play' ? total() : 0;
        const wild: Intent[] = [{ t: 'calm', at: 'roam' }, { t: 'take', at: 'home' }, { t: 'buy', slot: 2 }, { t: 'end' }, { t: 'toss', card: 3, pick: 1, hall: null }, { t: 'play', card: 7, pick: 0, hall: 'home' }, { t: 'again' }, { t: 'start' }, { t: 'night', night: 6 }];
        for (const w of wild) { const r = applyIntent(s, q, w, 0); expect(r.ok).toBe(whyNot(s, q, w) === null); if (!r.ok) seen.add(r.error); }
        if (all.length === 0) continue;
        const pick = all[Math.floor(rnd() * all.length)]; const r = applyIntent(s, q, pick, i);
        expect(r.ok).toBe(true); expect(JSON.stringify(s)).toBe(before);
        if (r.ok) { s = r.state; if (n > 0 && s.phase === 'play') expect(total()).toBe(n); expect(plausibleGame(s)).toBe(true); expect(s.log.length).toBeLessThanOrEqual(RULES.logKeep); }
      }
    }
    expect(seen.size).toBeGreaterThan(6);
  });
  it('only somebody who sits there may act', () => { expect(applyIntent(newGame(1), 2 as Seat, { t: 'ready', on: true }, 0)).toEqual({ ok: false, error: 'unknown' }); });
  it('legal intents contain no duplicates', () => { const s = night(5, 9); const l = legalIntents(s, s.turn).map((i) => JSON.stringify(i)); expect(new Set(l).size).toBe(l.length); });
});

describe('content as rules', () => {
  it('starting decks: ten cards, one of them the caretaker\'s own', () => {
    for (const k of KEEPERS) { const d = startingDeck(k); expect(d.length).toBe(10); expect(d.filter((c) => c === OWN_CARD[k]).length).toBe(1); expect(d.every((c) => cardOf(c).cost === 0)).toBe(true); }
  });
  it('no card, exhibit or event needs a rule that its night has not introduced', () => {
    for (const c of CARDS) {
      const l = [...c.effects, ...(c.or ?? [])];
      if (l.some((e) => e.k === 'gift')) expect(c.from, c.id).toBeGreaterThanOrEqual(2);
      if (c.or || l.some((e) => e.k === 'strPer')) expect(c.from, c.id).toBeGreaterThanOrEqual(3);
      if (l.some((e) => e.k === 'pep')) expect(c.from, c.id).toBeGreaterThanOrEqual(4);
      if (c.aide) expect(c.from, c.id).toBeGreaterThanOrEqual(5);
    }
    for (const e of EXHIBITS) if (e.acts.some((a) => a.k === 'pep')) expect(e.from, e.id).toBeGreaterThanOrEqual(4);
    for (const n of NIGHTS) for (const late of [false, true]) if (n < 4) expect(eventDeck(rulesOf(n, 'normal'), late).some((e) => e === 'yawn' || e === 'lullaby')).toBe(false);
  });
  it('there are 27 cards, 16 exhibits, 6 nights, and enough of each for every night', () => {
    expect(CARDS.length).toBe(27); expect(EXHIBITS.length).toBe(16); expect(NIGHT_DEFS.length).toBe(6);
    for (const n of NIGHTS) {
      expect(storeroom(n).length).toBeGreaterThanOrEqual(18);
      for (const h of HALLS) expect(EXHIBITS.filter((e) => e.hall === h && e.from <= n).length).toBeGreaterThanOrEqual(nightOf(n).exhibits[h]);
    }
  });
});
