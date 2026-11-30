// Every UI string of «Лиса гора» (final copy). The charms' names and rules live in powers.ts.
// `{name}`-style placeholders are filled by `fmt`. {turns}, {floors}, {pumpkins} take a counted phrase made with
// plural(n, NOUNS.x), e.g. '3 ходи'; every other placeholder takes a plain value.
// Builders do not reword anything here: if a string looks wrong, report it in docs/DEVIATIONS.md.

export const UK = {
  // ---- app, title ----
  appTitle: 'Лиса гора',
  appSubtitle: 'Три поверхи й гарбуз',
  titleTagline: 'Шабаш от-от почнеться, а злетіти на нього можна лише з третього поверху: нижче мітла не бере розгону. Дві відьми мурують вежі й підсовують одна одній гарбузи.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Відьма',
  btnCreate: 'Нова гра на двох',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися на гору',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  openRoomCharms: 'з чарами',
  noOpenRooms: 'Поки що жодної. Створи гру, і другий гравець побачить її тут.',
  charmsSwitch: 'З чарами',
  charmsSwitchHint: 'Кожен бере одні чари на гру. Без них правила найпростіші.',
  soloTitle: 'Гра з ботом',
  btnBotGreedy: 'Кума Химка · мурує, як бачить',
  btnBotStrong: 'Баба Явдоха · рахує наперед',
  botNameGreedy: 'Кума Химка',
  botNameStrong: 'Баба Явдоха',
  hotseatTitle: 'Удвох на одному телефоні',
  btnHotseat: 'Грати по черзі',
  btnHowTo: 'Як грати',
  howItWorks: 'Два телефони в одній Wi-Fi або один на двох. Партія триває хвилин десять-двадцять.',

  // ---- connection ----
  connecting: 'Шукаємо хату з ноутбуком…',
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

  // ---- lobby ----
  lobbyTitle: 'Чекаємо на другого гравця',
  lobbyCode: 'Код гри: {code}',
  lobbyWaiting: 'Хай відкриє цю саму адресу на своєму телефоні й натисне на гру у списку.',
  lobbyCharmsOn: 'Гра з чарами',
  lobbyCharmsOff: 'Гра без чарів',
  seatYou: 'ти',
  seatEmpty: 'вільне місце',

  // ---- picking charms ----
  pickTitle: 'Чари на цю ніч',
  pickYours: 'Обери собі чари',
  pickTheirs: '{name} обирає чари…',
  pickOrder: 'Спершу обирає той, хто ходитиме другим.',
  pickUses: 'Чари спрацьовують раз за гру. Бережи їх на слушну мить.',
  pickTaken: 'бере {name}',
  btnPick: 'Беру',

  // ---- game: header ----
  you: 'Ти',
  turnYours: 'Твій хід',
  turnTheirs: 'Ходить {name}',
  turnBot: '{name} думає…',
  setupYours: 'Став відьму',
  setupTheirs: '{name} ставить відьму',
  charmReady: 'чари напоготові',
  charmSpent: 'чари витрачено',
  charmNone: 'без чарів',
  charmSheetTitle: 'Чари: {name}',
  charmSheetYours: 'Твої чари',
  charmSheetTheirs: 'Чари суперника',
  charmSheetOnce: 'Діють раз за гру.',

  // ---- game: the mountain ----
  cols: 'АБВГД',
  boardAria: 'Лиса гора, поле 5 на 5',
  cellAria: 'Клітинка {cell}: {what}',
  cellGround: 'земля',
  cellFloors: ['один поверх', 'два поверхи', 'три поверхи'],
  cellPumpkin: 'вежа з гарбузом',
  cellWitchMine: 'твоя відьма',
  cellWitchTheirs: 'чужа відьма',
  cellWeb: 'павутина',
  btnResetView: 'Повернути вид',
  btnTopView: 'Вид згори',
  btnSideView: 'Вид збоку',
  btnLog: 'Ходи',
  btnMenu: 'Меню',
  noWebgl: 'Цей телефон не показує гору в об\'ємі, тож граємо на пласкій.',

  // ---- game: composing a turn ----
  hintSetup: 'Торкнися вільної клітинки, щоб поставити відьму.',
  hintSetupSecond: 'Тепер другу відьму.',
  hintPickWitch: 'Торкнися своєї відьми.',
  hintMove: 'Куди ступити? Угору лише на один поверх.',
  hintBuild: 'Де будувати? Поруч із цією відьмою.',
  hintCharm: 'Чари: {short}',
  hintExtra: 'Можна ще скористатися чарами або тиснути «Готово».',
  hintConfirm: 'Усе так? Тоді «Готово».',
  hintWin: 'Третій поверх! Тисни «Злітаю».',
  hintTheirs: '{name} обмірковує хід. Гору можна крутити.',
  hintNoMoves: 'Ця відьма не має куди ступити.',
  btnUndo: 'Назад',
  btnConfirm: 'Готово',
  btnConfirmPlace: 'Ставлю',
  btnConfirmWin: 'Злітаю!',
  btnCharmOn: 'Чари: {name}',
  btnCharmOff: 'Без чарів',
  toastNotYourTurn: 'Зараз не твій хід.',
  toastYourTurn: 'Твій хід',
  toastCantGo: 'Туди не можна.',
  toastTooHigh: 'Зависоко: угору лише на один поверх.',
  toastPumpkin: 'Там гарбуз. На нього не вилізти й не надбудувати.',
  toastOccupied: 'Там уже хтось стоїть.',
  toastWeb: 'Там павутина. Цього ходу туди не ступити.',
  toastCharmUsed: '{name}: чари «{charm}»!',
  toastThreat: 'Обережно: {name} за крок від третього поверху.',

  // ---- game: the turn log ----
  logTitle: 'Ходи',
  logEmpty: 'Ще ніхто не ходив.',
  logLine: '{n}. {name}: {what}',
  logPlace: 'відьма на {to}',
  logMove: '{from} → {to}',
  logMoveUp: '{from} → {to} ↑',
  logMoveDown: '{from} → {to} ↓',
  logJump: 'мітлою {from} → {to}',
  logFloor: '{level} поверх на {at}',
  logFloorSelf: '{level} поверх під собою на {at}',
  logPumpkin: 'гарбуз на {at}',
  logButt: 'буцає {from} → {to}',
  logRaze: 'зриває поверх на {at}',
  logWeb: 'павутина на {at}',
  logWin: 'і злітає!',
  logLevels: ['перший', 'другий', 'третій'],
  logSep: ', ',

  // ---- menu ----
  menuTitle: 'Меню',
  btnResign: 'Здатися',
  resignConfirm: 'Здатися? Перемогу дістане {name}.',

  // ---- the end ----
  // The end line by who looks: the winner sees end*You ({loser}), the loser sees endClimb / endStuck / endResign ({name} = the winner),
  // a hot-seat game shows endClimb / endStuckOther / endResignOther.
  endClimbYou: 'Третій поверх! Мітла бере розгін, і ти летиш на шабаш.',
  endClimb: '{name} вилазить на третій поверх і летить на шабаш.',
  endStuckYou: '{loser} не має куди ступити. Гора твоя.',
  endStuck: 'Тобі нема куди ступити. На шабаш летить {name}.',
  endStuckOther: '{loser} не має куди ступити. Перемагає {name}.',
  endResignYou: '{loser} кидає кельму. Гора твоя.',
  endResign: 'Ти кидаєш кельму. На шабаш летить {name}.',
  endResignOther: '{loser} кидає кельму. Перемагає {name}.',
  resultWinYou: 'Перемога!',
  resultLoseYou: 'Цього разу пішки',
  resultWinner: 'Перемагає {name}',
  resultStats: '{turns} · {floors} · {pumpkins}',
  resultMinutes: 'Мурували {n} хв',
  btnAgain: 'Ще раз на гору',
  btnAgainWait: 'Чекаємо на відповідь…',
  againPartner: '{name} хоче ще раз.',
  againNote: 'Нову партію починає той, хто програв.',
  nextCharms: 'Наступна партія з чарами',
  btnToTitle: 'На головну',
  btnShowBoard: 'Глянути на гору',

  // ---- hot seat ----
  hotseatBanner: 'Ходить {name}',
  hotseatNames: ['Золота відьма', 'Бузкова відьма'],
  colorNames: ['золоті', 'бузкові'],

  // ---- how to play ----
  howTitle: 'Як грати',
  how: [
    { h: 'Мета', p: 'Першою вивести свою відьму на третій поверх. Звідти вона злітає на шабаш, і гра закінчується.' },
    { h: 'Початок', p: 'Гора порожня: п\'ять на п\'ять клітинок. По черзі ставите по одній відьмі на вільну клітинку, доки в кожного не стане дві.' },
    { h: 'Хід', p: 'Спершу крок, потім будова, і все однією відьмою. Обидві дії обов\'язкові.' },
    { h: 'Крок', p: 'На сусідню клітинку в будь-який бік, навскоси теж. Угору лише на один поверх, униз хоч із третього. На зайняту клітинку й на гарбуз ступати не можна.' },
    { h: 'Будова', p: 'Після кроку та сама відьма надбудовує поверх на сусідній вільній клітинці. На вежу в три поверхи вона кладе гарбуз: на таку вежу вже ніхто не вилізе й нічого не надбудує.' },
    { h: 'Перемога', p: 'Ступила з другого поверху на третій: перемога, будувати вже не треба. Хто не може зробити і крок, і будову, той програв.' },
    { h: 'Керування', p: 'Води пальцем, щоб обійти гору. Двома пальцями наближай і віддаляй. Торкнися відьми, тоді клітинки. Хід іде до суперника лише після «Готово», а до того його можна скасувати.' },
    { h: 'Чари', p: 'Якщо грати з чарами, кожен перед грою бере одні з трьох. Чари ламають якесь одне правило, але тільки раз за гру.' },
  ],
  howTip: 'Порада: чужа відьма на другому поверсі біля вежі в три поверхи? Неси туди гарбуз.',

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
    not_on_offer: 'Ці чари вже забрали.',
    bad_cell: 'Сюди відьму не поставити.',
    illegal_turn: 'Так ходити не можна.',
    unknown: 'Щось пішло не так.',
  },
} as const;

export type ErrorCode = keyof typeof UK.errors;

/** Ukrainian plural forms: [one, few, many]. */
export const NOUNS = {
  turn: ['хід', 'ходи', 'ходів'],
  floor: ['поверх', 'поверхи', 'поверхів'],
  pumpkin: ['гарбуз', 'гарбузи', 'гарбузів'],
} as const;

/** plural(3, NOUNS.turn) -> '3 ходи'. */
export function plural(n: number, forms: readonly [string, string, string], withNumber = true): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  const word = a > 10 && a < 20 ? forms[2] : b === 1 ? forms[0] : b >= 2 && b <= 4 ? forms[1] : forms[2];
  return withNumber ? `${n} ${word}` : word;
}

/** fmt('Гра {code}', { code: '1111' }) -> 'Гра 1111'. Unknown placeholders stay as they are. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function errorText(code: string): string {
  return (UK.errors as Record<string, string>)[code] ?? UK.errors.unknown;
}

/** cellName(7) -> 'В2': column letter (x) and row number (y + 1). */
export function cellName(c: number): string {
  return UK.cols[c % 5] + String(Math.floor(c / 5) + 1);
}

// The hub banner (server/lanInfo.ts)
export const BANNER_TITLE = 'ЛИСА ГОРА';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
