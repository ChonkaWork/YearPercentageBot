// Every UI string of «Шито-крито» (final copy). Patch names live in pieces.ts.
// `{name}`-style placeholders are filled by `fmt`.
// {threads}, {steps}, {patches}, {spiders}, {passes} take a counted phrase made with plural(n, NOUNS.x), e.g. '3 мотки';
// every other placeholder takes a plain value ({n}, {cost}, {from}... are bare numbers shown next to an icon).
// Builders do not reword anything here: if a string looks wrong, report it.

export const UK = {
  // ---- app, title ----
  appTitle: 'Шито-крито',
  appSubtitle: 'Відьомська ковдра на двох',
  titleTagline: 'Дві відьми, одне коло клаптів і ніч до третіх півнів. У кого ковдра вийде без дірок, тому й кіт.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Відьма',
  btnCreate: 'Нова гра на двох',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися до шиття',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  noOpenRooms: 'Поки що жодної. Створи гру, і другий гравець побачить її тут.',
  soloTitle: 'Гра з ботом',
  btnBotGreedy: 'Тітка Мотря · шиє просто',
  btnBotStrong: 'Кума Солоха · шиє хитро',
  botNameGreedy: 'Тітка Мотря',
  botNameStrong: 'Кума Солоха',
  btnHotseat: 'Один пристрій (перевірка)',
  btnHowTo: 'Як грати',
  howItWorks: 'Два телефони в одній Wi-Fi. Партія триває хвилин двадцять-тридцять.',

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
  seatYou: 'ти',
  seatEmpty: 'вільне місце',

  // ---- game: header and track ----
  you: 'Ти',
  turnYours: 'Твій хід',
  turnTheirs: 'Ходить {name}',
  turnAgain: 'Знову твій хід',
  turnBot: '{name} думає…',
  threadAria: 'Нитки: {n}',
  spidersAria: 'Павучків на ковдрі: {n}',
  holesAria: 'Дірок: {n}',
  scoreNow: 'зараз {n}',
  trackAria: 'Ніч: ти на кроці {me} із {end}, суперник на кроці {other}',
  trackEnd: 'треті півні',
  trackBell: 'дзвін',
  trackLatka: 'латка',
  trackNextBell: 'До дзвону {steps}',
  trackNextLatka: 'до латки {steps}',
  trackNoLatky: 'латки розібрано',
  trackNoBells: 'Дзвонів більше не буде',
  catFree: 'Кіт Смалець ще вибирає',
  catYours: 'Кіт Смалець спить на твоїй ковдрі',
  catTheirs: 'Кіт Смалець спить на чужій ковдрі',
  catHint: 'Перша ковдра із суцільним квадратом 6×6 дістає кота: +6.',
  btnTheirQuilt: 'Чужа ковдра',
  btnMyQuilt: 'Моя ковдра',
  theirQuiltTitle: 'Ковдра: {name}',

  // ---- game: market ----
  marketTitle: 'Коло клаптів',
  marketForSale: 'Можна взяти',
  marketLater: 'Далі по колу',
  mothAria: 'Міль. Брати можна один із трьох клаптів одразу за нею',
  cardAria: '{name}: {cost}, {time}, {spiders}',
  cardCost: '{n}',
  cardTime: '{n}',
  tagNoThread: 'бракує {n}',
  tagNoFit: 'не влізе',
  toastNoThread: 'На «{name}» бракує ниток: треба {cost}, а в тебе {have}.',
  toastNoFit: '«{name}» уже нікуди не влізе.',
  toastNotYourTurn: 'Зараз не твій хід.',
  marketEmpty: 'Коло порожнє. Лишилося тільки прясти.',

  // ---- game: placing ----
  placeHint: 'Тягни клапоть пальцем або торкнися клітинки. Крути й перевертай кнопками.',
  placeHintLatka: 'Латка! Торкнися будь-якої дірки, щоб її залатати.',
  btnRotate: 'Повернути',
  btnFlip: 'Перевернути',
  btnCancel: 'Назад у коло',
  btnSew: 'Пришити',
  btnSewCost: 'Пришити · {cost}',
  btnSewBad: 'Сюди не лізе',
  btnSewLatka: 'Залатати',
  previewPay: 'Нитки: {from} → {to}',
  previewMove: 'Ніч: {from} → {to}',
  previewBell: 'Дзвін: +{n}',
  previewLatka: 'По дорозі латка',
  previewTurnStays: 'Після цього знову ходиш ти',
  previewTurnPasses: 'Після цього ходить {name}',

  // ---- game: pass ----
  btnPass: 'Прясти · +{n}',
  btnPassConfirm: 'Точно прясти? +{n}',
  passHint: 'Нічого не шиєш: стаєш на крок попереду суперника й береш по мотку за кожен крок.',

  // ---- game: log and toasts ----
  logBuy: '{name} пришиває «{acc}» за {threads}',
  logPass: '{name} пряде: +{threads}',
  logPatch: '{name} латає дірку',
  toastBell: 'Дзвін: +{threads}.',
  toastBellTheirs: 'Дзвін для {name}: +{threads}.',
  toastLatkaYours: 'Твоя латка! Залатай нею будь-яку дірку.',
  toastLatkaTheirs: '{name} хапає латку.',
  toastCatYours: 'Мур. Кіт Смалець лягає на твою ковдру: +6.',
  toastCatTheirs: '{name} дістає кота Смальця: +6.',
  toastYourTurn: 'Твій хід',
  toastArrived: '{name} вже чує третіх півнів і більше не ходить.',
  waitTheirTurn: 'Поки що можна роздивитися коло й прицінитися.',

  // ---- end of the game: staged reveal ----
  revealRooster: 'Треті півні!',
  revealRoosterSub: 'Голки вниз. Рахуємо.',
  revealThread: 'Мотки ниток',
  revealMoth: 'Міль рахує дірки',
  revealMothNone: 'Міль лишилася голодна',
  revealMothLine: '{holes} × −2 = −{n}',
  revealCat: 'Кіт Смалець',
  revealCatNobody: 'Кіт не знайшов гідного квадрата й пішов спати на піч.',
  revealTotal: 'Разом',
  revealWinner: 'Перемагає {name}!',
  revealWinnerYou: 'Перемога твоя!',
  revealTie: 'Порівну. Тоді перемагає той, хто ходив другим: {name}.',
  revealSkip: 'Пропустити',
  resultMinutes: 'Шили {n} хв',
  resultStats: '{patches} · {spiders} · за прядкою {passes}',
  btnAgain: 'Ще одну ковдру',
  btnAgainWait: 'Чекаємо на відповідь…',
  againPartner: '{name} хоче ще одну ковдру.',
  againNote: 'У новій партії першим ходить той, хто програв.',
  btnToTitle: 'На головну',
  quiltTitles: [
    'Мереживо для молі',
    'Ковдра з характером',
    'Добротна відьомська ковдра',
    'Гордість шабашу',
    'Шито-крито!',
  ],

  // ---- hot seat ----
  hotseatBanner: 'Один пристрій: зараз за {name}',
  hotseatNames: ['Перша відьма', 'Друга відьма'],

  // ---- how to play ----
  howTitle: 'Як грати',
  how: [
    { h: 'Що шиємо', p: 'У кожного своя ковдра 8×8. Клапті берете зі спільного кола й пришиваєте, як влізе: їх можна крутити й перевертати.' },
    { h: 'Чий хід', p: 'Ходить той, хто позаду на стежці ночі. Якщо відстаєш далеко, робиш кілька ходів поспіль. Стали на одну клітинку: ходить той, хто прийшов останнім.' },
    { h: 'Узяти клапоть', p: 'Брати можна один із трьох клаптів одразу за Міллю. Платиш мотками ниток і йдеш уперед на стільки кроків, скільки показує годинник на клапті. Міль перелітає на місце взятого клаптя.' },
    { h: 'Або прясти', p: 'Нічого не береш: стаєш на крок попереду суперника й отримуєш моток за кожен крок.' },
    { h: 'Дзвони й павучки', p: 'Щойно минаєш дзвін, отримуєш 2 мотки і ще по одному за кожного павучка на своїй ковдрі.' },
    { h: 'Латки', p: 'На стежці лежать п\'ять латок на одну клітинку. Латку забирає той, хто першим дійде до неї або переступить, і одразу латає нею будь-яку дірку.' },
    { h: 'Кіт Смалець', p: 'Перший, у кого на ковдрі вийде суцільний квадрат 6×6, дістає кота. Це +6.' },
    { h: 'Кінець', p: 'Коли обоє дійшли до третіх півнів, рахуємо: мотки, що лишилися, мінус 2 за кожну дірку, плюс кіт. Порівну: перемагає той, хто ходив другим.' },
  ],
  howTip: 'Порада: павучки найкращі на початку ночі, а наприкінці важать тільки клітинки.',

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
    patch_first: 'Спершу приший латку.',
    no_patch: 'Латки зараз немає.',
    not_for_sale: 'Цей клапоть уже не можна взяти.',
    no_thread: 'Бракує ниток.',
    no_fit: 'Сюди клапоть не лізе.',
    unknown: 'Щось пішло не так.',
  },
} as const;

export type ErrorCode = keyof typeof UK.errors;

/** Ukrainian plural forms: [one, few, many], e.g. ['моток', 'мотки', 'мотків']. */
export const NOUNS = {
  thread: ['моток', 'мотки', 'мотків'],
  spider: ['павучок', 'павучки', 'павучків'],
  hole: ['дірка', 'дірки', 'дірок'],
  step: ['крок', 'кроки', 'кроків'],
  patch: ['клапоть', 'клапті', 'клаптів'],
  time: ['раз', 'рази', 'разів'],
} as const;

/** plural(3, NOUNS.thread) -> '3 мотки'. */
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

// The hub banner (server/lanInfo.ts)
export const BANNER_TITLE = 'ШИТО-КРИТО';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
