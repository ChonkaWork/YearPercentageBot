// All user-visible text of «Нічний рейс» in its classic form. `{x}` marks a placeholder (see `fmt2`).
// Numbers that equal a rule constant are rendered from `shared/constants2`.
// v1 strings are reused by reference from `content/uk.ts` by the UI (confirm, done, doneHint, rotate, mirror, undo,
// resetAsk, drawing, isDone, waitingOpp, skipNote, netLost, oppLost, rematchWait, home, botName, defaultName,
// roundLabel, err.must_place, err.die_used, err.generic, lobby strings); content2 may not import them itself.
import { NETWORK_POINTS, SPECIALS_PER_GAME, SPECIALS_PER_ROUND } from '../shared/constants2';
import type { Kind2, Net } from '../shared/types2';

/** Fills `{key}` placeholders. Unknown keys are left as written. */
export function fmt2(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

const NUM_WORDS = ['нуль', 'один', 'два', 'три', 'чотири', "п'ять", 'шість', 'сім', 'вісім', "дев'ять", 'десять',
  'одинадцять', 'дванадцять', 'тринадцять', 'чотирнадцять'];
const word = (n: number): string => NUM_WORDS[n] ?? String(n);
/** Plural of "бал" after a number (1 бал, 2-4 бали, otherwise балів). */
const bal = (n: number): string => (n % 10 === 1 && n % 100 !== 11 ? 'бал' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'бали' : 'балів');

export const UK2 = {
  // ---- interface -----------------------------------------------------------------------------------------------
  rulesLabel: 'У що граємо?',
  rulesPax: 'Пасажири',
  rulesPaxHint: 'У кожного своя мапа. Пасажири дають бали щораунду.',
  rulesNight: 'Нічний рейс',
  rulesNightHint: 'Колії й дороги на спільній мапі. Бали відкриваються лише наприкінці.',
  nightTagline: 'Потяг до Гоґсміда, автобус до Барлогу, а хто кого обігнав - покаже останній конверт.',
  dieRoute: 'Кубик маршруту',
  dieSpecial: 'Кубик пересадки',
  netRail: 'колія',
  netRoad: 'дорога',
  trainName: 'Гоґвортс-експрес',
  busName: 'Лицарський автобус',
  flip: 'Віддзеркалити',
  specialsTitle: 'Особливі шматки',
  specialsCount: '{n} з {max}',
  specialsHint: 'Один на раунд, {max} на гру. Кожен малюнок - лише раз.',
  specialUsedMark: 'уже намальовано',
  dieDead: 'нікуди поставити',
  oppHidden: 'Хід суперника побачиш після раунду',
  oppFullTitle: 'Мапа: {name} (після раунду {n})',
  roundEndToast: 'Раунд {n} позаду. Бали - у запечатаному конверті.',
  lastRoundToast: 'Останній раунд!',
  popLink: 'Новий рейс: {a} - {b}',
  notebookBtn: 'Записник',
  notebookTitle: 'Мій записник',
  notebookSub: 'Тут лише твоя мапа. Що в суперника - покаже фінал.',
  nbNetworks: 'Мережі',
  nbNetworkRow: '{n} зупинок: {p}',
  nbNoNetworks: 'поки жодної мережі з двох зупинок',
  nbRail: 'Найдовша залізниця',
  nbRoad: 'Найдовше шосе',
  nbCells: '{n} клітинок',
  nbCentre: 'Центр',
  nbCentreRow: 'заповнено {n} з 9',
  nbErrors: 'Помилки',
  nbErrorsRow: '{n} кінців нікуди не ведуть',
  nbNoTotal: 'Разом? А це вже інтрига.',
  nbHintsOff: 'Підказки вимкнено. Рахуй сам, як у справжньому записнику.',
  nbScaleTitle: 'Скільки дає мережа',
  nbScaleHead: 'Зупинок / Балів',
  nbTapHint: 'Торкнись рядка, щоб побачити це на мапі',
  sealedTitle: 'Сім раундів позаду',
  sealedText: 'Мапи домальовано, конверти запечатано. Відкриваємо разом?',
  btnReady: 'Відкрити конверти',
  readyMine: 'Твій конверт готовий',
  readyWait: 'Чекаємо, поки {name} теж буде готовий…',
  readyOpp: '{name} уже чекає на тебе',
  revCentre: 'Центр',
  revNetworks: 'Мережі',
  revRoad: 'Найдовше шосе',
  revRail: 'Найдовша залізниця',
  revErrors: 'Помилки',
  revTotal: 'Разом',
  revBoardOf: 'Мапа: {name}',
  revCentreCells: '{n} з 9 клітинок',
  revStops: '{n} зупинок - {p}',
  revNetworksRest: 'Ще мереж: {n} - разом {p}',
  revNoNetworks: 'Жодної мережі з двох зупинок',
  revCells: '{n} клітинок',
  revNoLine: 'Тут порожньо',
  revErrorsNone: 'Жодної помилки. Чиста робота!',
  revErrorsCount: '{n} помилок: -{p}',
  revHidden: '?',
  revSkip: 'Пропустити',
  revTapHint: 'Торкнись, щоб пришвидшити',
  revReplay: 'Переглянути ще раз',
  results2Win: 'Перемога! Гріша Поттер знімає кашкета',
  results2Lose: 'Цього разу попереду {name}. Реванш?',
  results2Tie: 'Нічия - обидва молодці',
  results2Margin: 'Різниця: {n}',
  results2TieBreak: 'За балами рівно. Вирішили помилки: у кого менше, той і виграв',
  rematch2: 'Реванш',
  roomBadgePax: 'Пасажири',
  roomBadgeNight: 'Нічний рейс',
  err2: {
    occupied: 'Тут уже щось намальовано',
    no_link: 'Шматок має одним кінцем продовжувати твою колію чи дорогу того ж виду або починатися від зупинки такого ж виду на краю мапи',
    special_round: 'У цьому раунді особливий шматок уже був',
    special_limit: 'Усі особливі шматки на цю гру використано',
    special_used: 'Цей малюнок уже використано',
    bad_kind: 'Цей кубик такого не малює',
  },
  set: {
    hints: 'Підказки в записнику (Так · Ні)',
    ruleset: 'Режим (Пасажири · Нічний рейс)',
  },

  // ---- pieces and places -------------------------------------------------------------------------------------
  kind: {
    railS: 'Пряма колія', railC: 'Поворот колії', railT: 'Стрілка',
    roadS: 'Пряма дорога', roadC: 'Поворот дороги', roadT: 'Розвилка',
    stS: 'Пересадка', stC: 'Пересадка на розі', via: 'Віадук',
    roadFork: 'Дворик «Дірявого Казана»', railFork: 'Вузол «Кінгс-Крос»', roadCross: 'Нічне перехрестя',
    railCross: 'Залізнична зірка', stCorner: 'Кутовий вокзал', stThrough: 'Вокзал на перехресті',
  } satisfies Record<Kind2, string>,
  hint: {
    stS: "Пересадка: з одного боку під'їжджає потяг, з іншого - автобус.",
    stC: 'Пересадка на розі: колія й дорога сходяться під кутом. Можна віддзеркалити.',
    via: "Віадук: колія йде мостом над дорогою. Вони не з'єднані.",
    roadFork: "Дорога з трьох боків, колія з четвертого. Усе з'єднано пересадкою.",
    railFork: "Колія з трьох боків, дорога з четвертого. Усе з'єднано пересадкою.",
    roadCross: 'Дорожнє перехрестя на чотири боки. Лінія може пройти крізь нього двічі.',
    railCross: 'Залізничний хрест на чотири боки. Лінія може пройти крізь нього двічі.',
    stCorner: 'Дві дороги на сусідніх боках і дві колії на решті двох. Посередині пересадка.',
    stThrough: 'Дорога навскіс по одній осі, колія - по другій. Посередині пересадка.',
  },
} as const;

export function specialsHintText(): string { return fmt2(UK2.specialsHint, { max: SPECIALS_PER_GAME }); }
export function specialsCountText(n: number): string { return fmt2(UK2.specialsCount, { n, max: SPECIALS_PER_GAME }); }

/** Text for an engine error that has its own v2 string; null means the UI falls back to the v1 `errorText`. */
export function errorText2(e: string): string | null {
  const table: Record<string, string> = UK2.err2;
  return table[e] ?? null;
}

export interface HowTo2Card { title: string; body: string }

/** The six how-to cards. Numbers come from the constants. */
export function howTo2Cards(): HowTo2Card[] {
  const n = NETWORK_POINTS;
  const last = n.length - 1;
  return [
    {
      title: 'Одна мапа, дванадцять зупинок.',
      body: `Ви обоє малюєте на однаковій мапі 7×7. На краях дванадцять зупинок, по три з кожного боку: шість для ${UK2.trainName} коліями і шість для ${UK2.busName} дорогами. Кубики теж однакові для обох. Різницю зробить лише те, як ви намалюєте.`,
    },
    {
      title: 'Чотири кубики.',
      body: 'Щораунду падають три однакові кубики маршруту: кожен показує пряму, поворот або розвилку, колії чи дороги. Четвертий кубик дає пересадку, пересадку на розі або віадук. Намалюй усі чотири: обери кубик, торкнись клітинки, оберни чи віддзеркаль і натисни "Намалювати".',
    },
    {
      title: 'Куди можна.',
      body: 'Новий шматок має одним кінцем продовжувати твою колію чи дорогу того ж виду або починатися від зупинки такого ж виду на краю. Колію з дорогою з\'єднує тільки пересадка. Решта кінців може торкатися чужого виду, вони просто не з\'єднуються, а мінус бал буде наприкінці. Кубик, який нікуди не стає, пропадає без штрафу.',
    },
    {
      title: 'Особливі шматки.',
      body: `Унизу - ряд із шести особливих шматків. Це твій запас: ${word(SPECIALS_PER_ROUND)} на раунд, ${word(SPECIALS_PER_GAME)} на всю гру, кожен малюнок лише раз. Вони не замінюють кубик, а додаються до нього, у будь-якому раунді. Бережи їх на вирішальний момент.`,
    },
    {
      title: 'За що бали.',
      body: `Мережа, що з'єднує різні зупинки: що більше зупинок, то щедріше (2 зупинки - ${n[2]} ${bal(n[2])}, 5 - ${n[5]}, усі ${last} - ${n[last]}). Найдовше шосе й найдовша залізниця: бал за кожну клітинку, повз яку проходить лінія. Лінія може перетинати себе, але кожен відрізок - лише раз. Кожна заповнена клітинка в центрі - бал. Кожен кінець, що нікуди не веде й не дивиться на край мапи, - мінус бал. Рівні бали вирішують помилки.`,
    },
    {
      title: 'Конверти.',
      body: 'Під час гри балів ніхто не бачить, а хід суперника відкривається лише після раунду. Свою мапу можна порахувати в записнику. Після сьомого раунду ви разом відкриваєте конверти: мережі, шосе, залізниця, центр - і насамкінець помилки. До останнього рядка нічого не вирішено.',
    },
  ];
}

/** Names of the two nets. */
export const NET_NAME: Record<Net, string> = { rail: UK2.netRail, road: UK2.netRoad };
