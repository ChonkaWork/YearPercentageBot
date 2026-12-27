import { describe, expect, it } from 'vitest';
import { legalIntents, newGame } from '../../engine/engine.ts';
import { previewTurn, tableOf } from '../../engine/rules.ts';
import { must, scene } from '../../engine/testkit.ts';
import { rng } from '../../shared/rng.ts';
import { ROLES, type IntentError, type LogEntry, type Seat, type TurnIntent, type TurnPreview } from '../../shared/types.ts';
import { WIRE_LIMITS, type RoomError } from '../../shared/wire.ts';
import { CARDS, PEOPLE, ROLE_SIZE, RULES, TASK_IDS, TASKS, taskOf } from '../cards.ts';
import { fits, known, textWidth, wrap } from './fit.ts';
import * as names from './names.ts';
import * as uk from './uk.ts';
import { cardName, changedText, confirmText, crewText, errorText, fmt, logText, missingText, nick, NOUNS, people, plural, previewText, shortName, TASK_WHAT, taskName, UK, who, whom } from './uk.ts';

/** Every string of a module, with its path. */
function strings(x: unknown, path = ''): [string, string][] {
  if (typeof x === 'string') return [[path, x]];
  if (typeof x !== 'object' || x === null) return [];
  return Object.entries(x).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
}
const ALL = [...strings({ ...uk }), ...strings({ ...names })];
const preview = (p: Partial<TurnPreview>): TurnPreview => ({ come: [], cake: null, possible: [], task: null, slot: null, points: 0, crew: [], back: [], leave: [],
  row: [], mine: [], theirs: [], threats: [], ...p });
const LONGEST = PEOPLE.reduce((a, b) => (textWidth(cardName(b), 13, 500) > textWidth(cardName(a), 13, 500) ? b : a));

describe('names', () => {
  it('there is one for every person, job and craft, and no two are alike', () => {
    expect(Object.keys(names.PEOPLE_UK).sort()).toEqual([...PEOPLE].sort());
    expect(new Set(PEOPLE.map(cardName)).size).toBe(60);
    expect(Object.keys(names.TASK_UK).sort()).toEqual([...TASK_IDS].sort());
    expect(Object.keys(TASK_WHAT).sort()).toEqual([...TASK_IDS].sort());
    expect(new Set(TASK_IDS.map(taskName)).size).toBe(20);
    expect(new Set(ROLES.map((r) => names.ROLE_UK[r].many)).size).toBe(5);
    expect(cardName('l3')).toBe(names.LURE_UK.name);
  });
  it('fit a card: a nickname in three lines of 72 px at 11.5 px', () => {
    for (const c of CARDS) expect(fits(cardName(c), 72, 3, 11.5, 700), cardName(c)).toBe(true);
  });
  it('fit a job card: two lines of 73 px at 11 px, or three lines at 9.5 px', () => {
    for (const t of TASK_IDS) expect(fits(taskName(t), 73, 2, 11, 700) || fits(taskName(t), 73, 3, 9.5, 700), taskName(t)).toBe(true);
  });
});

describe('numbers and cases', () => {
  it('plural follows the Ukrainian rule', () => {
    expect([0, 1, 2, 5, 11, 12, 21, 22, 25, 111].map((n) => plural(n, NOUNS.point))).toEqual(
      ['0 очок', '1 очко', '2 очки', '5 очок', '11 очок', '12 очок', '21 очко', '22 очки', '25 очок', '111 очок']);
    expect(plural(3, NOUNS.card)).toBe('3 картки');
    expect(plural(7, NOUNS.task, false)).toBe('справ');
  });
  it('people are counted with collective numerals', () => {
    expect(who(1, 'r1')).toBe('один човняр');
    expect(who(2, 'r1')).toBe('двоє човнярів');
    expect(who(3, 'r2')).toBe('троє ткачів');
    expect(who(4, 'r4')).toBe('четверо казкарів');
    expect(who(5, 'r3')).toBe('п\'ятеро кухарів');
    expect(who(8, 'r5')).toBe('восьмеро вогнярів');
    expect(whom(1, 'r3')).toBe('одного кухаря');
    expect(whom(1, 'r1')).toBe('одного човняра');
    expect(whom(2, 'r2')).toBe('двох ткачів');
    expect(whom(5, 'r4')).toBe('п\'ятьох казкарів');
    expect([1, 2, 4, 5, 9].map(people)).toEqual(['одна людина', 'двоє людей', 'четверо людей', 'п\'ятеро людей', 'дев\'ятеро людей']);
    expect([1, 2, 5].map(missingText)).toEqual(['одної людини', 'двох людей', 'п\'ятьох людей']);
    for (const r of ROLES) for (let n = 1; n <= RULES.homeMax; n++) for (const t of [who(n, r), whom(n, r), people(n)]) expect(t, `${n} ${r}`).not.toMatch(/undefined|\d/);
  });
  it('a crew reads as a list', () => {
    expect(crewText(taskOf('t10').crew)).toBe('двоє човнярів і двоє ткачів');
    expect(crewText(taskOf('t18').crew)).toBe('один ткач, один кухар і один вогняр');
    expect(crewText(taskOf('t15').crew)).toBe('двоє кухарів, двоє казкарів і двоє вогнярів');
  });
  it('names of players: several words are quoted, long ones are cut where there is no room', () => {
    expect(nick('Оля')).toBe('Оля');
    expect(nick(UK.botNameStrong)).toBe('«Бачить Наперед»');
    expect(shortName('Андрій')).toBe('Андрій');
    expect(shortName('Оленка-Марія')).toBe('Оленка-М…');
    expect(shortName(UK.botNameGreedy)).toBe('Бере, Що…');
    expect(shortName(UK.botNameStrong)).toBe('Бачить Н…');
  });
});

describe('sentences', () => {
  it('the preview says what the sketch says', () => {
    const intent: TurnIntent = { t: 'call', role: 'r1', task: 't10' };
    const p = preview({ come: ['p01', 'p03'], possible: ['t10'], task: 't10', points: 5 });
    expect(previewText(intent, p).main).toBe('Прийдуть двоє човнярів, і можна зробити «Нове вітрило»: +5');
    expect(confirmText(intent, p)).toBe('Покликати і зробити: +5');
    const plain = preview({ come: ['p01', 'p03'], possible: ['t10'] });
    expect(previewText({ ...intent, task: null }, plain)).toEqual({ main: 'Прийдуть двоє човнярів.', note: 'Справа зачекає: «Нове вітрило».' });
    expect(confirmText({ ...intent, task: null }, plain)).toBe('Покликати двох');
    expect(previewText({ t: 'call', role: 'r3', task: null }, preview({ come: ['p28'] }))).toEqual({ main: 'Прийде один кухар.', note: null });
    expect(confirmText({ t: 'call', role: 'r3', task: null }, preview({ come: ['p28'] }))).toBe('Покликати одного');
  });
  it('the preview of a cake and of a pass', () => {
    expect(previewText({ t: 'lure', role: 'r5', task: 't03' }, preview({ come: ['p50'], task: 't03', points: 3 })).main).toBe('Прийде «Спить До Обіду», і можна зробити «Юшку на всіх»: +3');
    expect(confirmText({ t: 'lure', role: 'r5', task: null }, preview({ come: ['p50'] }))).toBe('Пригостити');
    expect(previewText({ t: 'pass', task: 't03' }, preview({ task: 't03', points: 3 })).main).toBe('Кликати нікого, але можна зробити «Юшку на всіх»: +3');
    expect(confirmText({ t: 'pass', task: null }, preview({}))).toBe('Пропустити хід');
    expect(confirmText({ t: 'pass', task: 't03' }, preview({ task: 't03', points: 3 }))).toBe('Зробити справу: +3');
  });
  it('the note warns about the most important thing', () => {
    const i: TurnIntent = { t: 'call', role: 'r1', task: null };
    const threats: TurnPreview['threats'] = [{ task: 't16', points: 10, via: 'call', role: 'r2' }];
    expect(previewText(i, preview({ come: ['p01'], threats, back: ['p15'], leave: ['p28'] })).note).toBe('Сусід зможе: «Великий човен під вітрилом», +10.');
    expect(previewText(i, preview({ come: ['p01'], back: ['p15'], leave: ['p28'] })).note).toBe('Тісно: одна людина повернеться на стежку.');
    expect(previewText(i, preview({ come: ['p01'], back: ['p15', 'p16'] })).note).toBe('Тісно: двоє людей повернуться на стежку.');
    expect(previewText(i, preview({ come: ['p01'], leave: ['p28'] })).note).toBe('Стежка повна: зникне «Дві Ложки Меду».');
    expect(previewText(i, preview({ come: ['p01'], leave: ['p28', 'l1'] })).note).toBe('Стежка повна: зникне карток: 2.');
  });
  it('the log and «what changed» read well', () => {
    const N: [string, string] = ['Оля', UK.botNameStrong];
    const s = scene({ row: ['p28', 'p29'], mine: ['p50'], tasks: ['t03', 't16', 't15'], next: ['l1'], nextTask: 't10' });
    const t = must(s, 0, { t: 'call', role: 'r3', task: 't03' });
    expect(t.log.map((e) => logText(e, N))).toEqual([
      'Оля кличе двох кухарів: «Дві Ложки Меду» і «Солить Двічі».', 'Оля робить «Юшку на всіх»: +3. Гурт іде на стежку.',
      'Нова справа: «Нове вітрило», 5 очок.', 'На стежці з\'являється медовий коржик.']);
    expect(changedText(t.log, 0, 'Оля')).toBe('Оля кличе двох кухарів і робить «Юшку на всіх»: +3.');
    expect(changedText(t.log, 1, 'Оля')).toBeNull();
    const base = { seq: 1, seat: 1 as Seat, turn: 4 };
    expect(changedText([{ ...base, k: 'lure', role: 'r5', card: 'p50', cake: 'l1' }], 1, N[1])).toBe('«Бачить Наперед» переманює «Спить До Обіду».');
    expect(changedText([{ ...base, k: 'pass' }], 1, 'Оля')).toBe('Оля пропускає хід.');
    const rest: LogEntry[] = [{ ...base, k: 'start', cards: ['p01', 'p15'] }, { ...base, k: 'arrive', card: 'p01', look: true }, { ...base, k: 'arrive', card: 'l1', look: true },
      { ...base, k: 'last' }, { ...base, k: 'back', cards: ['p01'] }, { ...base, k: 'back', cards: ['p01', 'p02'] }, { ...base, k: 'leave', cards: ['p01'] }, { ...base, k: 'leave', cards: ['p01', 'l1'] }];
    for (const e of rest) expect(logText(e, N)).toMatch(/^[А-ЯІЇЄҐ«].*[.!]$/);
  });
  it('cover every entry and every turn of 40 random games', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = newGame(RULES, seed); const rnd = rng(seed);
      while (s.phase === 'play') {
        const legal = legalIntents(RULES, s, s.turn);
        const intent = legal[Math.floor(rnd() * legal.length)];
        if (intent.t !== 'flip' && intent.t !== 'again') {
          const p = previewTurn(RULES, tableOf(s), s.turn, intent);
          if (!p.ok) throw new Error(p.error);
          const t = previewText(intent, p.preview);
          for (const x of [t.main, t.note ?? '', confirmText(intent, p.preview)]) expect(x).not.toMatch(/undefined|null|\{/);
        }
        const before = s.seq;
        s = must(s, s.turn, intent);
        for (const e of s.log) if (e.seq > before) expect(logText(e, ['Оля', 'Андрій'])).not.toMatch(/undefined|null|\{/);
      }
    }
  });
});

describe('everything fits a 360 px screen', () => {
  const LINE = 340;
  it('the hint line: a chosen move in two lines at 13 px, or a sentence and a note of one line each', () => {
    for (const r of ROLES) for (let n = 1; n <= RULES.rowMax; n++) {
      const come = PEOPLE.slice(0, n);
      expect(fits(previewText({ t: 'call', role: r, task: null }, preview({ come })).main, LINE, 1, 13, 500)).toBe(true);
      for (const t of TASKS) {
        const x = previewText({ t: 'call', role: r, task: t.id }, preview({ come, task: t.id, points: t.points })).main;
        expect(fits(x, LINE, 2, 13, 500), x).toBe(true);
      }
    }
    const i: TurnIntent = { t: 'lure', role: 'r1', task: null };
    expect(fits(previewText(i, preview({ come: [LONGEST] })).main, LINE, 1, 13, 500)).toBe(true);
    for (const t of TASKS) {
      const x = previewText({ ...i, task: t.id }, preview({ come: [LONGEST], task: t.id, points: t.points })).main;
      expect(fits(x, LINE, 2, 13, 500), x).toBe(true);
      const threat = previewText(i, preview({ come: [LONGEST], threats: [{ task: t.id, points: t.points, via: 'ready', role: null }] })).note as string;
      expect(fits(threat, LINE, 1, 12, 500), threat).toBe(true);
      const wait = previewText(i, preview({ come: [LONGEST], possible: [t.id] })).note as string;
      expect(fits(wait, LINE, 1, 12, 500), wait).toBe(true);
    }
    for (const k of [1, 5, 8]) expect(fits(previewText(i, preview({ come: ['p01'], back: PEOPLE.slice(0, k) })).note as string, LINE, 1, 12, 500)).toBe(true);
    expect(fits(previewText(i, preview({ come: ['p01'], leave: [LONGEST] })).note as string, LINE, 1, 12, 500)).toBe(true);
  });
  it('the other hints and «what changed» in two lines at 13 px, with the longest player name', () => {
    const name = 'Щ'.repeat(3) + 'олександра-Юлія'.slice(0, WIRE_LIMITS.nameChars - 3);
    expect([...name].length).toBe(16);
    for (const k of ['pickHint', 'pickHintLook', 'pickHintReady', 'lureHint', 'waitTheirTurn', 'waitBot', 'passText', 'passTextTask'] as const) {
      for (const n of [name, nick(UK.botNameGreedy)]) expect(fits(fmt(UK[k], { name: n }), LINE, 2, 13, 500), k).toBe(true);
    }
    const e = { seq: 1, seat: 1 as Seat, turn: 2 };
    for (const n of [name, UK.botNameGreedy]) for (const t of TASKS) {
      const job: LogEntry = { ...e, k: 'task', task: t.id, slot: 0, points: t.points, score: 9, crew: [] };
      for (const act of [{ ...e, k: 'call', role: 'r1', cards: PEOPLE.slice(0, 4) }, { ...e, k: 'lure', role: 'r1', card: LONGEST, cake: 'l1' }] as LogEntry[]) {
        const x = changedText([act, job], 1, n) as string;
        expect(fits(x, LINE, 3, 12, 500), x).toBe(true);
      }
    }
  });
  it('buttons: the confirm button (242 px wide), the action bar (188, 196 + 140, 44 px) and the turn chip (150 px)', () => {
    for (let n = 1; n <= RULES.rowMax; n++) expect(textWidth(confirmText({ t: 'call', role: 'r1', task: null }, preview({ come: PEOPLE.slice(0, n) })), 15, 700)).toBeLessThanOrEqual(222);
    for (const t of ['call', 'lure', 'pass'] as const) {
      const x = confirmText({ t, role: 'r1', task: 't16' } as TurnIntent, preview({ come: ['p01'], task: 't16', points: 10 }));
      expect(textWidth(x, 15, 700), x).toBeLessThanOrEqual(222);
    }
    for (const x of [UK.btnFlip, UK.flipNone, UK.flipDeckEmpty]) expect(textWidth(x, 15, 700), x).toBeLessThanOrEqual(136);      // 188 less the eye and the padding
    for (const x of [UK.btnPass, fmt(UK.btnPassTask, { n: 10 })]) expect(textWidth(x, 15, 700), x).toBeLessThanOrEqual(172);     // a forced pass with the look beside it
    expect(textWidth(UK.btnFlip, 15, 700)).toBeLessThanOrEqual(116);
    expect(textWidth(fmt(UK.mySeats, { n: 10 }), 11, 700)).toBeLessThanOrEqual(40);
    for (const x of [UK.turnYours, UK.lastRoundChip, fmt(UK.turnTheirs, { name: shortName(UK.botNameGreedy) }), fmt(UK.turnBot, { name: shortName(UK.botNameStrong) })]) {
      expect(textWidth(x, 13, 700), x).toBeLessThanOrEqual(130);
    }
  });
  it('small labels on the table', () => {
    expect(textWidth(UK.rowOldest, 10, 700)).toBeLessThanOrEqual(76);
    expect(textWidth(UK.cardNew, 9, 700)).toBeLessThanOrEqual(40);
    expect(textWidth(UK.cardPushed, 9, 700)).toBeLessThanOrEqual(66);        // the art draws the tag at most 76 wide, with 10 of padding
    expect(textWidth(UK.taskThreat, 9, 700)).toBeLessThanOrEqual(70);
    expect(textWidth(UK.taskReady, 9, 700)).toBeLessThanOrEqual(44);
    expect(textWidth(fmt(UK.capShort, { n: RULES.callBase + RULES.homeMax }), 10, 700)).toBeLessThanOrEqual(44);
    expect(fits(UK.taskSlotEmpty, 96, 2, 11, 500)).toBe(true);
    for (const x of [UK.sunLast, UK.sunLastYou]) expect(textWidth(x, 12, 700), x).toBeLessThanOrEqual(230);
    for (const t of UK.titles) expect(wrap(t, 150, 13, 700).length, t).toBeLessThanOrEqual(3);
  });
});

describe('the copy', () => {
  it('has a text for every IntentError and RoomError', () => {
    const codes: (IntentError | RoomError)[] = ['bad_phase', 'not_your_turn', 'no_flips', 'deck_empty', 'no_people', 'no_cake', 'no_target', 'must_act', 'no_task', 'no_crew', 'unknown',
      'bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room'];
    expect(Object.keys(UK.errors).sort()).toEqual([...codes].sort());
    for (const c of codes) expect(errorText(c)).toBe(UK.errors[c as keyof typeof UK.errors]);
    expect(errorText('whatever')).toBe(UK.errors.unknown);
  });
  it('uses no long dashes, no letters of other alphabets, no double spaces, and is never empty', () => {
    expect(ALL.length).toBeGreaterThan(300);
    for (const [k, v] of ALL) {
      expect(v.trim(), k).not.toBe('');
      expect(v, k).not.toMatch(/[—–]/);
      expect(v, k).not.toMatch(/[ыэъё]/i);
      expect(v, k).not.toMatch(/ {2}/);
      expect(v.replace(/Wi-Fi|Node|AP isolation|\{\w+\}/g, ''), k).not.toMatch(k.includes('.id') || k.includes('mood') || k.includes('look') ? /^$/ : /[a-z]/i);
      if (!/id$|mood$|look$/.test(k)) expect(known(v.replace(/\{\w+\}/g, '')), `${k}: ${v}`).toBe(true);
    }
  });
  it('the how-to has at most five short pages and states the numbers of the rules', () => {
    expect(UK.how.length).toBeLessThanOrEqual(5);
    for (const page of UK.how) { expect(page.p.length, page.id).toBeLessThanOrEqual(270); expect(page.ex.length, page.id).toBeLessThanOrEqual(90); }
    const text = UK.how.map((h) => h.p).join(' ');
    expect(text).toContain(`На стежці ${RULES.rowMax} місць`);
    expect(text).toContain(`Біля вогнища ${RULES.homeMax}`);
    expect([RULES.callBase, RULES.flips, RULES.openTasks]).toEqual([2, 1, 3]);           // «до двох людей», «раз за хід», «три справи»
    for (const w of ['до двох людей', 'раз за хід', 'три справи']) expect(text).toContain(w);
    expect(UK.rowAria).toContain(String(RULES.rowMax));
    expect(UK.mySeats).toContain(`/${RULES.homeMax}`);
  });
  it('the first-game hints are ten and short; five result titles', () => {
    const tips = Object.entries(UK.tips);
    expect(tips.length).toBe(10);
    for (const [k, t] of tips) { expect(t.h.length, k).toBeLessThanOrEqual(24); expect(t.p.length, k).toBeLessThanOrEqual(130); }
    expect(UK.titles.length).toBe(5);
  });
  it('the player names we supply fit the name limit', () => {
    for (const n of [UK.defaultName, UK.botNameGreedy, UK.botNameStrong, ...UK.hotseatNames]) expect([...n].length, n).toBeLessThanOrEqual(WIRE_LIMITS.nameChars);
    expect(ROLES.reduce((n, r) => n + ROLE_SIZE[r], 0)).toBe(60);
  });
});
