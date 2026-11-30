// Every UI string of «Яйце-райце» (final copy).
// `{name}`-style placeholders are filled by `fmt`.
// {points}, {jars}, {cards}, {turns} take a counted phrase made with plural(n, NOUNS.x), e.g. '3 очки';
// every other placeholder takes a plain value ({n}, {code}, {card}... ).
// Builders do not reword anything here: if a string looks wrong, report it in docs/DEVIATIONS.md.
import type { Color, MotifId, Token } from '../shared/types.ts';

export const UK = {
  // ---- app, title ----
  appTitle: 'Яйце-райце',
  appSubtitle: 'Писанковий ярмарок на двох',
  titleTagline: 'Двоє майстрів, п\'ять барв і грудка воску. Чиї писанки зберуть на ярмарку найповажніших гостей, того й слава.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Майстер',
  btnCreate: 'Нова гра на двох',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися до писанок',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  noOpenRooms: 'Поки що жодної. Створи гру, і другий гравець побачить її тут.',
  soloTitle: 'Гра з ботом',
  btnBotGreedy: 'Малий Івась · малює, що бачить',
  btnBotStrong: 'Бабця Ганна · знає всіх гостей',
  botNameGreedy: 'Малий Івась',
  botNameStrong: 'Бабця Ганна',
  btnHotseat: 'Удвох на одному телефоні',
  btnHowTo: 'Як грати',
  howItWorks: 'Два телефони в одній Wi-Fi. Партія триває хвилин двадцять.',

  // ---- connection ----
  connecting: 'Шукаємо ярмарок на ноутбуці…',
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
  lobbyTitle: 'Чекаємо на другого майстра',
  lobbyCode: 'Код гри: {code}',
  lobbyWaiting: 'Хай відкриє цю саму адресу на своєму телефоні й натисне на гру у списку.',
  seatYou: 'ти',
  seatEmpty: 'вільне місце',

  // ---- game: turn chip, header ----
  you: 'Ти',
  turnYours: 'Твій хід',
  turnTheirs: 'Ходить {name}',
  turnBot: '{name} думає…',
  turnDiscard: 'Забагато баночок',
  lastRoundChip: 'Останнє коло',
  lastRoundYou: 'Останнє коло: це твій останній хід.',
  pointsAria: 'Слава: {n} із {target}',
  pointsOf: '{n}/{target}',
  tokensAria: 'Баночок і воску в руках: {n} із {max}',
  reservedAria: 'У кошику: {n} із {max}',
  opponentAria: '{name}: докладніше',
  waitTheirTurn: 'Поки що можна роздивитися писанки й прицінитися.',

  // ---- game: the fair (patrons) ----
  patronsTitle: 'Гості ярмарку',
  patronAria: '{name}: {points}. Хоче бачити: {need}',
  patronNeedLine: 'Прийде до того, хто першим матиме стільки писанок цих барв:',
  patronYours: 'Гостює в тебе',
  patronTheirs: 'Гостює: {name}',
  patronProgress: 'Тобі бракує: {n}',
  patronReady: 'Усе є. Прийде, щойно закінчиш хід.',
  patronsGone: 'Усі гості вже розійшлися по майстрах.',

  // ---- game: rows, decks, cards ----
  tierNames: ['Буденні', 'Святкові', 'Виставкові'],
  tierAria: 'Ряд {n}: {name}',
  deckAria: 'Стос «{name}»: лишилося {n}',
  deckEmpty: 'Стос скінчився',
  slotEmpty: 'Порожньо',
  cardAria: '{card}. Дає барву: {color}. Слава: {points}. Коштує: {cost}',
  cardTitle: '{motif} · {color}',
  cardGives: 'Дає назавжди',
  cardCost: 'Коштує',
  cardFree: 'Тобі задарма',
  cardYouPay: 'Заплатиш',
  cardDiscount: 'З них писанками: {n}',
  cardWax: 'Воском: {n}',
  cardMissing: 'Бракує',
  cardAfter: 'У руках лишиться: {n}',
  cardBringsPatron: 'Ця писанка приведе гостя: {name}',
  cardWins: 'Із нею в тебе буде {n} слави: почнеться останнє коло.',
  tagMissing: 'бракує {n}',
  tagFree: 'задарма',
  tagHidden: 'навмання',
  btnBuy: 'Розписати',
  btnBuyFor: 'Розписати · {n}',
  btnReserve: 'У кошик',
  btnReserveWax: 'У кошик + віск',
  btnDraw: 'Навмання + віск',
  btnDrawNoWax: 'Навмання',
  drawTitle: 'Писанка навмання',
  drawText: 'Береш верхню писанку зі стосу «{name}» у свій кошик, не дивлячись. Суперник не побачить, яка вона, доки ти її не розпишеш.',
  reserveText: 'Писанка ляже у твій кошик: ніхто інший її не забере, а розписати можна будь-коли.',
  reserveFull: 'Кошик повний: у ньому вже {max}. Спершу розпиши щось із нього.',
  noWaxLeft: 'Воску в банку немає: відкладеш без нього.',
  notYourTurnCard: 'Купувати й відкладати можна у свій хід.',

  // ---- game: bank and taking ----
  bankTitle: 'Барвники',
  bankAria: '{color}: у банку {n}',
  waxAria: 'Віск: у банку {n}. Дається лише разом із писанкою в кошик',
  takeHint: 'Торкнися трьох різних барв або двічі однієї.',
  takeHintPair: 'Дві однакові можна взяти, коли їх у банку щонайменше {n}.',
  takePicked: 'Береш: {n}',
  btnTake: 'Взяти',
  btnTakeN: 'Взяти {n}',
  btnClear: 'Скинути',
  toastPairLow: 'Двічі цю барву не взяти: у банку менше ніж {n}.',
  toastBankEmpty: 'Цієї барви в банку немає.',
  toastTakeFull: 'Більше не можна: три різні або дві однакові.',
  toastWaxOnly: 'Віск не беруть просто так. Відклади писанку в кошик, і він твій.',
  takeOverLimit: 'Буде {n} у руках: {over} доведеться повернути.',

  // ---- game: giving back ----
  discardTitle: 'Забагато баночок',
  discardText: 'У руках можна тримати {max}. Поверни в банк: {n}.',
  discardLeft: 'Ще повернути: {n}',
  btnDiscard: 'Повернути',
  discardWaitTheirs: '{name} вирішує, що повернути в банк.',

  // ---- game: my table ----
  myTitle: 'Твій стіл',
  myTokens: 'У руках',
  myCards: 'Писанки',
  myBasket: 'Кошик',
  basketEmpty: 'Кошик порожній',
  discountAria: '{color}: писанок {n}, баночок {m}',
  btnLog: 'Хід за ходом',
  btnHelp: 'Як грати',

  // ---- game: opponent sheet ----
  oppTitle: 'Стіл: {name}',
  oppTokens: 'У руках',
  oppCards: 'Писанки',
  oppBasket: 'Кошик',
  oppHidden: 'Писанка навмання: що це, знає лише {name}',
  oppPatrons: 'Гості',
  oppNone: 'Поки нічого',

  // ---- game: pass ----
  btnPass: 'Пропустити хід',
  passText: 'Банк порожній, кошик повний, купити нічого не можеш. Лишається пропустити.',

  // ---- game: log ----
  logTitle: 'Хід за ходом',
  logEmpty: 'Ще ніхто не ходив.',
  logTurn: 'Хід {n}',
  logTake: '{name} бере барвники:',
  logReserve: '{name} відкладає в кошик: «{card}»',
  logReserveWax: '{name} відкладає в кошик: «{card}», і бере віск',
  logDraw: '{name} бере в кошик писанку навмання зі стосу «{tier}»',
  logDrawWax: '{name} бере в кошик писанку навмання зі стосу «{tier}» і віск',
  logDrawYou: 'Ти береш навмання: «{card}»',
  logBuy: '{name} розписує «{card}»',
  logBuyBasket: '{name} розписує з кошика «{card}»',
  logBuyPoints: '+{n} слави',
  logPaid: 'платить:',
  logPaidNothing: 'задарма',
  logRefill: 'Нова на столі: «{card}»',
  logDiscard: '{name} повертає в банк:',
  logPatron: '{name} вітає гостя: {patron}. +{n} слави',
  logLast: '{name} має {n} слави. Останнє коло!',
  logPass: '{name} пропускає хід',

  // ---- game: toasts and «what changed» ----
  toastYourTurn: 'Твій хід',
  toastPatronYours: '{patron} тепер у тебе в гостях: +{n} слави.',
  toastPatronTheirs: '{patron} іде в гості до суперника: +{n} слави.',
  toastLastRound: '{name} має {n} слави. Дограємо коло, і ярмарок зачиняється.',
  toastLastRoundYou: 'У тебе {n} слави! Суперник має ще один хід.',
  toastDrawn: 'Навмання дісталася «{card}».',
  changedTitle: 'Що змінилося',
  changedNew: 'нова',
  changedBank: 'банк',
  btnGotIt: 'Зрозуміло',

  // ---- end of the game: staged reveal ----
  revealClose: 'Ярмарок зачиняється!',
  revealCloseSub: 'Пензлі вниз. Рахуємо славу.',
  revealCards: 'Писанки',
  revealPatrons: 'Гості',
  revealNoPatrons: 'Гості пройшли повз',
  revealTotal: 'Слава',
  revealWinner: 'Перемагає {name}!',
  revealWinnerYou: 'Перемога твоя!',
  revealLoserYou: 'Цього разу слава дісталася суперникові.',
  revealTie: 'Слави порівну. Тоді перемагає той, хто ходив другим: {name}.',
  revealSkip: 'Пропустити',
  resultMinutes: 'Ярмаркували {n} хв',
  resultStats: '{cards} · гостей: {patrons} · {turns}',
  resultRowCards: 'Слава з писанок',
  resultRowPatrons: 'Слава від гостей',
  resultRowTotal: 'Разом',
  btnAgain: 'Ще один ярмарок',
  btnAgainWait: 'Чекаємо на відповідь…',
  againPartner: '{name} хоче ще один ярмарок.',
  againNote: 'У новій партії першим ходить той, хто програв.',
  btnToTitle: 'На головну',
  masterTitles: [
    'Яйце некруте',
    'Підмайстер із плямами на рукавах',
    'Добрий писанкар',
    'Майже слава ярмарку',
    'Яйце-райце!',
  ],

  // ---- hot seat ----
  hotseatBanner: 'Один телефон: зараз ходить {name}',
  hotseatNames: ['Перший майстер', 'Другий майстер'],
  hotseatHiddenCard: 'Писанка навмання',
  hotseatPeek: 'Тримай палець, щоб підглянути',
  hotseatPeekHint: 'Писанки, взяті навмання, лежать у кошику сорочкою догори. Щоб глянути на свою, притисни її пальцем і прикрий екран долонею.',
  hotseatDrawn: 'Писанка в кошику. Підглянь, поки суперник не дивиться.',

  // ---- how to play ----
  howTitle: 'Як грати',
  how: [
    { h: 'Про що гра', p: 'Ви двоє майстрів на писанковому ярмарку. Розписуєте писанки, збираєте славу й заманюєте до себе поважних гостей. Хто першим має 20 слави, той оголошує останнє коло.' },
    { h: 'Хід: щось одне з чотирьох', p: 'Узяти три баночки різних барв. Або дві однакові, якщо цієї барви в банку щонайменше чотири. Або відкласти писанку в кошик. Або розписати писанку: зі столу чи зі свого кошика.' },
    { h: 'Писанка дає барву назавжди', p: 'За писанку платиш баночками, і вони вертаються в банк. Зате кожна готова писанка назавжди дає одну барву: усі наступні коштують тобі на одну баночку цієї барви менше. Дешеві писанки майже не дають слави, але без них дорогих не розписати.' },
    { h: 'Кошик і віск', p: 'Відкладаєш писанку зі столу або верхню зі стосу навмання, і вона чекає на тебе: у кошик влазить три. Разом із нею береш грудку воску. Віск заміняє будь-яку барву, і більше ніде його не взяти.' },
    { h: 'Десять у руках', p: 'У руках можна тримати щонайбільше десять баночок разом із воском. Узяв більше: зайве одразу повертаєш у банк, на свій вибір.' },
    { h: 'Гості', p: 'На ярмарку троє поважних гостей. Кожен хоче бачити писанки певних барв. Маєш стільки, скільки просить гість, і він сам приходить до тебе наприкінці твого ходу й приносить славу. За один хід приходить один гість.' },
    { h: 'Кінець', p: 'Щойно хтось має 20 слави, коло дограється, щоб ходів у вас було порівну. Більше слави: перемога. Порівну: перемагає той, хто ходив другим.' },
    { h: 'Барви без кольорів', p: 'Кожна барва має свій знак: жовта сонечко, червона ромб, зелена листок, синя крапля, чорна хрестик, віск стільник. Знаки стоять усюди, де є барва.' },
  ],
  howTip: 'Порада: гляньте на гостей до першого ходу. Вони підкажуть, які барви збирати.',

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
    discard_first: 'Спершу поверни зайві баночки.',
    no_discard: 'Стільки повернути не вийде.',
    bad_take: 'Беруть три різні барви або дві однакові.',
    bank_empty: 'Цієї барви в банку немає.',
    pair_low: 'Дві однакові можна взяти, коли їх у банку щонайменше чотири.',
    no_card: 'Цієї писанки вже немає.',
    reserve_full: 'Кошик повний.',
    cannot_pay: 'На цю писанку бракує барвників.',
    can_move: 'Пропускати не можна, поки є хоч один хід.',
    unknown: 'Щось пішло не так.',
  },
} as const;

export type ErrorCode = keyof typeof UK.errors;

/** Dyes and wax. `name` goes with «барвник» (жовтий), `card` with «писанка» (жовта), `sign` is the colour-blind mark. */
export const TOKEN_UK: Record<Token, { name: string; card: string; sign: string }> = {
  yellow: { name: 'жовтий', card: 'жовта', sign: 'сонечко' },
  red: { name: 'червоний', card: 'червона', sign: 'ромб' },
  green: { name: 'зелений', card: 'зелена', sign: 'листок' },
  blue: { name: 'синій', card: 'синя', sign: 'крапля' },
  black: { name: 'чорний', card: 'чорна', sign: 'хрестик' },
  wax: { name: 'віск', card: '', sign: 'стільник' },
};

/** Motif families: the name on the card and its accusative for the log («розписує Сосонку»). */
export const MOTIF_UK: Record<MotifId, { name: string; acc: string; about: string }> = {
  krapanka: { name: 'Крапанка', acc: 'Крапанку', about: 'Самі крапки: з неї всі починають.' },
  drabynka: { name: 'Драбинка', acc: 'Драбинку', about: 'Щаблі до неба.' },
  sosonka: { name: 'Сосонка', acc: 'Сосонку', about: 'Вічнозелена гілочка: на здоров\'я.' },
  hrabelky: { name: 'Грабельки', acc: 'Грабельки', about: 'Щоб дощ ішов вчасно.' },
  kolosky: { name: 'Колоски', acc: 'Колоски', about: 'На врожай.' },
  khvyli: { name: 'Хвилі', acc: 'Хвилі', about: 'Вода, що не має кінця.' },
  klyntsi: { name: 'Сорок клинців', acc: 'Сорок клинців', about: 'Сорок трикутників, і кожен щось означає.' },
  rizhky: { name: 'Баранячі ріжки', acc: 'Баранячі ріжки', about: 'На силу й упертість.' },
  bezkonechnyk: { name: 'Безконечник', acc: 'Безконечник', about: 'Лінія без початку й кінця: нечисть у ній блукає й не вийде.' },
  ruzha: { name: 'Ружа', acc: 'Ружу', about: 'Восьмипроменева зірка: сонце й любов.' },
  sontse: { name: 'Сонце', acc: 'Сонце', about: 'Велике, з променями на всі боки.' },
  derevo: { name: 'Дерево життя', acc: 'Дерево життя', about: 'Коріння, стовбур і крона: увесь рід.' },
  berehynia: { name: 'Берегиня', acc: 'Берегиню', about: 'Руки догори, оберігає хату. Найдорожча писанка ярмарку.' },
};

/** The patrons: who they are and why they come. Keys are PatronDef.id. */
export const PATRON_UK: Record<string, { name: string; role: string; joke: string }> = {
  panas: { name: 'Дід Панас', role: 'пасічник', joke: 'Жовте як мед, червоне як ніс після медовухи. Інших барв не визнає.' },
  odarka: { name: 'Тітка Одарка', role: 'перекупка', joke: 'Зелене й синє розбирають найперше. Принаймні в неї.' },
  chubarka: { name: 'Курка Чубарка', role: 'постачальниця', joke: 'Вважає, що без неї тут узагалі нічого б не було. І має рацію.' },
  paraska: { name: 'Баба Параска', role: 'та, що все знає', joke: 'Скаже, що за її молодості писали краще. Але візьме.' },
  zenon: { name: 'Пан Зенон', role: 'колекціонер зі Львова', joke: 'Шукає «щось стримане». Торгується лише з чемності.' },
  solomiya: { name: 'Соломійка', role: 'блогерка', joke: 'Знімає писанку з дев\'яти боків. Десятого в яйця немає.' },
  tymish: { name: 'Пан Тиміш', role: 'голова ярмарку', joke: 'Приходить перерізати стрічку. Стрічка мусить бути червона.' },
  jacqueline: { name: 'Мадам Жаклін', role: 'туристка', joke: '«Се маніфік!» Бере по дві кожної барви: собі й сестрі.' },
};

/** Ukrainian plural forms: [one, few, many]. */
export const NOUNS = {
  point: ['очко', 'очки', 'очок'],
  jar: ['баночка', 'баночки', 'баночок'],
  card: ['писанка', 'писанки', 'писанок'],
  turn: ['хід', 'ходи', 'ходів'],
} as const;

/** plural(3, NOUNS.card) -> '3 писанки'. */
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

/** «Сосонка · зелена» */
export function cardName(motif: MotifId, color: Color): string {
  return fmt(UK.cardTitle, { motif: MOTIF_UK[motif].name, color: TOKEN_UK[color].card });
}

// The hub banner (server/lanInfo.ts)
export const BANNER_TITLE = 'ЯЙЦЕ-РАЙЦЕ';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
