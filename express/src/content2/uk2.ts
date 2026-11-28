// All user-visible text of «Нічний рейс» (PLAN-V2 section 9). `{x}` marks a placeholder (see `fmt2`).
// Numbers that equal a rule constant are rendered from `shared/constants2` (V7 re-copies them after tuning).
// v1 strings are reused by reference from `content/uk.ts` by the UI (confirm, done, doneHint, rotate, mirror, undo,
// resetAsk, drawing, isDone, waitingOpp, skipNote, netLost, oppLost, rematchWait, home, botName, defaultName,
// roundLabel, err.must_place, err.die_used, err.generic, lobby strings); content2 may not import them itself.
import {
  CASTLE_FULL, NET_SCALE, QUEST_FIRST, QUEST_N, QUEST_SECOND, RIBBON, SPECIALS_PER_GAME, SPECIALS_PER_ROUND,
} from '../shared/constants2';
import type { Kind2, MagicFace2, Net, QuestId } from '../shared/types2';

/** Fills `{key}` placeholders. Unknown keys are left as written. */
export function fmt2(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

const NUM_WORDS = ['нуль', 'один', 'два', 'три', 'чотири', "п'ять", 'шість', 'сім', 'вісім', "дев'ять", 'десять',
  'одинадцять', 'дванадцять', 'тринадцять', 'чотирнадцять'];
const word = (n: number): string => NUM_WORDS[n] ?? String(n);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** Plural of "бал" after a number (1 бал, 2-4 бали, otherwise балів). */
const bal = (n: number): string => (n % 10 === 1 && n % 100 !== 11 ? 'бал' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'бали' : 'балів');

export const UK2 = {
  // ---- 9.1 interface ------------------------------------------------------------------------------------------
  rulesLabel: 'У що граємо?',
  rulesPax: 'Пасажири',
  rulesPaxHint: 'У кожного своя мапа. Пасажири дають бали щораунду.',
  rulesNight: 'Нічний рейс',
  rulesNightHint: 'Колії й дороги на спільній мапі. Бали відкриваються лише наприкінці.',
  nightTagline: 'Потяг до Гоґсміда, автобус до Барлогу, а хто кого обігнав - покаже останній конверт.',
  dieRail: 'Колійний кубик',
  dieRoad: 'Дорожній кубик',
  dieFree: 'Мандрівний кубик',
  dieMagic: 'Чарівний кубик',
  netRail: 'колія',
  netRoad: 'дорога',
  trainName: 'Гоґвортс-експрес',
  busName: 'Лицарський автобус',
  pickNet: 'Колія чи дорога?',
  pickOwl: 'Що повторити?',
  pickWand: 'Що намалювати?',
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
  popCastleFull: 'Усі вікна Гоґвортсу світяться!',
  questSheetReward: 'Перший отримує {a}, другий - {b}. Упоралися в одному раунді - обоє по {a}. Бали додадуться наприкінці.',
  questMine: 'ти: раунд {n}',
  questOpp: '{name}: раунд {n}',
  questNobody: 'ще ніхто',
  notebookBtn: 'Записник',
  notebookTitle: 'Мій записник',
  notebookSub: 'Тут лише твоя мапа. Що в суперника - покаже фінал.',
  nbNetworks: 'Мережі',
  nbNetworkRow: '{n} зупинок: {p}',
  nbNoNetworks: 'поки жодної мережі з двох зупинок',
  nbRail: 'Найдовша колія',
  nbRoad: 'Найдовша дорога',
  nbCells: '{n} клітинок',
  nbCastle: 'Вікна Гоґвортсу',
  nbCastleRow: 'світиться {n} з 9',
  nbQuests: 'Завдання',
  nbLoose: 'Обірвані кінці',
  nbRibbon: 'Стрічки: ?',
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
  revCastle: 'Вікна Гоґвортсу',
  revNetworks: 'Мережі',
  revRoad: 'Найдовша дорога',
  revRail: 'Найдовша колія',
  revRibbons: 'Стрічки',
  revQuests: 'Завдання',
  revLoose: 'Обірвані кінці',
  revTotal: 'Разом',
  revBoardOf: 'Мапа: {name}',
  revWindows: '{n} з 9 вікон',
  revCastleFull: "Усі дев'ять вікон: +{p}",
  revStops: '{n} зупинок - {p}',
  revNetworksRest: 'Ще мереж: {n} - разом {p}',
  revNoNetworks: 'Жодної мережі з двох зупинок',
  revCells: '{n} клітинок',
  revNoLine: 'Тут порожньо',
  revRibbonRail: 'Стрічка за найдовшу колію',
  revRibbonRoad: 'Стрічка за найдовшу дорогу',
  revRibbonWin: '{name}: +{p}',
  revRibbonTie: 'Однаково! Обом по {p}',
  revRibbonNone: 'Закоротко. Стрічка лишається в скриньці',
  revQuestFirst: 'перший, раунд {n}: +{p}',
  revQuestSecond: 'другий, раунд {n}: +{p}',
  revQuestNone: 'не виконано',
  revLooseNone: 'Жодного обірваного кінця. Чиста робота!',
  revLooseCount: '{n} обірваних: -{p}',
  revHidden: '?',
  revSkip: 'Пропустити',
  revTapHint: 'Торкнись, щоб пришвидшити',
  revReplay: 'Переглянути ще раз',
  results2Win: 'Перемога! Гріша Поттер знімає кашкета',
  results2Lose: 'Цього разу попереду {name}. Реванш?',
  results2Tie: 'Нічия - обидва молодці',
  results2Margin: 'Різниця: {n}',
  results2TieBreak: 'За балами рівно. Вирішили обірвані кінці та найбільша мережа',
  rematch2: 'Реванш (нова мапа)',
  roomBadgePax: 'Пасажири',
  roomBadgeNight: 'Нічний рейс',
  castleName: 'Гоґвортс',
  err2: {
    occupied: 'Тут уже щось намальовано',
    mismatch: "Колію з дорогою з'єднує тільки пересадка",
    no_link: 'Шматок має продовжувати твою колію чи дорогу або починатися від зупинки на краю мапи',
    special_round: 'У цьому раунді особливий шматок уже був',
    special_limit: 'Усі особливі шматки на цю гру використано',
    special_used: 'Цей малюнок уже використано',
    bad_kind: 'Цей кубик такого не малює',
  },
  set: {
    hints: 'Підказки в записнику (Так · Ні)',
    ruleset: 'Режим (Пасажири · Нічний рейс)',
  },

  // ---- 9.2 pieces, faces, places ----------------------------------------------------------------------------
  /** Piece names (table of PLAN-V2 2.2). */
  kind: {
    railS: 'Пряма колія', railC: 'Поворот колії', railT: 'Стрілка',
    roadS: 'Пряма дорога', roadC: 'Поворот дороги', roadT: 'Розвилка',
    stS: 'Пересадка', stC: 'Пересадка на розі', via: 'Віадук',
    kingsX: 'Вузол «Кінгс-Крос»', kazan: 'Двір «Дірявого Казана»', weave: 'Розминка',
    twinRail: 'Подвійна колія', twinRoad: 'Подвійний віраж', duo: 'Дві пересадки',
  } satisfies Record<Kind2, string>,
  /** Magic die faces (table of PLAN-V2 2.3). */
  face: {
    stS: 'Пересадка', stC: 'Пересадка на розі', via: 'Віадук', owl: 'Сова-листоноша', wand: 'Чарівна паличка',
  } satisfies Record<MagicFace2, string>,
  hint: {
    free: 'Форма задана. А колія це буде чи дорога - вирішуєш ти.',
    stS: "Пересадка: з одного боку під'їжджає потяг, з іншого - автобус.",
    stC: 'Пересадка на розі: колія й дорога сходяться під кутом. Можна віддзеркалити.',
    via: "Віадук: колія йде мостом над дорогою. Вони не з'єднані.",
    owl: 'Сова повторює будь-який з трьох інших кубиків цього раунду.',
    wand: 'Паличка малює будь-який звичайний шматок: колію, дорогу, пересадку чи віадук.',
    kingsX: "Колія йде наскрізь, збоку під'їжджає дорога. Усе з'єднано пересадкою.",
    kazan: "Дорога йде наскрізь, збоку під'їжджає колія. Усе з'єднано пересадкою.",
    weave: "Поворот колії й поворот дороги в одній клітинці. Вони не з'єднані.",
    twinRail: 'Два окремі повороти колії в одній клітинці.',
    twinRoad: 'Два окремі повороти дороги в одній клітинці.',
    duo: 'Дві окремі пересадки на двох кутах клітинки.',
  },

  // ---- 9.3 quests -------------------------------------------------------------------------------------------
  questTitle: {
    express: 'Гоґвортс-експрес',
    nightBus: 'Маршрут Лицарського автобуса',
    crossTown: 'На матч із пересадкою',
    fiveStops: "П'ять зупинок",
    fourSides: 'Чотири сторони світу',
    heart: 'Серце замку',
    threeTransfers: 'Три пересадки',
    ring: 'Кільцева',
    tidy: 'Чиста робота',
    longBoth: 'Довга колія, довга дорога',
  } satisfies Record<QuestId, string>,
  questDesc: {
    express: "З'єднай Платформу 9¾ з Гоґсмідом самими коліями, без жодної пересадки.",
    nightBus: "З'єднай Дірявий Казан із Тисовою вулицею самими дорогами.",
    crossTown: "Візлі їдуть на квідич: з'єднай Барліг із Квідичним полем в одну мережу. Без пересадки не обійтися.",
    fiveStops: `Одна мережа, що з'єднує ${word(QUEST_N.fiveStops)} зупинок.`,
    fourSides: 'Одна мережа з зупинками на всіх чотирьох краях мапи.',
    heart: 'Пересадка в самому центрі Гоґвортсу, до якої доїжджає транспорт.',
    threeTransfers: `${cap(word(QUEST_N.threeTransfers))} пересадки, у яких жоден кінець не обірваний.`,
    ring: 'Замкнене кільце: маршрут, що повертається сам у себе.',
    tidy: `${cap(word(QUEST_N.tidyPieces))} шматків на мапі й жодного обірваного кінця наприкінці раунду.`,
    longBoth: `І колія, і дорога завдовжки щонайменше ${word(QUEST_N.longBoth)} клітинок.`,
  } satisfies Record<QuestId, string>,
} as const;

/** The reward line of the quest sheet, rendered from the constants. */
export function questRewardText(): string {
  return fmt2(UK2.questSheetReward, { a: `${QUEST_FIRST} ${bal(QUEST_FIRST)}`, b: `${QUEST_SECOND} ${bal(QUEST_SECOND)}` });
}
export function specialsHintText(): string { return fmt2(UK2.specialsHint, { max: SPECIALS_PER_GAME }); }
export function specialsCountText(n: number): string { return fmt2(UK2.specialsCount, { n, max: SPECIALS_PER_GAME }); }

/** Text for an engine error that has its own v2 string; null means the UI falls back to the v1 `errorText`. */
export function errorText2(e: string): string | null {
  const table: Record<string, string> = UK2.err2;
  return table[e] ?? null;
}

export interface HowTo2Card { title: string; body: string }

/** The six how-to cards (PLAN-V2 9.4). Numbers come from the constants. */
export function howTo2Cards(): HowTo2Card[] {
  const n = NET_SCALE;
  return [
    {
      title: 'Одна мапа, дві мережі.',
      body: `Ви обоє малюєте на однаковій мапі 7×7. На краях десять зупинок: до п'яти ходить ${UK2.trainName} коліями, до п'яти - ${UK2.busName} дорогами. Кубики теж однакові для обох. Різницю зробить лише те, як ви намалюєте.`,
    },
    {
      title: 'Чотири кубики.',
      body: 'Щораунду падають колійний, дорожній, мандрівний і чарівний кубики. Мандрівний показує форму, а колія це чи дорога - обираєш ти. Чарівний дає пересадку, віадук, сову або паличку. Намалюй усі чотири: обери кубик, торкнись клітинки, оберни чи віддзеркаль і натисни "Намалювати".',
    },
    {
      title: 'Куди можна.',
      body: 'Новий шматок має продовжувати твою колію чи дорогу або починатися від зупинки на краю. Колію з дорогою напряму не з\'єднати - тільки через пересадку. Кубик, який нікуди не стає, пропадає без штрафу.',
    },
    {
      title: 'Особливі шматки.',
      body: `Унизу - ряд із шести особливих шматків. Це твій запас: ${word(SPECIALS_PER_ROUND)} на раунд, ${word(SPECIALS_PER_GAME)} на всю гру, кожен малюнок лише раз. Вони не замінюють кубик, а додаються до нього. Бережи їх на вирішальний момент.`,
    },
    {
      title: 'За що бали.',
      body: `Мережа, що з'єднує зупинки: що більше зупинок, то щедріше (2 зупинки - ${n[2]} ${bal(n[2])}, 5 - ${n[5]}, усі 10 - ${n[10]}). Найдовша колія й найдовша дорога: бал за клітинку, а в кого довша - ще й стрічка на ${RIBBON} ${bal(RIBBON)}. Кожне вікно Гоґвортсу в центрі, до якого доїхав транспорт, - бал. Три завдання: першому ${QUEST_FIRST}, другому ${QUEST_SECOND}. Кожен обірваний кінець - мінус бал. Край мапи пробачає.`,
    },
    {
      title: 'Конверти.',
      body: 'Під час гри балів ніхто не бачить, а хід суперника відкривається лише після раунду. Свою мапу можна порахувати в записнику. Після сьомого раунду ви разом відкриваєте конверти: вікна, мережі, дорога, колія, стрічки, завдання - і насамкінець мінуси. До останнього рядка нічого не вирішено.',
    },
  ];
}

/** Names of the two nets. */
export const NET_NAME: Record<Net, string> = { rail: UK2.netRail, road: UK2.netRoad };
/** Full-castle bonus text helper (`revCastleFull` with the constant filled in). */
export const castleFullText = (): string => fmt2(UK2.revCastleFull, { p: CASTLE_FULL });
