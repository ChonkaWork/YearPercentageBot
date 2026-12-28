import { describe, expect, it } from 'vitest';
import { guideFor } from '../ai/guide.ts';
import { UK, burnText, cardText, fmt, type Names } from '../content/uk.ts';
import { must, scene, type Scene } from '../engine/testkit.ts';
import { viewFor } from '../engine/view.ts';
import { HALLS, type CardId, type GameView, type Seat } from '../shared/types.ts';
import type { Chosen } from '../state/store.ts';
import { choosing, endWarning, glowOf, halvesOf, hallChanges, hintOf, idleHint, storeNote, tapBuy, tapCard, tapEnd, tapExhibit, tapHalf, tapHall, tapMateCard, tapPlayAll, tapStore, tapTake, tapToss } from './choose.ts';

const NAMES: Names = ['Оля', 'Тарас'];
const see = (o: Scene, you: Seat = 0): GameView => viewFor(scene(o), you);
const u = (v: GameView, c: CardId, seat: Seat = v.you): number => v.players[seat].hand.find((x) => x.c === c)!.u;
const card = (n: number, pick: 0 | 1 | null = 0): Chosen => ({ k: 'card', u: n, pick });
const say = (text: string) => ({ k: 'say', text });

describe('taps in my turn (docs/PLAN.md 5.1)', () => {
  it('a card without a choice is played at once', () => {
    const v = see({ hands: [['mop'], []] });
    expect(tapCard(v, null, u(v, 'mop'))).toEqual({ k: 'send', intent: { t: 'play', card: u(v, 'mop'), pick: 0, hall: null } });
  });
  it('a card for a hall is chosen first, and any tap in a column plays it', () => {
    const v = see({ mess: [3, 1, 0], awake: { nature: ['boar', 0] }, pool: { str: 3 }, hands: [['rag'], []] }); const n = u(v, 'rag');
    expect(tapCard(v, null, n)).toEqual({ k: 'choose', chosen: card(n) });
    const c = choosing(v, card(n))!;
    expect(c).toMatchObject({ k: 'card', needs: 'hall', toss: false });
    expect(hallChanges(v, c)).toEqual({ nature: -1, antiq: -1, home: 0 });
    expect(hintOf(v, c, NAMES)).toBe(UK.now.hall);
    const play = { k: 'send', intent: { t: 'play', card: n, pick: 0, hall: 'nature' } };
    expect(tapHall(v, card(n), 'nature')).toEqual(play);
    expect(tapExhibit(v, card(n), 'nature')).toEqual(play);           // not its strength: the card comes first
    expect(tapCard(v, card(n), n)).toEqual({ k: 'choose', chosen: null });
  });
  it('a card with «або» asks for its half; a half that needs a hall asks on', () => {
    const v = see({ hands: [['knife'], []] }); const n = u(v, 'knife');
    expect(tapCard(v, null, n)).toEqual({ k: 'choose', chosen: card(n, null) });
    expect(hintOf(v, choosing(v, card(n, null))!, NAMES)).toBe(UK.now.either);
    expect(halvesOf('knife')).toHaveLength(2);
    expect(halvesOf('knife')[0]).not.toBe(halvesOf('knife')[1]);
    expect(tapHalf(v, card(n, null), 1)).toEqual({ k: 'send', intent: { t: 'play', card: n, pick: 1, hall: null } });
    expect(tapHall(v, card(n, null), 'home')).toEqual(say(UK.now.either));
    expect(tapHalf(v, null, 1)).toEqual(say(UK.now.either));
  });
  it('«Зіграти все» plays, or says why not', () => {
    const v = see({ hands: [['mop', 'rag'], []] });
    expect(tapPlayAll(v, NAMES)).toEqual({ k: 'send', intent: { t: 'playAll' } });
    expect(tapPlayAll(see({ hands: [['rag'], []] }), NAMES)).toEqual(say(UK.errors.no_plain));
    expect(tapPlayAll(see(({ hands: [[], []] })), NAMES)).toEqual(say(UK.why.emptyHand));
    expect(tapPlayAll(see({ turn: 1, hands: [['mop'], []] }), NAMES)).toEqual(say(fmt(UK.why.notYours, { name: 'Тарас' })));
  });
  it('an exhibit takes the strength; without strength it shows its sheet, or says that the cards come first', () => {
    const awake = { nature: ['boar', 0] as [string, number] };
    expect(tapExhibit(see({ awake, pool: { str: 2 } }), null, 'nature')).toEqual({ k: 'send', intent: { t: 'calm', at: 'nature' } });
    expect(tapExhibit(see({ awake }), null, 'nature')).toEqual({ k: 'sheet', sheet: { k: 'exhibit', at: 'nature' } });
    expect(tapExhibit(see({ awake, hands: [['mop'], []] }), null, 'nature')).toEqual(say(UK.why.noStr));
    expect(tapExhibit(see({ awake, hands: [['change'], []] }), null, 'nature')).toEqual({ k: 'sheet', sheet: { k: 'exhibit', at: 'nature' } });
    expect(tapExhibit(see({ awake, pool: { str: 2 } }), null, 'home')).toEqual({ k: 'sheet', sheet: { k: 'hall', hall: 'home' } });
    expect(tapExhibit(see({ awake, turn: 1, pool: { str: 2 } }), null, 'nature')).toEqual({ k: 'sheet', sheet: { k: 'exhibit', at: 'nature' } });
    expect(tapExhibit(see({ night: 6, roam: ['home', 3], pool: { str: 2 } }), null, 'roam')).toEqual({ k: 'send', intent: { t: 'calm', at: 'roam' } });
  });
  it('gives the strength of this turn back', () => {
    const s = must(scene({ awake: { nature: ['bear', 0] }, pool: { str: 2 } }), 0, { t: 'calm', at: 'nature' });
    expect(tapTake(viewFor(s, 0), 'nature')).toEqual({ k: 'send', intent: { t: 'take', at: 'nature' } });
    expect(tapTake(see({ awake: { nature: ['bear', 2] } }), 'nature').k).toBe('say');
  });
  it('a card of the storeroom rises when I can pay, else its sheet says what is missing', () => {
    const v = see({ open: ['gloves', 'sign', null, null], pool: { coins: 4 } });
    expect(tapStore(v, null, 0)).toEqual({ k: 'choose', chosen: { k: 'store', slot: 0 } });
    expect(tapStore(v, { k: 'store', slot: 0 }, 0)).toEqual({ k: 'choose', chosen: null });
    expect(hintOf(v, choosing(v, { k: 'store', slot: 0 })!, NAMES)).toBe(cardText('gloves'));
    expect(tapBuy(v, { k: 'store', slot: 0 })).toEqual({ k: 'send', intent: { t: 'buy', slot: 0 } });
    expect(tapBuy(v, null).k).toBe('say');
    expect(tapStore(v, null, 1)).toEqual({ k: 'sheet', sheet: { k: 'card', c: 'sign' } });
    expect(storeNote(v, 'sign')).toBe(fmt(UK.why.noCoins, { need: 6, have: 4 }));
    expect(storeNote(v, 'gloves')).toBeNull();
    expect(tapStore(v, null, 2).k).toBe('say');
  });
  it('«Завершити хід» asks once more while something would be lost, exactly as long as the guide has something to do', () => {
    const cards = see({ hands: [['mop'], []] });
    expect(endWarning(cards)).toBe(UK.endWarn.cards);
    expect(tapEnd(cards, false, NAMES)).toEqual({ k: 'warn' });
    expect(tapEnd(cards, true, NAMES)).toEqual({ k: 'send', intent: { t: 'end' } });
    expect(endWarning(see({ awake: { nature: ['bear', 0] }, pool: { str: 3 } }))).toBe(burnText(3, 'str'));
    const rich = see({ open: ['gloves', null, null, null], pool: { coins: 9 } });
    expect(endWarning(rich)).toBe(guideFor(rich).k === 'buy' ? burnText(9, 'coin') : null);
    const done = see({ awake: { nature: ['bear', 0] } });
    expect(endWarning(done)).toBeNull();
    expect(tapEnd(done, false, NAMES)).toEqual({ k: 'send', intent: { t: 'end' } });
    expect(tapEnd(see({ turn: 1 }), false, NAMES).k).toBe('say');
  });
  it('drops a choice that means nothing any more', () => {
    const v = see({ hands: [['rag'], []], open: ['sign', null, null, null], pool: { coins: 1 } });
    expect(choosing(v, card(999))).toBeNull();
    expect(choosing(v, { k: 'store', slot: 0 })).toBeNull();
    expect(choosing(v, { k: 'store', slot: 1 })).toBeNull();
    expect(choosing(v, null)).toBeNull();
  });
});

describe('the partner\'s turn (5.3)', () => {
  const o: Scene = { night: 2, turn: 1, mess: [3, 1, 2], hands: [['mop', 'rag', 'knife'], ['change']] };
  it('on night 1 nothing can be tossed, and the table says so', () => {
    const v = see({ ...o, night: 1 });
    expect(tapCard(v, null, u(v, 'mop'))).toEqual(say(UK.why.notTossing));
  });
  it('from night 2 on a tap chooses, «Підкинути» sends', () => {
    const v = see(o); const n = u(v, 'mop');
    expect(tapCard(v, null, n)).toEqual({ k: 'choose', chosen: card(n) });
    const c = choosing(v, card(n))!;
    expect(c).toMatchObject({ toss: true, needs: null, by: 0 });
    expect(hintOf(v, c, NAMES)).toMatch(/2/);                          // what it would do now
    expect(tapToss(v, card(n))).toEqual({ k: 'send', intent: { t: 'toss', card: n, pick: 0, hall: null } });
    expect(tapToss(v, null).k).toBe('say');
  });
  it('a card for a hall is tossed by the tap in the hall, one with «або» by its half', () => {
    const v = see(o); const rag = u(v, 'rag'); const knife = u(v, 'knife');
    expect(tapToss(v, card(rag))).toEqual(say(UK.errors.need_hall));
    expect(tapHall(v, card(rag), 'home')).toEqual({ k: 'send', intent: { t: 'toss', card: rag, pick: 0, hall: 'home' } });
    expect(tapToss(v, card(knife, null))).toEqual(say(UK.now.either));
    expect(tapHalf(v, card(knife, null), 0)).toEqual({ k: 'send', intent: { t: 'toss', card: knife, pick: 0, hall: null } });
  });
  it('only one card a turn', () => {
    const v = see({ ...o, tossed: true });
    expect(tapCard(v, null, u(v, 'mop'))).toEqual(say(UK.why.alreadyTossed));
    expect(choosing(v, card(u(v, 'mop')))).toBeNull();
  });
  it('on one phone the partner\'s card goes out in the partner\'s name', () => {
    const v = see({ night: 2, hands: [[], ['mop', 'rag']] }); const n = u(v, 'mop', 1); const rag = u(v, 'rag', 1);
    expect(tapMateCard(v, null, n)).toEqual({ k: 'choose', chosen: card(n) });
    expect(tapToss(v, card(n))).toEqual({ k: 'send', intent: { t: 'toss', card: n, pick: 0, hall: null }, as: 1 });
    expect(tapHall(v, card(rag), 'nature')).toEqual({ k: 'send', intent: { t: 'toss', card: rag, pick: 0, hall: 'nature' }, as: 1 });
  });
});

describe('what the table lights up', () => {
  const lit = (o: Scene, point: boolean, chosen: Chosen = null): ReturnType<typeof glowOf> => { const v = see(o); return glowOf(v, guideFor(v), point, choosing(v, chosen), null); };
  it('one place on night 1, every place that helps later', () => {
    const o: Scene = { mess: [4, 2, 1], awake: { nature: ['bear', 0], antiq: ['baba', 0] }, pool: { str: 3 } };
    expect(lit(o, true).spots).toHaveLength(1);
    expect(lit(o, false).spots).toEqual(['nature', 'antiq']);
    expect(lit({ hands: [['rag', 'bucket'], []], mess: [4, 2, 1] }, true).cards).toHaveLength(1);
    expect(lit({ hands: [['rag', 'bucket'], []], mess: [4, 2, 1] }, false).cards).toHaveLength(2);
  });
  it('the buttons only when they are the next thing to do', () => {
    expect(lit({ hands: [['mop'], []] }, true)).toMatchObject({ playAll: true, end: false });
    expect(lit({ awake: { nature: ['bear', 0] } }, true)).toMatchObject({ playAll: false, end: true });
  });
  it('the three halls while a card waits for one, the best one first on night 1', () => {
    const o: Scene = { hands: [['rag'], []], mess: [4, 2, 1] }; const v = see(o);
    expect(lit(o, true, card(u(v, 'rag')))).toMatchObject({ halls: [...HALLS], best: 'nature', cards: [] });
    expect(lit(o, false, card(u(v, 'rag'))).best).toBeNull();
  });
  it('the card the partner waits for', () => {
    const v = see({ night: 2, turn: 1, hands: [['mop'], []] }); const n = u(v, 'mop');
    expect(glowOf(v, null, false, null, n).cards).toEqual([n]);
    expect(idleHint(v, null, false, NAMES, n)).toContain('Швабра');
    expect(idleHint(v, null, false, NAMES, null)).toBe(fmt(UK.now.toss, { name: 'Тарас' }));
  });
});
