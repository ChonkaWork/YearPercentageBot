import type { Color, IntentError, MagicFace, OrderId, PieceKind, PlaceId } from '../shared/types';
import type { RoomError } from '../shared/wire';
import { TUNING } from '../engine/tuning';
import { GRID, ROUNDS } from '../shared/constants';

/** Cardinal numerals (nominative) for the how-to text; GRID and ROUNDS are 5..12 at most. */
const WORDS = ['', 'один', 'два', 'три', 'чотири', "п'ять", 'шість', 'сім', 'вісім', "дев'ять", 'десять', 'одинадцять', 'дванадцять'];

/** All user-visible text. Section 8 of docs/PLAN.md is the source. `{x}` marks a placeholder (see `fmt`). */
export const UK = {
  title: 'Чух-Чух Експрес',
  subtitle: 'Grisha Potter and the Enchanted Railway',
  tagline: 'Малюй колію, вези чарівників, обжени кохану людину на один вагон.',
  btnTogether: 'Грати вдвох',
  btnSolo: 'Сам проти бота',
  btnResume: 'Продовжити подорож',
  btnHowTo: 'Як грати',
  btnSettings: 'Налаштування',
  lobbyName: 'Як тебе звати, машиністе?',
  lobbyCreate: 'Створити гру',
  lobbyOpen: 'Відкриті ігри',
  lobbyNone: 'Поки що нікого. Створи гру або попроси код.',
  lobbyCode: 'Маю код',
  lobbyJoin: 'Приєднатися',
  mapTitle: 'Мапа',
  mapSame: 'Однакова для обох',
  mapDifferent: 'Різні мапи (перевірені на рівність)',
  mapNoteSame: 'Мапа однакова для обох',
  mapNoteDifferent: 'Різні мапи, перевірені на рівність',
  lobbyWaiting: 'Чекаємо другого машиніста… Код гри:',
  lobbyNoHub: 'Не бачу хаба. Запусти на ноутбуці `npm run lan` і відкрий адресу з термінала.',
  roundLabel: `Раунд {n} / ${ROUNDS}`,
  /** The same label with the length of the game as a parameter (the night ruleset has 7 rounds, «Пасажири» has ROUNDS). */
  roundOf: 'Раунд {n} / {total}',
  confirm: 'Намалювати',
  done: 'Готово',
  doneHint: 'Спершу використай усі кубики, які можна поставити',
  rotate: 'Обернути',
  mirror: 'Віддзеркалити',
  undo: 'Стерти останнє',
  resetAsk: 'Стерти весь раунд?',
  drawing: 'малює… {n}/4',
  isDone: 'готово',
  waitingOpp: 'Чекаємо, поки {name} домалює',
  willowPrompt: 'Войовнича верба! Обери клітинку на мапі суперника',
  willowWait: 'Вербу посаджено. Чекаємо на суперника…',
  willowGrew: 'На обох мапах виросла верба. Проїхати можна лише тунелем.',
  skipNote: 'Цей кубик нікуди поставити - пропускаємо без штрафу',
  popPair: '+{n} щораунду',
  popOrder: 'Замовлення! +{n}',
  popLoop: 'Коло!',
  roundSummary: {
    title: 'Раунд {n}',
    passengers: 'пасажири',
    halts: 'полустанки',
    order: 'замовлення',
    total: 'разом',
    none: 'цього разу без балів',
  },
  sheetNow: 'зараз',
  sheetTitle: 'Квиткова відомість',
  sheetDeliveries: 'Пасажири',
  sheetHalts: 'Полустанки',
  sheetOrders: 'Замовлення',
  sheetLoose: 'Колії в нікуди',
  sheetTotal: 'Разом',
  netLost: "З'єднання втрачено. Підключаємось…",
  oppLost: 'Суперник відключився - чекаємо',
  resultsWin: 'Перемога! Гріша Поттер знімає кашкета',
  resultsLose: 'Цього разу швидший {name}. Реванш?',
  resultsTie: 'Нічия - обидва машиністи молодці',
  rematch: 'Реванш (інша мапа)',
  rematchSwap: 'Реванш (міняємось мапами)',
  rematchWait: 'Чекаємо згоди суперника…',
  home: 'На головну',
  botName: 'Бот Добрик',
  defaultName: 'Машиніст',
  depot: 'Платформа 9¾',
  colours: {
    r: "Червоні (полум'я)",
    g: 'Зелені (листок)',
    b: 'Сині (місяць)',
    y: 'Жовті (зірка)',
  } satisfies Record<Color, string>,
  err: {
    must_place: 'Ще є кубик, який можна поставити',
    illegal_cell: 'Сюди не можна: колія має до чогось приєднатися',
    die_used: 'Цей кубик уже використано',
    room_full: 'У цій грі вже двоє',
    no_room: 'Гри з таким кодом немає',
    generic: 'Щось пішло не так. Спробуй ще раз',
  },
  set: {
    name: "Ім'я",
    sound: 'Звуки',
    music: 'Музика',
    musicSource: 'Джерело музики',
    haptics: 'Вібрація',
    trainAfter: 'Потяг після рейсу',
    reducedMotion: 'Менше анімацій',
    botLevel: 'Бот',
    mapMode: 'Мапа',
    reset: 'Скинути все',
  },
  setOptions: {
    musicSource: { files: 'Записи', box: 'Чарівна скринька' },
    trainAfter: { ambient: 'Тихо катається', parked: 'Стоїть на станції' },
    reducedMotion: { auto: 'Як у системі', on: 'Так', off: 'Ні' },
    botLevel: { greedy: 'Простий', strong: 'Сильний' },
    mapMode: { same: 'Однакова', different: 'Різні' },
  },
  pieces: {
    straight: 'Пряма',
    curve: 'Поворот',
    switch: 'Стрілка',
    cross: 'Хрестовина',
    dcurve: 'Подвійний поворот',
    halt: 'Полустанок',
    bridge: 'Міст',
    tunnelS: 'Тунель (прямий)',
    tunnelC: 'Тунель (поворот)',
  } satisfies Record<PieceKind, string>,
  magic: {
    bridge: 'Міст',
    tunnel: 'Тунель',
    wand: 'Чарівна паличка',
    owl: 'Сова-листоноша',
    floo: 'Камін (порошок Флу)',
    willow: 'Войовнича верба',
  } satisfies Record<MagicFace, string>,
  magicHints: {
    bridge: 'Пряма колія. Єдине, що можна класти на озеро',
    tunnel: 'Пряма або поворот. Єдине, що проходить крізь ліс і під вербою',
    wand: 'Будь-який шматок колії на твій вибір',
    owl: 'Повтори один із трьох кубиків колії цього раунду',
    floo: 'Постав камін на станції - вона одразу з\'єднана з Платформою 9¾. Раз на гру',
    willow: 'Посади вербу на мапі суперника',
  } satisfies Record<MagicFace, string>,
  places: {
    hogwarts: 'Гоґвортс',
    hogsmeade: 'Гоґсмід',
    diagon: 'Алея Діаґон',
    burrow: 'Барліг',
    hagrid: 'Хатина Геґріда',
    shack: 'Верескли́ва Халупа',
    godric: 'Ґодрикова Долина',
    gringotts: 'Ґрінґотс',
    cauldron: 'Дірявий Казан',
    quidditch: 'Квідичне поле',
    honeydukes: 'Медові руці',
    privet: 'Тисова вулиця, 4',
  } satisfies Record<PlaceId, string>,
  orderTitles: {
    twoLines: 'Дві лінії',
    fourColours: 'Усі барви',
    sixStations: 'Шість зупинок',
    directHogwarts: 'Прямий рейс',
    hogwartsLoop: 'Коло пошани',
    twoBridges: 'Мости над озером',
    twoTunnels: 'Крізь хащі',
    junctions: 'Вузлова станція',
    longLine: 'Довга колія',
    threeHalts: 'Три полустанки',
    tidy: 'Чиста робота',
    square: 'Вокзальна площа',
  } satisfies Record<OrderId, string>,
  // Extra UI strings (moved from src/ui/text.ts, WS4 requests).
  close: 'Закрити',
  next: 'Далі',
  back: 'Назад',
  start: 'Рушаймо!',
  you: 'Ти',
  menu: 'Меню',
  plant: 'Посадити',
  connecting: 'Підключаємось…',
  round: 'Раунд',
  reward: 'Нагорода',
  pairShort: 'Пара',
  yourBoard: 'Твоя мапа',
  winnerTotal: 'балів',
  passengers: 'пасажирів',
  looseEnds: 'Колії в нікуди',
  roundsTable: 'Раунди',
  codeHint: 'Код із 4 літер',
  yourName: 'Твоє ім’я',
  gameOver: 'Кінець подорожі',
  settingsSaved: 'Збережено',
  confirmReset: 'Так, скинути все',
  tapToStart: 'Торкнись, щоб почати',
  hubOffline: 'Хаб не відповідає',
  orderDescriptions: {
    twoLines: 'Перевозь пасажирів двох кольорів одночасно.',
    fourColours: "З'єднай пари станцій усіх чотирьох кольорів.",
    sixStations: 'Доїдь від Платформи 9¾ до всіх восьми станцій.',
    directHogwarts: 'Проклади колію від Платформи 9¾ до Гоґвортсу. Камін не рахується!',
    hogwartsLoop: 'Збудуй коло, яке виїжджає з Гоґвортсу й повертається до нього з іншого боку.',
    twoBridges: 'Два мости над Чорним озером у твоїй мережі.',
    twoTunnels: 'Два тунелі крізь Заборонений ліс (або під вербою) у твоїй мережі.',
    junctions: 'Дві стрілки чи хрестовини, у яких жоден кінець не висить у повітрі.',
    longLine: 'Чотирнадцять шматків колії в одній мережі з Платформою 9¾.',
    threeHalts: 'Три полустанки у твоїй мережі.',
    tidy: 'Вісім шматків колії в мережі й не більше однієї колії в нікуди на всій мапі.',
    square: 'Станція, до якої колії підходять із трьох боків.',
  } satisfies Record<OrderId, string>,
} as const;

/** Ukrainian plural form: one, few (2-4), many. */
export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b >= 2 && b <= 4) return few;
  return many;
}
const pas = (n: number): string => `${n} ${plural(n, 'пасажир', 'пасажири', 'пасажирів')}`;
const bal = (n: number): string => `${n} ${plural(n, 'бал', 'бали', 'балів')}`;

/** The reward line of an order, read from the tuned values. */
export function orderRewardText(t = TUNING): string {
  return `Перший машиніст отримує ${t.ORDER_FIRST}, другий - ${t.ORDER_SECOND}. Упоралися в одному раунді - обоє по ${t.ORDER_FIRST}.`;
}

/** How-to cards. Every number is read from TUNING, so the text follows the balance constants. */
export function howToCards(t = TUNING): { title: string; body: string }[] {
  const ex = 2 * t.DELIVERY + 3 * t.HALT;
  return [
    {
      title: 'Усі на борт!',
      body: `Ви - двоє машиністів чарівної залізниці. Мапа ${GRID}×${GRID} і ${WORDS[ROUNDS] ?? ROUNDS} раундів, щоб розвезти чарівників. Зазвичай мапа однакова для обох. Коли створюєш гру, можна обрати й різні мапи, які ми перевірили на рівність.`,
    },
    {
      title: 'Кубики.',
      body: 'Щораунду падають чотири кубики: три колійні й один чарівний. Вони однакові для обох. Намалюй усі чотири на своїй мапі: обери кубик, тицьни клітинку, оберни, якщо треба, і натисни "Намалювати". Помилився - стирай, поки не натиснув "Готово".',
    },
    {
      title: 'Куди можна.',
      body: 'Новий шматок має хоч одним кінцем торкатися твоєї колії, станції або Платформи 9¾. На озеро лягає тільки міст, крізь ліс і під вербою проходить тільки тунель. Якщо кубик нікуди не стає, він пропадає без штрафу.',
    },
    {
      title: 'Пасажири й полустанки.',
      body: `Кожен колір має дві станції. Щораунду кожна пара, обидві станції якої з'єднані колією з Платформою 9¾, привозить ${pas(t.DELIVERY)}. Що раніше з'єднаєш, то більше раундів вона працює. Кожен полустанок у цій мережі додає ${t.HALT} за раунд. Приклад: з'єднано дві пари й стоять три полустанки, тож за раунд це 2 × ${t.DELIVERY} + 3 × ${t.HALT} = ${ex}.`,
    },
    {
      title: 'Чари.',
      body: 'Камін з\'єднує станцію з платформою без жодної колії, але випадає найбільше раз за гру. Паличка малює що завгодно. Сова повторює колійний кубик. А Войовничу вербу ти садиш на мапі суперника - вибач, кохання, це залізниця.',
    },
    {
      title: 'Замовлення.',
      body: `У кожній грі три замовлення: торкнись, щоб прочитати. Хто виконає замовлення першим, отримує ${bal(t.ORDER_FIRST)}, другий - ${bal(t.ORDER_SECOND)}. Якщо обоє виконали його в одному раунді, обоє отримують по ${bal(t.ORDER_FIRST)}.`,
    },
    {
      title: 'Фінал.',
      body: `Наприкінці кожен кінець колії, що веде в нікуди, забирає ${bal(t.LOOSE_END)}: три таких кінці це -${3 * t.LOOSE_END}. Перемагає той, у кого більше балів, і Гріша Поттер підвезе його до самого Гоґвортсу. Торкнись свого рахунку вгорі - побачиш таблицю по раундах. Після кожного раунду коротко покажемо, звідки взялися бали.`,
    },
  ];
}

/** Fills `{key}` placeholders. Unknown keys are left as written. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Maps an engine or room error to a message; errors without their own text use `err.generic`. */
export function errorText(e: IntentError | RoomError): string {
  const table: Record<string, string> = UK.err;
  return table[e] ?? UK.err.generic;
}
