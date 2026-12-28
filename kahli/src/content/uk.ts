// Every UI string of «Кахлі» (final copy).
// `{name}`-style placeholders are filled by `fmt`.
// {tiles} takes a counted phrase made with tilesText(n, color), e.g. '3 риби';
// {points} takes plural(n, NOUNS.point), e.g. '5 балів'; every other placeholder takes a plain value.
// Builders do not reword anything here: if a string looks wrong, report it in docs/DEVIATIONS.md.
//
// The words of the game (docs/PLAN.md 4). Few on purpose, and each one is also drawn on the screen:
//   кахля (tile) · лоток (tray, five of them) · середина (the middle of the table) · півник (the first-move marker)
//   полиця (one of my five shelves) · піч (the 5x5 stove) · черепки (the penalty row) · мішок, ящик (supply, used tiles)
//   коло (round) · бали (points)
import type { Color } from '../shared/types.ts';

export const UK = {
  // ---- app, title ----
  appTitle: 'Кахлі',
  appSubtitle: 'Гра на двох: хто гарніше викладе піч',
  titleTagline: 'Беріть кахлі з лотків, складайте на полиці й викладайте ними піч. Що більше кахель поруч, то більше балів.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Гончар',
  btnCreate: 'Нова гра на двох',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися до гри',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  openRoomEmpty: 'Гра {code} · там поки нікого',
  openRoomFree: 'піч без малюнка',
  noOpenRooms: 'Поки що жодної. Створи гру, і другий гравець побачить її тут.',
  soloTitle: 'Гра з ботом',
  btnBotGreedy: 'Підмайстер Гриць · бере, що ближче',
  btnBotStrong: 'Майстриня Явдоха · рахує наперед',
  botNameGreedy: 'Гриць',
  botNameStrong: 'Явдоха',
  btnHotseat: 'Удвох на одному телефоні',
  btnHowTo: 'Як грати',
  howItWorks: 'Два телефони в одній Wi-Fi. Партія триває хвилин двадцять.',
  // setup
  setupTitle: 'Яка піч',
  setupPainted: 'Із малюнком',
  setupPaintedSub: 'Місце кожної кахлі намальоване. Для перших партій.',
  setupFree: 'Без малюнка',
  setupFreeSub: 'Місце в ряду обираєш на свій розсуд. Складніше.',
  hintsToggle: 'Підказки під час гри',
  hintsOn: 'увімкнено',
  hintsOff: 'вимкнено',

  // ---- connection ----
  connecting: 'Шукаємо гру на ноутбуці…',
  reconnecting: 'Зв\'язок зник. Повертаємось…',
  offline: 'Немає зв\'язку з ноутбуком. Перевір Wi-Fi і чи запущено гру на ноутбуці.',
  partnerAway: '{name} зникає зі зв\'язку. Чекаємо…',
  partnerBack: '{name} знову тут.',
  btnLeave: 'Вийти з гри',
  leaveConfirm: 'Вийти? Гра збережеться, і до неї можна повернутися з цим самим кодом.',
  leaveConfirmLocal: 'Вийти? Цю партію буде збережено на цьому телефоні.',
  btnYes: 'Так',
  btnNo: 'Ні',
  btnBack: 'Назад',
  btnClose: 'Закрити',
  btnNext: 'Далі',
  btnGotIt: 'Зрозуміло',

  // ---- lobby ----
  lobbyTitle: 'Чекаємо на другого гравця',
  lobbyCode: 'Код гри: {code}',
  lobbyWaiting: 'Хай відкриє цю саму адресу на своєму телефоні й натисне на гру у списку.',
  lobbyPainted: 'Піч із малюнком',
  lobbyFree: 'Піч без малюнка',
  seatYou: 'ти',
  seatEmpty: 'вільне місце',

  // ---- game: top bar ----
  you: 'Ти',
  turnYours: 'Твій хід',
  turnTheirs: 'Ходить {name}',
  turnBot: '{name} думає…',
  turnTiling: 'Викладаємо піч',
  turnPlaceYours: 'Обери місце',
  turnPlaceTheirs: '{name} обирає місце',
  roundChip: 'Коло {n}',
  lastRoundChip: 'Останнє коло',
  scoreAria: '{name}: {points}',

  // ---- game: zone labels (always on the screen, small) ----
  zoneTrays: 'Лотки',
  zoneCenter: 'Середина',
  zoneShelves: 'Полиці',
  zoneStove: 'Піч',
  zoneFloor: 'Черепки: штраф',
  zoneOpp: 'Суперник',
  centerEmpty: 'Сюди з\'їжджає все, що лишилося на лотку',
  centerEmptyRooster: 'Тут поки лише півник',
  bagLine: 'У мішку: {n}',
  boxLine: 'У ящику: {n}',
  bagTitle: 'Мішок і ящик',
  bagText: 'З мішка наповнюють лотки на початку кола. Використані й розбиті кахлі йдуть у ящик. Мішок спорожнів: усе з ящика пересипають назад.',
  bagRowBag: 'У мішку',
  bagRowBox: 'У ящику',

  // ---- game: aria and small labels ----
  trayAria: 'Лоток {n}: {tiles}',
  trayEmptyAria: 'Лоток {n}: порожній',
  centerAria: 'Середина: {tiles}',
  groupAria: '{tiles}: узяти',
  shelfAria: 'Полиця {n}: {have} із {size}',
  shelfEmptyAria: 'Полиця {n}: порожня, місць {size}',
  floorAria: 'Черепки: зайнято {n} із 7, штраф {points}',
  stoveCellAria: 'Піч, ряд {row}, місце {col}: {what}',
  stoveCellEmpty: 'порожньо',
  stoveCellFor: 'тут буде {kind}',
  roosterName: 'Півник',
  roosterShort: 'перший хід',
  roosterAbout: 'Півник дістається тому, хто цього кола першим бере із середини. Він займає одне місце в черепках (мінус бал), зате наступне коло починаєш ти.',
  roosterWith: 'Півник: {name}',
  oppAria: '{name}: подивитися ближче',
  oppTitle: 'Дошка: {name}',
  oppClose: 'До своєї дошки',

  // ---- game: the action bar says what can be done now ----
  hintPick: 'Торкнися кахель одного малюнка: на лотку або в середині.',
  hintPickFirst: 'Твій хід перший. Торкнися кахель одного малюнка на будь-якому лотку.',
  hintChooseShelf: '{tiles}: тепер обери полицю.',
  hintChooseShelfOnlyFloor: '{tiles}: жодна полиця їх не візьме. Лишаються черепки.',
  hintWait: 'Ходить {name}. Поки що можна роздивитися дошки.',
  hintWaitBot: '{name} думає…',
  hintPlace: 'Ряд {row}: обери місце на печі для кахлі ({kind}).',
  hintPlaceWait: '{name} обирає місце на печі.',
  // the preview line before confirming a pick (the arithmetic in plain words)
  previewAllFit: 'На полицю {n}: {tiles}. Усе вміститься.',
  previewCompletes: 'На полицю {n}: {tiles}. Полиця буде повна!',
  previewBroke: 'На полицю {n} стане {placed}, розіб\'ється {broke}.',
  previewFloorOnly: 'Усе в черепки: розіб\'ється {broke}.',
  previewSpilled: 'Ще {n} не має де впасти: підуть у ящик без штрафу.',
  previewRooster: 'Забираєш півника: ще −1, зате наступне коло починаєш ти.',
  previewRoosterFree: 'Забираєш півника: черепки вже повні, тож без штрафу. Наступне коло починаєш ти.',
  previewPenalty: 'Штраф цього кола: −{before} → −{after}',
  previewPenaltySame: 'Штраф цього кола: −{after}',
  previewNoPenalty: 'Без штрафу.',
  previewPushed: 'Решта з лотка ({tiles}) поїде на середину.',
  previewStuck: 'Обережно: у ряду {row} вже немає місця для цього малюнка. Повна полиця розіб\'ється.',
  btnConfirmShelf: 'Поставити',
  btnConfirmFloor: 'Розбити',
  btnUndo: 'Назад',
  btnConfirmPlace: 'Покласти сюди · +{n}',
  // why a shelf does not light up (toast on tapping it)
  whyShelfFull: 'Ця полиця вже повна.',
  whyShelfColor: 'На цій полиці вже інший малюнок. На полиці лежить лише один.',
  whyRowHas: 'У цьому ряду печі такий малюнок уже є.',
  whyNotYourTurn: 'Зараз не твій хід.',
  whyPickFirst: 'Спершу обери кахлі на лотку або в середині.',
  whyBadCell: 'Сюди не можна: місце зайняте або в цьому стовпці такий малюнок уже є.',

  // ---- hints for the first game (shown once each; `hintsToggle` switches them off) ----
  tips: {
    firstPick: { h: 'Як брати', p: 'Торкнися кахель одного малюнка: забереш усі такі з цього лотка. Решта з лотка з\'їде на середину.' },
    chooseShelf: { h: 'Куди класти', p: 'Обери одну полицю. Коли полиця повна, наприкінці кола одна кахля з неї стає на піч у тому самому ряду.' },
    overflow: { h: 'Зайве б\'ється', p: 'Кахлі, що не вмістилися на полиці, падають у черепки й забирають бали. Скільки саме, написано під кожним місцем.' },
    center: { h: 'Середина', p: 'Із середини беруть так само: усі кахлі одного малюнка. Хто бере звідси першим, забирає й півника.' },
    rooster: { h: 'Півник', p: 'Півник займає одне місце в черепках, тобто коштує бал. Зате в наступному колі перший хід твій.' },
    tiling: { h: 'Кінець кола', p: 'Лотки й середина порожні. Тепер кожна повна полиця віддає одну кахлю на піч, решта з неї йде в ящик. Неповні полиці чекають далі.' },
    scoring: { h: 'Як рахуються бали', p: 'Нова кахля рахує всі кахлі поспіль у своєму ряду й у своєму стовпці, разом із собою. Стоїть сама: 1 бал.' },
    floor: { h: 'Черепки', p: 'Після печі знімаються бали за черепки. Нижче нуля рахунок не падає. Черепки прибирають, і нове коло починається з чистого.' },
    lastRound: { h: 'Останнє коло', p: 'На чиїйсь печі є повний ряд. Гра закінчиться, щойно це коло дограють. Потім додадуться бонуси.' },
    freePlace: { h: 'Піч без малюнка', p: 'Обери місце в цьому ряду. Правило одне: у кожному стовпці кожен малюнок лише раз. Числа на місцях показують, скільки балів дасть кахля.' },
  },
  tipsOff: 'Не показувати підказки',
  tipsOffDone: 'Підказки вимкнено. Увімкнути можна на головному екрані.',

  // ---- end of a round: the stove is tiled step by step ----
  tilingTitle: 'Кінець кола {n}',
  tilingBoardYours: 'Твоя піч',
  tilingBoardTheirs: 'Піч: {name}',
  tilingShelf: 'Полиця {n} повна: {kind} стає на піч.',
  tilingAlone: 'Сусідів немає: +1',
  tilingRow: 'У ряду {h} поспіль: +{h}',
  tilingCol: 'У стовпці {v} поспіль: +{v}',
  tilingBoth: 'У ряду {h} поспіль і в стовпці {v} поспіль: {h} + {v} = +{n}',
  tilingNothing: 'Жодної повної полиці: піч без змін.',
  tilingStays: 'Неповні полиці чекають наступного кола.',
  tilingDump: 'Полиця {n}: для кахлі ({kind}) у цьому ряду немає місця. Уся полиця йде в черепки.',
  tilingFloor: 'Черепки: {sum} = −{n}',
  tilingFloorClamp: 'Черепки: {sum} = −{n}, але нижче нуля рахунок не падає: знято {lost}.',
  tilingFloorNone: 'Черепків немає: без штрафу.',
  tilingRoosterWord: 'півник',
  tilingScore: '{before} → {after}',
  tilingSkip: 'Пропустити',
  tilingNextRound: 'Коло {n}. Починає {name}.',
  tilingNextRoundYou: 'Коло {n}. Починаєш ти.',
  tilingRowDone: 'Повний ряд! Це коло останнє.',

  // ---- game: log ----
  btnLog: 'Хід за ходом',
  btnHelp: 'Як грати',
  logTitle: 'Хід за ходом',
  logEmpty: 'Ще ніхто не ходив.',
  logRound: 'Коло {n}. Починає {name}.',
  logRefill: 'Мішок спорожнів: кахлі з ящика повернулися в мішок.',
  logPickTray: '{name}: {tiles} з лотка {n} → полиця {shelf}',
  logPickCenter: '{name}: {tiles} із середини → полиця {shelf}',
  logPickTrayFloor: '{name}: {tiles} з лотка {n} → у черепки',
  logPickCenterFloor: '{name}: {tiles} із середини → у черепки',
  logBroke: 'розбилося: {n}',
  logRooster: 'і півник',
  logTile: '{name}: {kind} на піч, ряд {row} · +{n}',
  logDump: '{name}: полиця {n} розбилася, на печі не було місця',
  logFloor: '{name}: черепки −{n}',
  logLast: '{name} має повний ряд. Останнє коло!',
  logStuck: 'Жоден ряд уже не можна скласти. Гра закінчується.',
  logBonus: '{name}: бонуси +{n}',

  // ---- game: toasts and «what changed» ----
  toastYourTurn: 'Твій хід',
  toastLastRound: '{name} має повний ряд. Це коло останнє.',
  toastLastRoundYou: 'У тебе повний ряд! Це коло останнє.',
  toastRefill: 'Мішок спорожнів: кахлі з ящика знову в грі.',
  toastRoosterYou: 'Півник твій: наступне коло починаєш ти.',
  toastRoosterTheirs: 'Півника забирає {name}.',
  changedTook: '{name}: {tiles} → полиця {shelf}',
  changedTookFloor: '{name}: {tiles} → у черепки',
  changedNewInCenter: 'нове',

  // ---- end of the game: staged reveal and the table ----
  revealClose: 'Піч готова!',
  revealCloseSub: 'Рахуємо бонуси.',
  revealStuck: 'Жоден ряд уже не скласти. Рахуємо.',
  revealRows: 'Повні ряди: {n} × 2 = +{points}',
  revealCols: 'Повні стовпці: {n} × 7 = +{points}',
  revealColors: 'Усі п\'ять одного малюнка: {n} × 10 = +{points}',
  revealNoBonus: 'Без бонусів',
  revealTotal: 'Разом',
  revealWinner: 'Перемагає {name}!',
  revealWinnerYou: 'Перемога твоя!',
  revealLoserYou: 'Цього разу гарніша піч у суперника.',
  revealTieRows: 'Балів порівну. Тоді перемагає той, у кого більше повних рядів: {name}.',
  revealDraw: 'Балів порівну, рядів теж. Перемога на двох!',
  revealSkip: 'Пропустити',
  resultRowTiles: 'За кахлі на печі',
  resultRowFloor: 'За черепки',
  resultRowBonusRows: 'Повні ряди',
  resultRowBonusCols: 'Повні стовпці',
  resultRowBonusColors: 'П\'ять одного малюнка',
  resultRowTotal: 'Разом',
  resultStats: 'Кіл: {rounds} · кахель на печах: {tiles}',
  resultMinutes: 'Грали {n} хв',
  btnAgain: 'Ще одну партію',
  btnAgainWait: 'Чекаємо на відповідь…',
  againPartner: '{name} хоче ще одну партію.',
  againNote: 'У новій партії першим ходить той, хто програв.',
  btnToTitle: 'На головну',
  masterTitles: [
    'Учень: піч поки димить',
    'Підмайстер',
    'Добрий кахляр',
    'Майстер, до якого їдуть із сусідніх сіл',
    'Піч як у музеї!',
  ],

  // ---- hot seat ----
  hotseatBanner: 'Один телефон: зараз ходить {name}',
  hotseatPass: 'Передай телефон: {name}',
  hotseatNames: ['Перший гравець', 'Другий гравець'],

  // ---- how to play: five short screens, each with a live example (docs/PLAN.md 3.7) ----
  howTitle: 'Як грати',
  how: [
    { id: 'goal', h: 'Мета', p: 'У кожного своя піч: 5 рядів по 5 місць. Викладай її кахлями. Кожна кахля дає бали, і що більше кахель поруч із нею, то більше.', ex: 'Ось так виглядає піч посеред гри.' },
    { id: 'pick', h: 'Хід', p: 'Візьми всі кахлі одного малюнка з одного лотка. Решта з цього лотка з\'їде на середину. Або візьми всі кахлі одного малюнка із середини: хто робить це першим у колі, забирає півника.', ex: 'Торкнися риб: дві твої, решта їде на середину.' },
    { id: 'shelf', h: 'Полиці й черепки', p: 'Узяті кахлі клади на одну з п\'яти полиць. На полиці лежить лише один малюнок, і його ще не має бути в цьому ряду печі. Що не вмістилося, б\'ється: черепки забирають бали (−1, −1, −2, −2, −2, −3, −3).', ex: 'Три кахлі на полицю з двох місць: одна розіб\'ється, −1.' },
    { id: 'round', h: 'Кінець кола', p: 'Коли лотки й середина порожні, кожна повна полиця віддає одну кахлю на піч. Кахля рахує кахлі поспіль у своєму ряду й у своєму стовпці, разом із собою. Сама: 1 бал. Потім знімаються бали за черепки, лотки наповнюються знову.', ex: 'У ряду 3 поспіль і в стовпці 2 поспіль: 3 + 2 = 5 балів.' },
    { id: 'end', h: 'Кінець гри', p: 'Гра закінчується після кола, в якому хтось склав повний ряд із п\'яти кахель. Бонуси: +2 за повний ряд, +7 за повний стовпець, +10 за всі п\'ять кахель одного малюнка. Більше балів: перемога. Порівну: перемагає той, у кого більше повних рядів.', ex: 'Ряд +2, стовпець +7, п\'ять риб +10.' },
  ],
  howFree: { h: 'Піч без малюнка', p: 'На такій печі місця не намальовані. Коли полиця повна, ти обираєш, куди в цьому ряду покласти кахлю. Правило одне: у кожному стовпці кожен малюнок лише раз. Якщо місця для кахлі немає, уся полиця йде в черепки.' },
  howKinds: 'Малюнків п\'ять: пташка, квітка, олень, риба й вазон. У кожного свій колір, але впізнати кахлю можна й без нього.',
  howTip: 'Порада: до малих полиць беріть мало кахель, а великі починайте на початку кола, поки кахель багато.',
  howPage: '{n} із {of}',

  // ---- intent and room errors ----
  errors: {
    bad_version: 'Сторінка застаріла. Онови її.',
    bad_frame: 'Щось пішло не так. Онови сторінку.',
    no_room: 'Такої гри немає. Перевір код.',
    room_full: 'У цій грі вже двоє.',
    bad_token: 'Місце в цій грі вже не твоє. Приєднайся знову.',
    limit_reached: 'Забагато ігор одразу. Закрийте зайві.',
    rate_limited: 'Не так швидко.',
    not_in_room: 'Спершу приєднайся до гри.',
    bad_phase: 'Зараз так не можна.',
    not_your_turn: 'Зараз не твій хід.',
    no_source: 'Такого лотка немає.',
    no_tiles: 'Цих кахель там уже немає.',
    bad_target: 'Такої полиці немає.',
    shelf_full: 'Ця полиця вже повна.',
    shelf_color: 'На цій полиці вже інший малюнок.',
    row_has: 'У цьому ряду печі такий малюнок уже є.',
    no_place: 'Зараз класти нічого.',
    bad_col: 'Сюди не можна: місце зайняте або в цьому стовпці такий малюнок уже є.',
    unknown: 'Щось пішло не так.',
  },
} as const;

export type ErrorCode = keyof typeof UK.errors;
export type TipId = keyof typeof UK.tips;

/**
 * The five kinds of tile. A kind is named by its painted motif, never by its colour alone.
 * `forms` = [one, few, many] for counting («1 риба, 2 риби, 5 риб»); `acc` = accusative singular; `glaze` = the colour, for aria only.
 */
export const KIND_UK: Record<Color, { name: string; forms: readonly [string, string, string]; acc: string; glaze: string }> = {
  green: { name: 'пташка', forms: ['пташка', 'пташки', 'пташок'], acc: 'пташку', glaze: 'зелена' },
  ochre: { name: 'квітка', forms: ['квітка', 'квітки', 'квіток'], acc: 'квітку', glaze: 'жовта' },
  terra: { name: 'олень', forms: ['олень', 'олені', 'оленів'], acc: 'оленя', glaze: 'теракотова' },
  cobalt: { name: 'риба', forms: ['риба', 'риби', 'риб'], acc: 'рибу', glaze: 'синя' },
  cream: { name: 'вазон', forms: ['вазон', 'вазони', 'вазонів'], acc: 'вазон', glaze: 'біла' },
};

/** Ukrainian plural forms: [one, few, many]. */
export const NOUNS = {
  point: ['бал', 'бали', 'балів'],
  tile: ['кахля', 'кахлі', 'кахель'],
  round: ['коло', 'кола', 'кіл'],
} as const;

/** plural(3, NOUNS.point) -> '3 бали'. */
export function plural(n: number, forms: readonly [string, string, string], withNumber = true): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  const word = a > 10 && a < 20 ? forms[2] : b === 1 ? forms[0] : b >= 2 && b <= 4 ? forms[1] : forms[2];
  return withNumber ? `${n} ${word}` : word;
}

/** tilesText(3, 'cobalt') -> '3 риби'. */
export function tilesText(n: number, color: Color): string { return plural(n, KIND_UK[color].forms); }

/** fmt('Гра {code}', { code: '1111' }) -> 'Гра 1111'. Unknown placeholders stay as they are. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function errorText(code: string): string {
  return (UK.errors as Record<string, string>)[code] ?? UK.errors.unknown;
}

// The hub banner (server/lanInfo.ts)
export const BANNER_TITLE = 'КАХЛІ';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
