// THE THEME LAYER, part 2: every string of the UI (docs/PLAN.md 4, 5), and the functions that put a sentence together where
// Ukrainian needs cases and plurals. Components show these texts and never build a sentence of their own.
//   `{name}`-style placeholders are filled by `fmt`.
// The words of the game, few on purpose: стежка (the shared path) · вогнище (a player's fire) · людина, люди · ремесло (craft)
//   покликати (to call) · справа (job) · гурт (its crew) · коржик (the honey cake) · колода, сонце (the deck, the clock) · очки (points)
// A player is addressed neutrally: «ти», the present or the future tense, never a past tense that needs a gender.
import { roleOf, taskOf } from '../cards.ts';
import { ROLES, type CardId, type LogEntry, type Role, type RoleCount, type Seat, type TaskId, type TurnIntent, type TurnPreview } from '../../shared/types.ts';
import { GAME_NAME, LURE_UK, PEOPLE_UK, ROLE_UK, TASK_UK } from './names.ts';

export const UK = {
  // ---- app, title ----
  appTitle: GAME_NAME,
  appSubtitle: 'Одна стежка, два вогнища',
  titleTagline: 'Над річкою живе плем\'я, де кожного звуть по заслугах. Клич людей до свого вогнища, берися з ними до справ і встигни більше, поки не сіло сонце.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Хтось Новий',
  btnCreate: 'Нова гра на двох',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися до гри',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  openRoomEmpty: 'Гра {code} · там поки нікого',
  noOpenRooms: 'Поки що жодної. Створи гру, і друга людина побачить її тут.',
  soloTitle: 'Гра з ботом',
  btnBotGreedy: 'Бере, Що Ближче',
  btnBotGreedySub: 'Хапає очки й людей, на сусіда не дивиться.',
  btnBotStrong: 'Бачить Наперед',
  btnBotStrongSub: 'Рахує, що ти зробиш далі. Поблажок не буде.',
  botNameGreedy: 'Бере, Що Ближче',
  botNameStrong: 'Бачить Наперед',
  btnHotseat: 'Удвох на одному телефоні',
  btnHowTo: 'Як грати',
  howItWorks: 'Два телефони в одній Wi-Fi. Вечір триває хвилин двадцять п\'ять.',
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
  btnClose: 'Закрити',
  btnNext: 'Далі',
  btnPrev: 'Назад',
  btnGotIt: 'Зрозуміло',

  // ---- lobby ----
  lobbyTitle: 'Друге вогнище ще порожнє',
  lobbyCode: 'Код гри: {code}',
  lobbyWaiting: 'Хай друга людина відкриє цю саму адресу на своєму телефоні й натисне на гру у списку.',
  seatYou: 'ти',
  seatEmpty: 'вільне місце',

  // ---- game: top bar and the sun ----
  you: 'Ти',
  turnYours: 'Твій хід',
  turnTheirs: 'Ходить {name}',
  turnBot: '{name} думає…',
  lastRoundChip: 'Останній хід',
  scoreAria: 'Рахунок. {a}: {pa}. {b}: {pb}.',
  sunAria: 'До заходу сонця: {cards}',
  sunLast: 'Сонце сіло: останні ходи',
  sunLastYou: 'Сонце сіло: твій останній хід',

  // ---- game: the table ----
  rowAria: 'Стежка: {n} із 8',
  rowSlotEmpty: 'вільно',
  rowOldest: 'піде першим',
  cardNew: 'щойно',
  cardPushed: 'вийде з гри',                      // a move being picked would push this card off the path
  cardAria: '{name}, {role}',
  cardComing: 'прийде до тебе',                       // aria only: on the screen it is an order number
  lureAria: 'Медовий коржик: пригостити когось від сусіднього вогнища',
  taskSlotEmpty: 'Справ більше немає',
  taskAria: '{name}: {points}. Треба: {crew}.',
  taskReady: 'гурт є',
  taskThreat: 'зможе сусід',
  oppAria: '{name}: подивитися ближче',
  oppDoneAria: 'зроблено справ: {n}',
  capShort: 'до {n}',
  homeAria: '{role}: у тебе {n}, покликати можна до {max}',
  mySeats: '{n}/10',
  mySeatsAria: 'Біля твого вогнища зайнято {n} із 10 місць',

  // ---- game: the hint line says what can be done now ----
  pickHint: 'Торкнися людини на стежці, щоб покликати її ремесло.',
  pickHintLook: 'Торкнися людини на стежці. Або глянь, хто ще йде.',
  pickHintReady: 'Гурт для справи вже є. Поклич когось і зроби її.',
  lureHint: 'Кого пригостити? Прийде той, хто сів там останнім.',
  waitTheirTurn: 'Ходить {name}. Поки що роздивись, хто на стежці.',
  waitBot: '{name} думає…',
  passText: 'Кликати нікого. Лишається пропустити хід.',
  passTextTask: 'Кликати нікого, але справу зробити можна.',

  // ---- game: the action bar ----
  btnFlip: 'Хто ще йде?',
  flipNone: 'Лише раз за хід',
  flipDeckEmpty: 'Більше нікого',
  btnUndo: 'Назад',
  btnCall: 'Покликати {whom}',
  btnCallTask: 'Покликати і зробити: +{n}',
  btnLure: 'Пригостити',
  btnLureTask: 'Пригостити і зробити: +{n}',
  btnPass: 'Пропустити хід',
  btnPassTask: 'Зробити справу: +{n}',
  btnLog: 'Хід за ходом',
  btnHelp: 'Як грати',

  // ---- why a tap does nothing (toasts) ----
  whyNotYourTurn: 'Зараз не твій хід.',
  whyNobody: '{role}: на стежці нікого.',
  whyNoGuest: 'Біля сусіднього вогнища порожньо. Пригощати поки нікого.',
  whyNotOver: 'Біля сусіднього вогнища таких немає.',

  // ---- sheets ----
  oppTitle: 'Вогнище: {name}',
  homeTitle: 'Твоє вогнище',
  homeOrder: 'Зліва ті, хто сидить найдовше. Якщо стане тісно, вони підуть першими.',
  homeEmpty: 'Поки нікого. Поклич когось зі стежки.',
  oppEmpty: 'Тут поки нікого.',
  doneTitle: 'Зроблені справи',
  doneEmpty: 'Поки жодної.',
  scoreTitle: 'Рахунок',
  taskNeeds: 'Гурт: {crew}.',
  taskMine: 'Твій гурт у зборі. Справу можна зробити будь-яким ходом.',
  taskMiss: 'Тобі бракує: {crew}.',
  taskTheirsReady: '{name} уже має весь гурт.',
  taskTheirsMiss: '{name}: бракує {n}.',
  taskPile: 'Ще не відкрито справ: {n}.',
  taskAfter: 'Після справи гурт повертається на стежку.',
  roleCap: 'Зараз покличеш до {n}: двоє та ще по одному за кожного, хто вже в тебе.',
  roleRowPath: 'На стежці',
  roleRowMine: 'У тебе',
  roleRowTheirs: 'У сусіда',
  roleRowDeck: 'Ще в дорозі',
  roleTotal: 'Усього їх {n}.',
  lureTitle: 'Медовий коржик',
  lureText: 'Замість того, щоб кликати, пригости когось від сусіднього вогнища. Обираєш ремесло, і до тебе переходить той, хто сів там останнім. Коржик з\'їдають.',

  // ---- log ----
  logTitle: 'Хід за ходом',
  logEmpty: 'Вечір щойно почався.',
  logTurn: 'Хід {n} · {name}',

  // ---- toasts ----
  toastYourTurn: 'Твій хід',
  toastFirstYou: 'Вечір починається. Перший хід твій.',
  toastFirst: 'Вечір починається. Перший хід: {name}.',
  toastLast: 'Сонце сіло. Дограйте коло!',
  toastLured: '{name} пригощає коржиком: від тебе йде «{card}».',

  // ---- hints for the first game (shown once each; `hintsToggle` switches them off) ----
  tips: {
    call: { h: 'Поклич людей', p: 'Торкнися людини на стежці. До тебе прийдуть люди її ремесла, але спершу не більше двох.' },
    more: { h: 'Свої кличуть своїх', p: 'Кожен, хто вже сидить у тебе, приведе ще одного свого. Скільки прийде щонайбільше, написано під ремеслом.' },
    job: { h: 'Гурт зібрався', p: 'Справу можна зробити цим самим ходом, одну за хід. Щоб відкласти її, торкнися картки справи.' },
    crew: { h: 'Гурт іде на стежку', p: 'Хто зробив справу, той знову стоїть на стежці. Тепер цей гурт може покликати будь-хто з вас.' },
    cake: { h: 'Медовий коржик', p: 'Торкнися коржика, щоб пригостити когось від сусіднього вогнища. Ця людина перейде до тебе, але кликати цього ходу вже не вийде.' },
    look: { h: 'Хто ще йде?', p: 'Раз за хід можна вивести на стежку ще одну картку. Назад її не повернути, і сусід теж її побачить.' },
    threat: { h: 'Оглянься на сусіда', p: 'Позначку «зможе сусід» видно на справі, яку після твого ходу легко зробити навпроти.' },
    rowFull: { h: 'Стежка повна', p: 'На стежці вісім місць: коли прийде ще хтось, найдавніша картка вийде з гри. На ній так і написано.' },
    homeFull: { h: 'Біля вогнища тісно', p: 'Місць десять. Сяде одинадцята людина, і на стежку повернеться та, що сидить у тебе найдовше.' },
    last: { h: 'Сонце сіло', p: 'Колода порожня, нових людей не буде. Дограйте коло, щоб ходів у вас було порівну, і рахуйте очки.' },
  },
  tipsOff: 'Не показувати підказки',
  tipsOffDone: 'Підказки вимкнено. Увімкнути можна на головному екрані.',

  // ---- end of the game: staged reveal and the table ----
  revealClose: 'Сонце сіло',
  revealCloseSub: 'Рахуємо, чиє вогнище встигло більше.',
  revealNoTasks: 'Жодної справи. Зате посиділи!',
  revealPeople: 'Людей біля вогнища: {n}',
  revealTiePeople: 'Очок порівну. Тоді виграє вогнище, де більше людей.',
  revealTieSecond: 'Порівну і очок, і людей. Тоді виграє той, хто ходив другим.',
  revealWinner: '{name} перемагає!',
  revealWinnerYou: 'Перемога твоя!',
  revealLoserYou: 'Цього вечора тепліше навпроти.',
  revealSkip: 'Пропустити',
  resultRowTasks: 'Справи',
  resultRowPeople: 'Люди біля вогнища',
  resultRowPoints: 'Очки',
  resultStats: 'Ходів: {turns} · справ: {tasks}',
  resultMinutes: 'Грали {n} хв',
  btnAgain: 'Ще один вечір',
  btnAgainWait: 'Чекаємо на відповідь…',
  againPartner: '{name} хоче ще один вечір.',
  againNote: 'Нову партію починає той, хто програв.',
  btnToTitle: 'На головну',
  titles: [
    'Вогник, що більше димить',
    'Є де погріти руки',
    'Люди підсідають самі',
    'Видно з того берега',
    'Про цей вечір казатимуть онукам',
  ],

  // ---- hot seat ----
  hotseatBanner: 'Один телефон: зараз ходить {name}',
  hotseatPass: 'Передай телефон: {name}',
  hotseatNames: ['Лівий берег', 'Правий берег'],

  // ---- how to play: five short pages, each with a live example (docs/PLAN.md 4.6) ----
  howTitle: 'Як грати',
  how: [
    { id: 'goal', h: 'Мета', p: 'Два вогнища, між ними одна стежка. Клич людей зі стежки до себе й роби з ними справи: за них дають очки. Коли сонце сідає, виграє вогнище, де очок більше.', ex: 'Сонце котиться до сосен: стільки карток лишилося в колоді.' },
    { id: 'call', h: 'Хід', p: 'На початку ходу на стежку виходить хтось новий. Потім обери ремесло й поклич. Приходять до двох людей, спершу ті, хто чекає найдовше. За кожного такого, хто вже сидить у тебе, може прийти ще один.', ex: 'Один човняр уже тут, тож прийде до трьох.' },
    { id: 'job', h: 'Справи', p: 'Відкрито три справи. Є потрібний гурт? Зроби справу тим самим ходом, одну за хід, і отримай очки. А гурт повертається на стежку, просто сусідові під ніс.', ex: '«Нове вітрило»: двоє човнярів, двоє ткачів, +5. І всі четверо знову на стежці.' },
    { id: 'extra', h: 'Коржик і ще одна картка', p: 'Замість того, щоб кликати, можна взяти зі стежки медовий коржик і пригостити когось від сусіднього вогнища. Обираєш ремесло, і до тебе йде той, хто сів там останнім. А кнопка «Хто ще йде?» раз за хід виводить на стежку ще одну картку. Її бачите обоє.', ex: 'Один коржик, і «Спить До Обіду» вже біля твого вогнища.' },
    { id: 'end', h: 'Місця і кінець', p: 'На стежці 8 місць: зайві з найдавніших виходять із гри. Біля вогнища 10: зайві повертаються на стежку. Колода скінчилася, тож дограйте коло. Очок порівну? Виграє вогнище, де більше людей, а далі той, хто ходив другим.', ex: 'Дев\'ята картка прийшла, найдавніша пішла.' },
  ],
  howTip: 'Порада: перш ніж зробити справу, глянь, що сусід збере з твого гурту.',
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
    no_flips: 'Подивитися ще одну картку можна лише раз за хід.',
    deck_empty: 'Колода порожня: більше ніхто не йде.',
    no_people: 'Людей цього ремесла на стежці вже немає.',
    no_cake: 'Коржика на стежці вже немає.',
    no_target: 'Біля сусіднього вогнища таких немає.',
    must_act: 'Пропустити не можна: є кого покликати.',
    no_task: 'Цієї справи вже немає.',
    no_crew: 'Для цієї справи бракує людей.',
    unknown: 'Щось пішло не так.',
  },
} as const;

export type ErrorCode = keyof typeof UK.errors;
export type TipId = keyof typeof UK.tips;

// ---------- words and cases ----------

/** Ukrainian plural forms: [one, few, many]. */
export const NOUNS = {
  point: ['очко', 'очки', 'очок'],
  card: ['картка', 'картки', 'карток'],
  task: ['справа', 'справи', 'справ'],
} as const;

/** plural(3, NOUNS.point) -> '3 очки'. */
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

/** One person of a craft: who? and whom? (The plural «човнярів» is ROLE_UK[role].whom.) */
const ROLE_ONE: Record<Role, { who: string; whom: string }> = {
  r1: { who: 'човняр', whom: 'човняра' },
  r2: { who: 'ткач', whom: 'ткача' },
  r3: { who: 'кухар', whom: 'кухаря' },
  r4: { who: 'казкар', whom: 'казкаря' },
  r5: { who: 'вогняр', whom: 'вогняра' },
};
/** The name of a job after «зробити»: whom? what? */
export const TASK_WHAT: Record<TaskId, string> = {
  t01: 'Латку на вітрило', t02: 'Ковдру для малечі', t03: 'Юшку на всіх', t04: 'Плітки за вечерею', t05: 'Дрова з того берега',
  t06: 'Човен з іменем', t07: 'Сітку на рибу', t08: 'Копчену рибу', t09: 'Вечір страшних історій', t10: 'Нове вітрило',
  t11: 'Велику риболовлю', t12: 'Навіс від дощу', t13: 'Вечерю з довгими промовами', t14: 'Велике вогнище', t15: 'Свято до ранку',
  t16: 'Великий човен під вітрилом', t17: 'Сніданок на плоту', t18: 'Чай під ковдрою', t19: 'Постіль для гостей', t20: 'Нічну переправу',
};
const WHO = ['', 'один', 'двоє', 'троє', 'четверо', 'п\'ятеро', 'шестеро', 'семеро', 'восьмеро', 'дев\'ятеро', 'десятеро'];
const WHOM = ['', 'одного', 'двох', 'трьох', 'чотирьох', 'п\'ятьох', 'шістьох', 'сімох', 'вісьмох', 'дев\'ятьох', 'десятьох'];
const WITHOUT = ['', 'одної людини', 'двох людей', 'трьох людей', 'чотирьох людей', 'п\'ятьох людей', 'шістьох людей'];

/** who(2, 'r1') -> 'двоє човнярів'; who(1, 'r3') -> 'один кухар'. */
export function who(n: number, role: Role): string { return n === 1 ? `один ${ROLE_ONE[role].who}` : `${WHO[n] ?? n} ${ROLE_UK[role].whom}`; }
/** whom(2, 'r1') -> 'двох човнярів'; whom(1, 'r3') -> 'одного кухаря'. */
export function whom(n: number, role: Role): string { return n === 1 ? `одного ${ROLE_ONE[role].whom}` : `${WHOM[n] ?? n} ${ROLE_UK[role].whom}`; }
/** people(1) -> 'одна людина'; people(5) -> 'п'ятеро людей'. */
export function people(n: number): string { return n === 1 ? 'одна людина' : `${WHO[n] ?? n} людей`; }

function joinAnd(parts: string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} і ${parts[parts.length - 1]}`;
}
/** crewText({ r1: 2, r2: 1, ... }) -> 'двоє човнярів і один ткач'. */
export function crewText(crew: RoleCount): string { return joinAnd(ROLES.filter((r) => crew[r] > 0).map((r) => who(crew[r], r))); }

/** A person's nickname, or the name of the cake. */
export function cardName(id: CardId): string { return roleOf(id) === null ? LURE_UK.name : PEOPLE_UK[id].name; }
export function taskName(id: TaskId): string { return TASK_UK[id].name; }
const q = (s: string): string => `«${s}»`;
const list = (cards: readonly CardId[]): string => joinAnd(cards.map((c) => q(cardName(c))));
/** A player's name inside a sentence: names of several words are nicknames here and stand in quotes. */
export function nick(name: string): string { return /[\s,]/.test(name) ? q(name) : name; }
/** A player's name where there is little room (the top bar, the turn chip): at most eight characters. */
export function shortName(name: string): string { return [...name].length <= 8 ? name : `${[...name].slice(0, 8).join('').replace(/[\s,]+$/, '')}…`; }

// ---------- sentences ----------

/**
 * The hint line while a move is chosen: what it does (`main`), and one thing worth knowing about it (`note`), or null.
 * With a job chosen `main` may take two lines and the note is not shown; without one, each is one line.
 */
export function previewText(intent: TurnIntent, p: TurnPreview): { main: string; note: string | null } {
  let main: string;
  if (intent.t === 'call') main = `${p.come.length === 1 ? 'Прийде' : 'Прийдуть'} ${who(p.come.length, intent.role)}`;
  else if (intent.t === 'lure') main = `Прийде ${q(cardName(p.come[0]))}`;
  else main = 'Кликати нікого';
  if (p.task) main += `, ${intent.t === 'pass' ? 'але' : 'і'} можна зробити ${q(TASK_WHAT[p.task])}: +${p.points}`;
  main += p.task ? '' : '.';
  let note: string | null = null;
  if (p.task === null && p.possible.length > 0) note = `Справа зачекає: ${q(taskName(p.possible[0]))}.`;
  else if (p.threats.length > 0) note = `Сусід зможе: ${q(taskName(p.threats[0].task))}, +${p.threats[0].points}.`;
  else if (p.back.length > 0) note = `Тісно: ${people(p.back.length)} ${p.back.length === 1 ? 'повернеться' : 'повернуться'} на стежку.`;
  else if (p.leave.length > 0) note = p.leave.length === 1 ? `Стежка повна: зникне ${q(cardName(p.leave[0]))}.` : `Стежка повна: зникне карток: ${p.leave.length}.`;
  return { main, note };
}
/** The confirm button. */
export function confirmText(intent: TurnIntent, p: TurnPreview): string {
  if (intent.t === 'call') return p.task ? fmt(UK.btnCallTask, { n: p.points }) : fmt(UK.btnCall, { whom: WHOM[p.come.length] ?? p.come.length });
  if (intent.t === 'lure') return p.task ? fmt(UK.btnLureTask, { n: p.points }) : UK.btnLure;
  return p.task ? fmt(UK.btnPassTask, { n: p.points }) : UK.btnPass;
}
/** «бракує {n}» in the job sheet: missingText(2) -> 'двох людей'. */
export function missingText(n: number): string { return WITHOUT[n] ?? `${n} людей`; }

/** One line of the log. `names` by seat. */
export function logText(e: LogEntry, names: readonly [string, string]): string {
  const name = nick(names[e.seat]);
  switch (e.k) {
    case 'start': return `Вечір починається. На стежці ${list(e.cards)}.`;
    case 'arrive':
      if (roleOf(e.card) === null) return e.look ? `${name} дивиться, хто ще йде. А там медовий коржик!` : 'На стежці з\'являється медовий коржик.';
      return e.look ? `${name} дивиться, хто ще йде: ${q(cardName(e.card))}.` : `На стежку виходить ${q(cardName(e.card))}.`;
    case 'last': return 'Сонце сіло: колода порожня. Це останнє коло.';
    case 'call': return `${name} кличе ${whom(e.cards.length, e.role)}: ${list(e.cards)}.`;
    case 'lure': return `${name} пригощає коржиком: ${q(cardName(e.card))} переходить до іншого вогнища.`;
    case 'pass': return `${name} пропускає хід: кликати нікого.`;
    case 'task': return `${name} робить ${q(TASK_WHAT[e.task])}: +${e.points}. Гурт іде на стежку.`;
    case 'back': return `Біля вогнища тісно. На стежку ${e.cards.length === 1 ? 'повертається' : 'повертаються'} ${list(e.cards)}.`;
    case 'leave': return `Стежка повна. З гри ${e.cards.length === 1 ? 'виходить' : 'виходять'} ${list(e.cards)}.`;
    case 'open': return `Нова справа: ${q(taskName(e.task))}, ${plural(taskOf(e.task).points, NOUNS.point)}.`;
  }
}

/** «What changed»: the opponent's last turn in one sentence, from its log entries. Null when there was none. */
export function changedText(entries: readonly LogEntry[], seat: Seat, name: string): string | null {
  const mine = entries.filter((e) => e.seat === seat);
  const act = mine.filter((e) => e.k === 'call' || e.k === 'lure' || e.k === 'pass').pop();
  if (!act) return null;
  const job = mine.find((e) => e.k === 'task' && e.turn === act.turn);
  let s = nick(name);
  if (act.k === 'call') s += ` кличе ${whom(act.cards.length, act.role)}`;
  else if (act.k === 'lure') s += ` переманює ${q(cardName(act.card))}`;
  else s += ' пропускає хід';
  if (job && job.k === 'task') s += ` і робить ${q(TASK_WHAT[job.task])}: +${job.points}`;
  return `${s}.`;
}

// ---------- the hub banner (server/lanInfo.ts) ----------
export const BANNER_TITLE = 'ДВА ВОГНИЩА';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
