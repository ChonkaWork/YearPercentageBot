import { describe, expect, it } from 'vitest';
import { guideFor, points } from '../ai/guide.ts';
import { stepsOf, type Step } from '../engine/replay.ts';
import { previewIntent } from '../engine/preview.ts';
import { must, playing, scene } from '../engine/testkit.ts';
import { viewFor } from '../engine/view.ts';
import { chooseIntent, chooseToss } from '../ai/bot.ts';
import { begin } from '../engine/testkit.ts';
import { newGame } from '../engine/engine.ts';
import { HALLS, KEEPERS, LEVELS, NIGHTS, other, type Hall, type Intent, type IntentError, type NightNo } from '../shared/types.ts';
import { WIRE_LIMITS, type RoomError } from '../shared/wire.ts';
import { CARDS, cardOf, OWN_CARD, RULES, startingDeck, storeroom } from './cards.ts';
import { EVENTS } from './events.ts';
import { EXHIBITS, exhibitOf } from './exhibits.ts';
import { fits, known, textWidth, wrap } from './fit.ts';
import * as names from './names.ts';
import { ALL_OPEN, LEVEL_DEFS, rulesOf } from './nights.ts';
import { PLACES, type PlaceId } from './places.ts';
import * as uk from './uk.ts';
import { cardLine, cardName, cardText, errorText, eventLine, exhibitLine, fmt, hintText, NOUNS, plural, shortName, signed, stepText, UK } from './uk.ts';

/** Every string of a module, with its path. */
function strings(x: unknown, path = ''): [string, string][] {
  if (typeof x === 'string') return [[path, x]];
  if (typeof x !== 'object' || x === null) return [];
  return Object.entries(x).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
}
const ALL = [...strings({ ...uk }), ...strings({ ...names })];
const NAME = 'Щщщщщщщщ';                                     // nine wide letters: the longest `shortName` there is
const fit = (p: PlaceId, text: string): void => {
  const x = PLACES[p]; const l = wrap(text, x.w, x.size, x.face);
  expect(fits(text, x), `${p}: ${l.map((s) => `${s} (${textWidth(s, x.size, x.face).toFixed(0)} of ${x.w})`).join(' | ')}`).toBe(true);
  if (p === 'hint') fit('hintLow', text);
};
/** Whole nights as the log tells them. */
function told(games: number): string[] {
  const out: string[] = [];
  for (let g = 0; g < games; g++) {
    let s = begin(newGame(g + 300, { campaign: ALL_OPEN, night: ((g % 6) + 1) as NightNo, level: LEVELS[g % 3], who: [KEEPERS[g % 4], KEEPERS[(g + 1) % 4]] })); let seq = 0;
    while (s.phase === 'play') {
      const t = chooseToss(viewFor(s, other(s.turn))); if (t) s = must(s, other(s.turn), t); if (s.phase !== 'play') break;
      s = must(s, s.turn, chooseIntent(viewFor(s, s.turn)));
      out.push(...stepsOf(s.log.filter((e) => e.seq > seq)).map((x) => stepText(x, ['Оля', 'Андрій']))); seq = s.seq;
    }
  }
  return out;
}

describe('every text', () => {
  it('has only letters of the fonts, no long dash, no Latin letter inside a Ukrainian word, no double space', () => {
    expect(ALL.length).toBeGreaterThan(400);
    for (const [path, s] of ALL) {
      expect(s, path).not.toMatch(/[—–]/); expect(s, path).not.toMatch(/ {2}|^ | $/); expect(s, path).not.toMatch(/[а-яіїєґ][a-z]|[a-z][а-яіїєґ]/i);
      if (s.length > 0 && !path.startsWith('BANNER')) expect(known(s.replace(/\{\w+\}/g, '')), `${path}: ${s}`).toBe(true);
    }
  });
  it('avoids the usual russisms', () => { for (const [path, s] of ALL) expect(s, path).not.toMatch(/(^|[^а-яіїєґ'])(самий|самі кращ|слідуюч|приймати участь|получа|любий|конєчно|всьо|щас|нажал|нажми|включи|виключи|скидк|підход|співпад|являється|бувш|на протязі|по крайній)/i); });
  it('speaks to one person as «ти», never in a past tense that needs a gender', () => { for (const [path, s] of ALL) expect(s, path).not.toMatch(/(^|[ «])(ти|тебе|тобі)[^.!?]*\b(вже )?[а-яіїєґ]+(в|ла|вся|лась|лася)[ .!?,]/i); });
  it('has a name and a joke for everything', () => {
    expect(Object.keys(names.CARD_UK).sort()).toEqual(CARDS.map((c) => c.id).sort()); expect(Object.keys(names.EXHIBIT_UK).sort()).toEqual(EXHIBITS.map((e) => e.id).sort());
    expect(Object.keys(names.EVENT_UK).sort()).toEqual(EVENTS.map((e) => e.id).sort());
    for (const list of [names.CARD_UK, names.EXHIBIT_UK, names.EVENT_UK]) { const n = Object.values(list).map((x) => x.name); expect(new Set(n).size).toBe(n.length); for (const x of Object.values(list)) expect(x.say.length).toBeGreaterThan(8); }
  });
  it('has an answer to every error', () => {
    const codes: (IntentError | RoomError)[] = ['bad_phase', 'not_your_turn', 'your_turn', 'locked', 'taken', 'no_card', 'need_hall', 'no_or', 'no_plain', 'no_exhibit', 'no_strength', 'nothing_to_take', 'no_slot', 'no_coins', 'no_toss', 'tossed', 'unknown',
      'bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room'];
    for (const c of codes) expect(Object.keys(UK.errors)).toContain(c);
    expect(Object.keys(UK.errors).length).toBe(codes.length); expect(errorText('what?')).toBe(UK.errors.unknown);
  });
});

/** With plain spaces: on cards a number is tied to its noun by a no-break space. */
const plain = (s: string): string => s.replace(/\u00A0/g, ' ');

describe('numbers and cases', () => {
  it('plural follows the Ukrainian rule', () => {
    expect([0, 1, 2, 5, 11, 12, 21, 22, 25, 111].map((n) => plural(n, NOUNS.coin))).toEqual(['0 монет', '1 монета', '2 монети', '5 монет', '11 монет', '12 монет', '21 монета', '22 монети', '25 монет', '111 монет']);
    expect([signed(1, NOUNS.mess), signed(3, NOUNS.mess), signed(5, NOUNS.mess), signed(-2, NOUNS.str)]).toEqual(['+1 безлад', '+3 безлади', '+5 безладу', '−2 сили']);
    expect([uk.burnText(1, 'str'), uk.burnText(3, 'str'), uk.burnText(5, 'coin')]).toEqual(['Згорить 1 сила.', 'Згорять 3 сили.', 'Згорить 5 монет, а в коморі є що купити.']);
  });
  it('a name is cut to nine letters', () => { expect(shortName('Маргарита')).toBe('Маргарита'); expect(shortName('Хтось із ліхтариком')).toBe('Хтось із…'); expect([...shortName('Ж'.repeat(WIRE_LIMITS.nameChars))].length).toBe(9); });
  it('cards say what they do, and never break a line between a number and its noun', () => {
    for (const c of CARDS) for (const p of [PLACES.handLine, PLACES.storeLine]) for (const l of wrap(cardLine(c.id), p.w, p.size, p.face)) if (!cardLine(c.id).includes('бадьор')) expect(l).not.toMatch(/\d$/);
    expect(plain(cardLine('mop'))).toBe('+2 сили'); expect(plain(cardLine('rag'))).toBe('−1 безлад'); expect(plain(cardLine('keys'))).toBe('Візьми 2 карти'); expect(plain(cardLine('knife'))).toBe('+3 сили або +3 монети');
    expect(plain(cardLine('radio'))).toBe('+1 сила, партнеру +2 сили'); expect(plain(cardLine('cat'))).toBe('Щоходу −1 безлад, де найгірше'); expect(cardText('rag')).toBe('Прибери 1 безлад в одному залі. Обираєш ти.');
    expect(new Set(CARDS.map((c) => cardLine(c.id) + c.cost)).size).toBeGreaterThan(22);
  });
  it('exhibits and events too', () => { expect(plain(exhibitLine('boar'))).toBe('+1 безлад тут'); expect(plain(exhibitLine('owl'))).toBe('−1 карта з руки'); expect(eventLine('rain')).toBe('+1 безлад у кожному залі'); expect(eventLine('draft')).toBe('+1 безлад у Природі'); });
  it('the clock says six when it dawns', () => { expect(uk.clockText(1)).toBe('23:00'); expect(uk.clockText(8)).toBe('00:10'); expect(uk.clockText(RULES.dawn)).toBe('06:00'); });
});

describe('the story of a night', () => {
  it('gives plain reasons', () => {
    const s = must(scene({ night: 4, awake: { nature: ['boar', 0], antiq: ['armor', 0] }, asleep: { home: ['samovar'] }, events: ['rain'], pep: [5, 1] }), 0, { t: 'end' });
    const say = (x: Step): string => stepText(x, ['Оля', 'Андрій']);
    expect(stepsOf(s.log).map(say).slice(1)).toEqual(['Хід: Андрій.', 'Протікає дах: +1 безлад у кожному залі.', 'Кабан бешкетує: +1 безлад у Природі.', 'Обладунки вибачаються: −1 монета.', 'Побут: прокидається «Самовар-пліткар».', 'Гнат суворо кашляє: +1 сила.']);
  });
  it('every sentence is whole: no hole, no bad ending, and it fits the strip of the danger phase', () => {
    const all = new Set(told(18)); expect(all.size).toBeGreaterThan(200);
    for (const t of all) { expect(t).toMatch(/[.!?]»?$/); expect(t).not.toMatch(/undefined|null|NaN|\{|\}|: \.|, \.|\.\.|—/); expect(known(t), t).toBe(true); }
  });
  it('a danger step of one exhibit or event fits two lines', () => {
    for (const e of EXHIBITS) fit('dangerText', `${names.EXHIBIT_UK[e.id].does}: ${exhibitLine(e.id).replace('тут', 'у Старовині').toLowerCase()}.`);
    for (const e of EVENTS) fit('dangerText', `${names.EVENT_UK[e.id].name}: ${eventLine(e.id)}`);
    for (const h of HALLS) for (const e of EXHIBITS) fit('dangerText', `${names.HALL_UK[h].name}: прокидається «${names.EXHIBIT_UK[e.id].name}».`);
  });
});

describe('everything fits its place at 360 px', () => {
  it('cards in the hand and in the storeroom', () => { for (const c of CARDS) { fit('handName', cardName(c.id)); fit('handLine', cardLine(c.id)); if (c.cost > 0) { fit('storeName', cardName(c.id)); fit('storeLine', cardLine(c.id)); } } });
  it('exhibits and halls', () => { for (const e of EXHIBITS) { fit('exhibitName', names.EXHIBIT_UK[e.id].name); fit('exhibitLine', exhibitLine(e.id)); } for (const h of HALLS) fit('hallPlate', names.HALL_UK[h].name.toUpperCase()); });
  it('buttons', () => {
    for (const t of [UK.btnPlayAll, UK.btnEnd, UK.btnPlay, UK.btnToss, UK.btnTossOff, UK.btnCancel, UK.btnSkip, UK.btnYes, UK.btnNo]) fit('button', t);
    for (const t of [UK.btnCreate, UK.btnJoin, UK.btnResume, UK.btnBot, UK.btnHotseat, UK.btnHowTo, UK.btnReady, UK.btnStart, UK.btnBack, UK.btnEndAnyway, UK.btnAgainWon, UK.btnAgainLost, UK.btnAgainLast, UK.btnToTitle, UK.btnLeave, UK.btnStop, uk.buyText(9)]) fit('wide', t);
    for (const t of [UK.btnReadyWait, UK.btnStartWait]) fit('wait', fmt(t, { name: NAME }));
    for (const l of LEVELS) fit('level', names.LEVEL_UK[l].name); for (const t of Object.values(UK.helpTabs)) fit('tab', t);
  });
  it('setup, intro and hints', () => {
    for (const k of KEEPERS) { fit('keeperName', names.KEEPER_UK[k].name); fit('keeperText', fmt(UK.setupKnack, { knack: names.KEEPER_UK[k].knack })); fit('keeperText', names.KEEPER_UK[k].about); fit('keeperText', fmt(UK.setupOwn, { card: cardName(OWN_CARD[k]) })); }
    for (const n of NIGHTS) fit('nightName', names.NIGHT_UK[n].name);
    for (const t of Object.values(UK.tips)) { fit('tipHead', t.h); fit('tipText', t.p); }
  });
  it('the hint line in every situation, and the toasts', () => {
    const say = (o: Parameters<typeof scene>[0], you: 0 | 1 = 0): string => { const v = viewFor(scene(o), you); return hintText(v, v.yourTurn ? guideFor(v) : null, points(v), [NAME, NAME]); };
    for (const night of [1, 6] as NightNo[]) for (const e of EXHIBITS) if (e.hall) for (const str of [1, 22]) fit('hint', say({ night, awake: { [e.hall]: [e.id, 0] }, pool: { str } }));
    for (const night of [1, 6] as NightNo[]) for (const c of CARDS) { fit('hint', say({ night, hands: [[c.id], []], mess: [1, 4, 2] })); fit('hint', fmt(UK.now.buyAt, { coins: '21 монета', card: `«${cardName(c.id)}»` })); }
    for (const night of [1, 2] as NightNo[]) for (const tossed of [false, true]) fit('hint', say({ night, tossed, turn: 1, hands: [['mop'], []] }));
    fit('hint', say({ pool: { coins: 21 }, open: ['mop', 'sign', null, null] })); fit('hint', say({ pool: { coins: 1 } })); fit('hint', say({}));
    for (const c of CARDS) { fit('toast', fmt(UK.toastTossed, { name: NAME, card: cardName(c.id) })); fit('hint', fmt(UK.now.botWants, { card: cardName(c.id) })); fit('hint', uk.cardText(c.id)); }
    for (const t of [UK.toastLate, UK.toastDawn, UK.partnerAway, UK.partnerBack, UK.setupChanged, ...Object.values(UK.errors), ...Object.values(UK.why)]) fit('toast', fmt(t, { name: NAME, need: 12, have: 11 }));
    for (const h of HALLS) fit('toast', fmt(UK.toastRisk, { hall: names.HALL_UK[h].name }));
  });
  it('says the hints the player needs', () => {
    const v = (o: Parameters<typeof scene>[0]): string => { const x = viewFor(scene(o), 0); return hintText(x, x.yourTurn ? guideFor(x) : null, points(x), ['Оля', 'Андрій']); };
    expect(v({ hands: [['mop'], []] })).toBe('Зіграй карти: торкнися кнопки «Зіграти все».'); expect(v({ hands: [['rag'], []], mess: [0, 0, 5] })).toBe('«Ганчірка»: торкнися карти, а тоді залу «Побут».'); expect(v({ night: 2, hands: [['rag'], []], mess: [0, 0, 5] })).toBe('«Ганчірка»: торкнися карти й вибери.');
    expect(v({ awake: { nature: ['boar', 0] }, pool: { str: 1 } })).toBe('Є 1 сила. Поклади на експонат: Кабан.'); expect(v({ awake: { nature: ['boar', 0] }, pool: { str: 9 } })).toBe('Є 9 сил. Вистачить, щоб повернути за скло: Кабан.'); expect(v({ night: 3, awake: { nature: ['boar', 0] }, pool: { str: 9 } })).toBe('Є 9 сил. Торкнися експоната, щоб покласти.');
    expect(v({ night: 2, turn: 1, hands: [['rag'], []] })).toBe('Ходить Андрій. Можеш підкинути одну карту.');
  });
});

describe('a preview in words', () => {
  it('says what a card would do before it is played', () => {
    const say = (o: Parameters<typeof scene>[0], c: string, hall: Hall | null = null, toss = false): string => {
      const s = scene(o); const i = playing(s, 0, c, hall); const r = previewIntent(viewFor(s, 0), 0, toss ? ({ ...i, t: 'toss' } as Intent) : i); return r.ok ? uk.previewText(r.preview, ['Оля', 'Андрій']) : r.error;
    };
    expect(say({ hands: [['mop'], []] }, 'mop')).toBe('+2 сили.'); expect(say({ hands: [['dustpan'], []], mess: [0, 0, 4] }, 'dustpan', 'home')).toBe('+1 сила, −1 безлад у Побуті.');
    expect(say({ night: 3, hands: [['lamp'], []] }, 'lamp')).toBe('+2 сили, +1 карта.'); expect(say({ night: 2, turn: 1, hands: [['radio'], []] }, 'radio', null, true)).toBe('+1 сила, наступного ходу Оля має +2 сили.');
    expect(uk.buyText(4)).toBe('Купити за 4 монети'); expect(uk.buyText(1)).toBe('Купити за 1 монету'); expect(uk.buyText(5)).toBe('Купити за 5 монет');
  });
});

describe('texts and rules say the same', () => {
  it('the numbers in the texts are the numbers of the rules', () => {
    expect(RULES.tidyBack).toBe(3); expect(UK.how[3].p).toContain('3 безлади'); expect(UK.introSteps[2].p).toContain('3 безлади'); expect(UK.tips.back.p).toContain('на 3'); expect(UK.exhibitSheet.then).toContain('3 безлади');
    expect(RULES.hand).toBe(5); expect(UK.how[4].p).toContain('п\'ять нових'); expect(UK.introSteps[3].p).toContain('п\'ять нових');
    expect(RULES.pepMax).toBe(5); expect(names.NIGHT_UK[4].idea.p).toContain('5 бадьорості'); expect(RULES.dozeMess).toBe(1); expect(RULES.open).toBe(4);
    expect(names.LEVEL_UK.hard.about).toContain(String(LEVEL_DEFS.hard.limit)); expect(LEVEL_DEFS.normal.limit).toBe(10);
    expect(uk.ideaText(1, 9)).toContain('9 безладу');
  });
  it('no night shows a word that comes later', () => {
    const later: [NightNo, RegExp][] = [[2, /підкид|підкин|партнеру/i], [3, / або /i], [4, /бадьор|куня/i], [5, /помічник/i], [6, /мамонт/i]];
    for (const n of NIGHTS) {
      const seen = [...new Set([...KEEPERS.flatMap(startingDeck), ...storeroom(n)])].map((c) => `${cardName(c)} ${plain(cardLine(c))} ${cardText(c)}`)
        .concat(EXHIBITS.filter((e) => e.from <= n && (e.hall || rulesOf(n, 'normal').roam)).map((e) => `${names.EXHIBIT_UK[e.id].name} ${exhibitLine(e.id)}`), EVENTS.filter((e) => e.from <= n).map((e) => `${names.EVENT_UK[e.id].name} ${eventLine(e.id)}`),
          uk.wordsOf(n, 10).filter((w) => !['Найчистіший зал'].includes(w.w)).map((w) => `${w.w} ${w.p}`));
      for (const [from, re] of later) if (n < from) for (const t of seen) expect(t, `night ${n}`).not.toMatch(re);
    }
    for (const c of CARDS) expect(cardOf(c.id).from).toBeGreaterThanOrEqual(1); expect(exhibitOf('mammoth').from).toBe(6);
  });
  it('every night brings one new idea and no more', () => { expect(NIGHTS.map((n) => names.NIGHT_UK[n].idea.h)).toEqual(['Мета', 'Підкинути карту', 'Хист', 'Бадьорість', 'Помічники', 'Мамонт ходить']); });
});
