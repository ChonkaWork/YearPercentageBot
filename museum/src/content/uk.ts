// Every string of the UI (docs/PLAN.md 3, 4, 5), and the functions that put a sentence together where Ukrainian needs cases and
// plurals. Components show these texts and never build a sentence of their own. `{name}`-style placeholders: `fmt`.
// The words of the game, few on purpose: зал · безлад · експонат · сила · монета · комора · рука, колода, скид · подія · хід;
// later nights add: підкинути (2) · хист (3) · бадьорість, куняти (4) · помічник (5).
// A player is addressed as «ти», in the present or the future tense, never in a past tense that would need a gender.
import type { Act, Card, CardId, Effect, Forecast, GameView, Hall, LogEntry, NightNo, NightResult, Preview, Seat, SeatStats } from '../shared/types.ts';
import { HALLS } from '../shared/types.ts';
import { rulesOf } from './nights.ts';
import type { Guide } from '../ai/guide.ts';
import type { Step } from '../engine/replay.ts';
import { costNow } from '../engine/rules.ts';
import { cardOf } from './cards.ts';
import { eventOf } from './events.ts';
import { exhibitOf } from './exhibits.ts';
import { CARD_UK, EVENT_UK, EXHIBIT_UK, GAME_NAME, HALL_UK, KEEPER_UK, MUSEUM_NAME, NIGHT_UK } from './names.ts';
export { CARD_UK, EVENT_UK, EXHIBIT_UK, GAME_NAME, HALL_UK, KEEPER_UK, LEVEL_UK, MUSEUM_NAME, NIGHT_UK } from './names.ts';

export const UK = {
  // ---- app, title ----
  appTitle: GAME_NAME,
  appSubtitle: 'Нічна зміна в музеї на двох',
  titleTagline: `${MUSEUM_NAME} зачинено до ранку. Експонати про це не знають. До світанку все має стояти за склом.`,
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Хтось із ліхтариком',
  btnCreate: 'Нова зміна на двох',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися на зміну',
  codeLabel: 'Код зміни',
  codePlaceholder: '1111',
  openRooms: 'Відкриті зміни в цій мережі',
  openRoomLine: 'Зміна {code} · {name} чекає',
  openRoomEmpty: 'Зміна {code} · там поки нікого',
  noOpenRooms: 'Поки що жодної. Почни зміну, і друга людина побачить її тут.',
  soloTitle: 'Без другого телефона',
  btnBot: 'З напарником від гри',
  btnBotSub: 'Підкидає карти, твоїх не чіпає.',
  botName: 'Напарник',
  btnHotseat: 'Удвох на одному телефоні',
  btnHotseatSub: 'Передавайте телефон з рук у руки.',
  btnHowTo: 'Як грати',
  howItWorks: 'Два телефони в одній мережі Wi-Fi. Одна ніч триває 20-30 хвилин.',
  hintsToggle: 'Підказки під час гри',
  hintsOn: 'увімкнено',
  hintsOff: 'вимкнено',
  campaignTitle: 'Шість ночей',
  campaignLocal: 'Ночі, виграні на цьому телефоні',
  campaignLampAria: 'Ніч {n}, «{name}»: {state}',
  lampLocked: 'ще зачинено',
  lampOpen: 'ще не виграна',

  // ---- connection ----
  connecting: 'Шукаємо музей на ноутбуці…',
  reconnecting: 'Зв\'язок зник. Повертаємось…',
  offline: 'Немає зв\'язку з ноутбуком. Перевір Wi-Fi і чи запущено гру на ноутбуці.',
  partnerAway: '{name} зникає зі зв\'язку. Чекаємо…',
  partnerBack: '{name} знову тут.',
  btnLeave: 'Вийти з гри',
  leaveConfirm: 'Вийти? Зміна збережеться, і до неї можна повернутися з цим самим кодом.',
  leaveConfirmLocal: 'Вийти? Цю ніч буде збережено на цьому телефоні.',
  btnStop: 'Почати ніч спочатку',
  stopConfirm: 'Кинути цю ніч і повернутися до вибору? Її не буде збережено.',
  btnYes: 'Так',
  btnNo: 'Ні',
  btnClose: 'Закрити',
  btnGotIt: 'Зрозуміло',

  // ---- lobby ----
  lobbyTitle: 'Чекаємо на напарника',
  lobbyCode: 'Код зміни: {code}',
  lobbyWaiting: 'Хай друга людина відкриє цю саму адресу на своєму телефоні й натисне на зміну у списку.',

  // ---- setup ----
  setupTitle: 'Збираємось на зміну',
  setupNight: 'Яка ніч?',
  setupNightLocked: 'Спершу виграйте ніч {n}.',
  setupLevel: 'Наскільки суворо?',
  setupWho: 'Хто ти сьогодні?',
  setupPartner: 'А напарник?',
  setupTaken: '{name}',
  setupOwn: 'Своя карта: «{card}»',
  setupKnack: 'Хист: {knack}',
  setupKnackLater: 'Хист відкриється третьої ночі.',
  btnReady: 'На зміну!',
  btnReadyWait: 'Чекаємо, поки збереться {name}…',
  partnerReady: '{name} уже в халаті й чекає.',
  setupChanged: '{name} змінює ніч. Глянь і натисни ще раз.',

  // ---- night intro ----
  introNight: 'Ніч {n}',
  introNew: 'Нове цієї ночі',
  introTurn: 'Як іде хід',
  introSteps: [
    { h: 'Хід починає музей', p: 'Одна нічна подія, потім бешкетує кожен експонат, що не спить. На екрані видно, що сталося і чому.' },
    { h: 'Потім граєш ти', p: 'Грай карти з руки. Монети на нові карти з комори. Сила на експонати. Усе, що не витрачено, згорає.' },
    { h: 'Експонат за склом', p: 'Коли на експонаті набралося сили стільки, скільки на ньому написано, він вертається за скло, а в його залі прибирається 3 безлади.' },
    { h: 'Кінець ходу', p: 'Зіграні карти йдуть у скид, ти береш п\'ять нових.' },
  ],
  introYou: 'Ти сьогодні {name}, {job}.',
  introExample: 'Наприклад',
  introLevelNote: 'Межа цієї ночі: {limit} безладу в залі.',
  btnStart: 'Заступаємо',
  btnStartWait: 'Чекаємо, поки дочитає {name}…',

  // ---- table: top ----
  turnYours: 'Твій хід',
  turnTheirs: 'Ходить {name}',
  turnBot: 'Ходить напарник',
  turnMuseum: 'Ходить музей',
  topAria: 'Ніч {n}, хід {turn}',
  btnLog: 'Що сталося',
  btnHelp: 'Допомога',

  // ---- table: halls and exhibits ----
  hallAria: '{hall}: {mess} із {limit} безладу',
  hallQuiet: 'Тут тихо',
  hallDone: 'Усі за склом',
  hallNext: 'Ще спить: {n}',
  hallRisk: 'може впасти',
  exhibitAria: '{name}. Сили: {put} з {need}. {line}.',
  exhibitFresh: 'щойно встає',
  exhibitTake: 'Забрати {n}',
  roamHere: 'Мамонт зараз {at}',
  roamNext: 'далі {to}',

  // ---- table: storeroom ----
  storeTitle: 'Комора',
  storeEmpty: 'порожньо',
  storeAria: '{name}, {coins}. {line}.',
  storeLeft: 'Ще в коморі: {n}',

  // ---- table: people ----
  you: 'Ти',
  deckShort: 'Колода {n}',
  discardShort: 'Скид {n}',
  handShort: 'У руці {n}',
  pepAria: 'Бадьорість: {n} із 5',
  giftNext: 'Наступного ходу: {what}',
  aidesTitle: 'Помічники',

  // ---- table: the action bar ----
  poolCoins: 'монет',
  poolStr: 'сили',
  btnPlayAll: 'Зіграти все',
  btnPlay: 'Зіграти',
  btnEnd: 'Завершити хід',
  btnEndAnyway: 'Усе одно завершити',
  btnBuy: 'Купити за {n}',
  btnBack: 'Повернути за скло',
  btnToss: 'Підкинути',
  btnTossOff: 'Уже підкинуто',
  btnCancel: 'Не зараз',
  btnSkip: 'Далі',

  // ---- the hint line: what now ----
  now: {
    museum: 'Музей ходить першим. Дивись, що сталося.',
    plain: 'Зіграй карти: торкнися кнопки «Зіграти все».',
    choice: '«{card}»: торкнися карти й вибери.',
    choiceAt: '«{card}»: торкнися карти, а тоді залу {hall}.',
    calm: 'Є {str}. Торкнися експоната, щоб покласти.',
    calmAt: 'Є {str}. Поклади на експонат: {who}.',
    calmDone: 'Є {str}. Вистачить, щоб повернути за скло: {who}.',
    buy: 'Є {coins}. Торкнися карти в коморі, щоб купити.',
    buyAt: 'Є {coins}. Можна купити: {card}.',
    end: 'Усе зроблено. Завершуй хід.',
    endSave: 'На комору не вистачає. Завершуй хід.',
    endSkip: 'Купувати більше не обов\'язково. Можна завершувати хід.',
    theirs: 'Ходить {name}. Роздивись свою руку.',
    toss: 'Ходить {name}. Можеш підкинути одну карту.',
    tossed: 'Карту підкинуто. Тепер дивись, як ходить {name}.',
    botWants: 'Напарнику згодилась би твоя карта «{card}».',
    hall: 'У якому залі прибрати?',
    either: 'Що з двох?',
  },
  endWarn: { cards: 'У руці ще є карти.', str: 'Згорить {str}.', coins: 'Згорить {coins}, а в коморі є що купити.' },

  // ---- why a tap does nothing (toasts) ----
  why: {
    notYours: 'Зараз ходить {name}.',
    noStr: 'Немає сили. Її дають карти, наприклад «Швабра».',
    noCoins: 'Бракує монет: треба {need}, є {have}.',
    notTossing: 'Підкидати карти можна з другої ночі.',
    alreadyTossed: 'Одну карту за хід уже підкинуто.',
    emptyHand: 'Рука порожня. Нові карти прийдуть у кінці ходу.',
    wait: 'Хвилинку, музей ще ходить.',
  },

  // ---- sheets ----
  exhibitSheet: { does: 'Щоходу', needs: 'Треба сили', has: 'Уже є', then: 'Повернеться за скло, і тут прибереться 3 безлади.', fresh: 'Щойно встає. Бешкетуватиме з наступного ходу.' },
  hallSheet: { mess: 'Безлад', limit: 'Набереться {limit}, і ніч програно.', next: 'Наступного ходу', back: 'Уже за склом', nobody: 'Поки нікого.' },
  personSheet: { hand: 'У руці', played: 'Зіграно цього ходу', deck: 'У колоді', discard: 'У скиді', aides: 'Помічники', order: 'Що є в колоді, видно. У якому порядку, не знає ніхто.', empty: 'Порожньо.' },
  logTitle: 'Що сталося',
  logEmpty: 'Ніч щойно почалася.',
  logTurn: 'Хід {n} · {name}',

  // ---- toasts ----
  toastYourTurn: 'Твій хід',
  toastTossed: '{name} підкидає тобі «{card}»',
  toastLate: 'Глибока ніч. Тихих подій більше не буде.',
  toastDawn: 'Скоро світанок! Тепер щоходу ще +1 безлад у кожному залі.',
  toastRisk: '{hall}: тут уже небезпечно!',

  // ---- hints for the first nights (each once per device; `hintsToggle` switches them off) ----
  tips: {
    danger: { h: 'Музей ходить першим', p: 'Подія, а за нею кожен, хто не спить. Під картинкою написано, що саме він робить щоходу.' },
    playAll: { h: 'Зіграй карти', p: 'Картки з руки дають монети й силу. Одна кнопка зіграє всі, де вибирати не треба.' },
    choice: { h: 'Де прибрати?', p: 'Торкнися карти, а потім залу, де прибрати. Червоні клітинки показують, де безладу може додатися.' },
    calm: { h: 'Сила на експонат', p: 'Торкнися експоната, і вся сила піде на нього. Набереться досить, і він знову за склом. Сила лишається на ньому й на наступний хід.' },
    back: { h: 'Є один!', p: 'Експонат за склом, а в його залі стало чистіше на 3. Незабаром там прокинеться наступний.' },
    buy: { h: 'Комора', p: 'За монети купуй нові карти. Вони йдуть у скид, а коли колода скінчиться, прийдуть у руку.' },
    end: { h: 'Завершуй хід', p: 'Монети й сила до завтра не доживуть, тож витрать усе, що можеш. Потім візьмеш п\'ять нових карт.' },
    risk: { h: 'Обережно, тут повно', p: 'Червоні клітинки показують, скільки безладу може додатися наступного ходу. Дійде до краю, і ніч програно.' },
    toss: { h: 'Твоя карта, партнерів хід', p: 'Торкнися своєї карти, щоб підкинути її. Вона спрацює одразу, але в тебе на наступний хід буде на одну менше.' },
    knack: { h: 'Хист', p: 'Він спрацьовує сам. Який він, побачиш, якщо торкнешся свого портрета.' },
    pep: { h: 'Бадьорість', p: 'Лампочки під портретом. Згасне остання, і в кожному залі додасться 1 безлад.' },
    aide: { h: 'Помічник лишається', p: 'Ця карта не йде у скид. Вона працюватиме на початку кожного твого ходу.' },
    roam: { h: 'Мамонт на ходу', p: 'Стрілка показує, куди він піде далі. Поверни його за скло там, де найбільший безлад.' },
  },
  tipsOff: 'Не показувати підказки',
  tipsOffDone: 'Підказки вимкнено. Увімкнути можна на головному екрані.',

  // ---- result ----
  wonTitle: 'Світає. Усе за склом!',
  wonSub: ['', 'Директорка дещо помітить. Скажете, що так і було.', 'Директорка нічого не помітить. Майже.', 'Директорка спитає, чи ви взагалі тут були.'],
  starsText: ['', 'Дожили до ранку', 'Чиста робота', 'Музей аж блищить'],
  lostTitle: 'Зал розгромлено',
  lostSub: '{hall}: {n} безладу. Далі чергує бригада з ремонту.',
  lostHow: 'Як це сталося',
  resultMess: 'Безлад зранку',
  resultBack: 'Повернулися за скло',
  resultLeft: 'Ще гуляють: {n}',
  resultUnlocked: 'Відкрито ніч {n}: «{name}»',
  resultBest: 'Ваш найкращий результат цієї ночі.',
  resultNextStar: 'До наступної зірки: не більше {n} безладу на всі зали.',
  resultStats: '{turns}, {minutes}',
  statBack: 'Повернуто за скло',
  statTidied: 'Прибрано',
  statBought: 'Куплено',
  statTossed: 'Підкинуто',
  statDozed: 'Куняли',
  btnAgainWon: 'Наступна ніч',
  btnAgainLost: 'Ще раз',
  btnAgainLast: 'Ще одна зміна',
  btnToTitle: 'На головну',
  campaignDone: 'Усі шість ночей позаду. Лишилося зібрати зірки.',
  titles: {
    back: 'Голос, якого слухається навіть гармата', tidied: 'Ганчірка в одній руці, совок у другій', bought: 'Комора знає в обличчя',
    tossed: 'Завжди підкине в потрібну мить', dozed: 'На п\'ять хвилиночок', calm: 'Спокій і залізні нерви',
  },

  // ---- one phone ----
  hotseatPass: 'Передай телефон: {name}',
  hotseatNames: ['Перша зміна', 'Друга зміна'],
  hotseatToss: 'Карта від напарника',

  // ---- help: three tabs ----
  helpTitle: 'Допомога',
  helpTabs: { how: 'Як грати', words: 'Слова', night: 'Ця ніч' },
  helpNightFirst: 'Першої ночі нових правил немає. Усе потрібне на вкладці «Як грати».',
  how: [
    { h: 'Мета', p: 'Удвох повернути всі експонати ночі за скло. Якщо в будь-якому залі набереться {limit} безладу, ніч програно.' },
    { h: 'Хід починає музей', p: 'Одна нічна подія, потім бешкетує кожен експонат, що не спить. А в залі, де стало тихо, прокидається наступний.' },
    { h: 'Потім граєш ти', p: 'Грай карти з руки в будь-якому порядку. Монети на нові карти з комори. Сила на експонати. Усе, що не витрачено, згорає.' },
    { h: 'Експонат за склом', p: 'Сила лежить на експонаті, поки він не повернеться, хоч і кілька ходів. Набралося досить? Він за склом, а в його залі прибирається 3 безлади.' },
    { h: 'Кінець ходу', p: 'Зіграні карти йдуть у скид, ти береш п\'ять нових. Колода скінчилася? Скид перемішується і стає колодою.' },
    { h: 'Зірки', p: 'Що менше безладу лишилося до ранку, то більше зірок. Наступна ніч відкриється й за одну.' },
  ],
  words: [
    { from: 1, w: 'Безлад', p: 'Скільки накоїли в залі. Зал витримує {limit}.' },
    { from: 1, w: 'Сила', p: 'Кладеться на експонати. На наступний хід не лишається, а от покладена на експонат лишається.' },
    { from: 1, w: 'Монети', p: 'На карти з комори. На наступний хід не лишаються.' },
    { from: 1, w: 'Комора', p: 'Чотири відкриті карти на продаж. Купив одну, на її місце лягає нова.' },
    { from: 1, w: 'Скид', p: 'Сюди йдуть зіграні й куплені карти. З нього потім виходить нова колода.' },
    { from: 1, w: 'Найчистіший зал', p: 'Той, де безладу найменше. Якщо порівну, то лівіший.' },
    { from: 1, w: 'Глибока ніч', p: 'Коли нічні події скінчаться, їх перемішують, уже без тихих. Далі гучніше.' },
    { from: 1, w: 'Світанок', p: 'Хід триває десять хвилин. О шостій починає світати, і щоходу додається ще 1 безлад у кожному залі. Не тягніть.' },
    { from: 2, w: 'Підкинути', p: 'Зіграти свою карту в хід партнера. Уся користь йому, крім слова «партнеру»: це вже тобі.' },
    { from: 3, w: 'Хист', p: 'Те, що твій персонаж уміє сам. Спрацьовує без кнопок.' },
    { from: 3, w: 'Або', p: 'Карта з двох половин. Обираєш одну.' },
    { from: 4, w: 'Бадьорість', p: 'П\'ять лампочок. Згасли всі, і ти куняєш: у кожному залі +1 безлад, а лампочки знову горять.' },
    { from: 5, w: 'Помічник', p: 'Карта, що лишається перед тобою і працює щоходу. Якщо її підкинути, спрацює лише раз.' },
    { from: 6, w: 'Мамонт', p: 'Не має свого залу. Щоходу переходить у наступний: Природа, Старовина, Побут і знов по колу.' },
  ],

  // ---- intent and room errors ----
  errors: {
    bad_version: 'Сторінка застаріла. Онови її.',
    bad_frame: 'Щось пішло не так. Онови сторінку.',
    no_room: 'Такої зміни немає. Перевір код.',
    room_full: 'На цій зміні вже двоє.',
    bad_token: 'Місце на цій зміні вже не твоє. Приєднайся знову.',
    limit_reached: 'Забагато змін одразу. Закрийте зайві.',
    rate_limited: 'Не так швидко.',
    not_in_room: 'Спершу приєднайся до зміни.',
    bad_phase: 'Зараз так не можна.',
    not_your_turn: 'Зараз не твій хід.',
    your_turn: 'Підкидати карти можна тільки в хід партнера.',
    locked: 'Ця ніч ще зачинена.',
    taken: 'Цей персонаж уже зайнятий.',
    no_card: 'Цієї карти в руці вже немає.',
    need_hall: 'Спершу вибери зал.',
    no_or: 'У цієї карти немає другої половини.',
    no_plain: 'Немає карт, які можна зіграти без вибору.',
    no_exhibit: 'Тут уже тихо.',
    no_strength: 'Немає сили.',
    nothing_to_take: 'Забирати нічого: цього ходу сили тут не було.',
    no_slot: 'Цієї карти в коморі вже немає.',
    no_coins: 'Бракує монет.',
    no_toss: 'Підкидати карти можна з другої ночі.',
    tossed: 'Одну карту за хід уже підкинуто.',
    unknown: 'Щось пішло не так.',
  },
} as const;

export type ErrorCode = keyof typeof UK.errors;
export type TipId = keyof typeof UK.tips;

// ---------- words and cases ----------

/** Ukrainian plural forms: [one, few, many]. */
export const NOUNS = {
  str: ['сила', 'сили', 'сил'],
  coin: ['монета', 'монети', 'монет'],
  mess: ['безлад', 'безлади', 'безладу'],
  card: ['карта', 'карти', 'карт'],
  pep: ['бадьорість', 'бадьорості', 'бадьорості'],
  turn: ['хід', 'ходи', 'ходів'],
  minute: ['хвилина', 'хвилини', 'хвилин'],
  star: ['зірка', 'зірки', 'зірок'],
} as const;
type Forms = readonly [string, string, string];

/** plural(3, NOUNS.coin) -> '3 монети'. */
export function plural(n: number, forms: Forms, withNumber = true): string {
  const a = Math.abs(n) % 100; const b = a % 10;
  const word = a > 10 && a < 20 ? forms[2] : b === 1 ? forms[0] : b >= 2 && b <= 4 ? forms[1] : forms[2];
  return withNumber ? `${n} ${word}` : word;
}
/** signed(2, NOUNS.str) -> '+2 сили'; signed(-1, NOUNS.mess) -> '−1 безлад' (a real minus sign). */
export function signed(n: number, forms: Forms): string { return `${n < 0 ? '−' : '+'}${Math.abs(n)} ${plural(n, forms, false)}`; }

/** fmt('Зміна {code}', { code: '1111' }) -> 'Зміна 1111'. Unknown placeholders stay as they are. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
export function errorText(code: string): string { return (UK.errors as Record<string, string>)[code] ?? UK.errors.unknown; }
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** A player's name where there is little room: at most nine characters. */
export function shortName(name: string): string { return [...name].length <= 9 ? name : `${[...name].slice(0, 8).join('').replace(/[\s,]+$/, '')}…`; }

// ---------- cards ----------

export function cardName(c: CardId): string { return CARD_UK[c].name; }

function effectShort(e: Effect): string {
  switch (e.k) {
    case 'str': return signed(e.n, NOUNS.str);
    case 'coin': return signed(e.n, NOUNS.coin);
    case 'strPer': return '+1 сила за кожен експонат';
    case 'tidy': return e.where === 'worst' ? `${signed(-e.n, NOUNS.mess)}, де найгірше` : signed(-e.n, NOUNS.mess);
    case 'draw': return e.n === 1 ? 'візьми карту' : `візьми ${plural(e.n, NOUNS.card)}`;
    case 'pep': return `${e.who === 'both' ? 'обом ' : ''}${signed(e.n, NOUNS.pep)}`;
    case 'gift': return e.what === 'draw' ? (e.n === 1 ? 'партнеру ще карта' : `партнеру ще ${plural(e.n, NOUNS.card)}`) : `партнеру ${signed(e.n, NOUNS[e.what])}`;
  }
}
/** A number and its noun stay in one line on a card (no-break space); «бадьорість» is too long for that. */
const tie = (s: string): string => s.replace(/(\d) (?=(?:сил|монет|безлад|карт))/g, '$1\u00A0');
/** The line on a card, written from its data: «+2 сили, візьми карту». */
export function cardLine(c: CardId): string {
  const d = cardOf(c); const list = d.effects.map(effectShort).join(', ');
  return tie(cap(d.aide ? `щоходу ${list}` : d.or ? `${list} або ${d.or.map(effectShort).join(', ')}` : list));
}
function effectLong(e: Effect): string {
  switch (e.k) {
    case 'str': return `${signed(e.n, NOUNS.str)} на експонати цього ходу.`;
    case 'coin': return `${signed(e.n, NOUNS.coin)} на комору цього ходу.`;
    case 'strPer': return '+1 сила за кожен експонат, що зараз не спить.';
    case 'tidy': return e.where === 'worst' ? `Прибирає ${plural(e.n, NOUNS.mess)} там, де безладу найбільше.` : `Прибери ${plural(e.n, NOUNS.mess)} в одному залі. Обираєш ти.`;
    case 'draw': return `Візьми ще ${e.n === 1 ? 'одну карту' : plural(e.n, NOUNS.card)} зі своєї колоди.`;
    case 'pep': return e.who === 'both' ? `${signed(e.n, NOUNS.pep)} вам обом.` : `${signed(e.n, NOUNS.pep)} тобі.`;
    case 'gift': return e.what === 'draw' ? 'Партнер почне свій наступний хід із зайвою картою.' : `Партнер почне свій наступний хід, маючи ${signed(e.n, NOUNS[e.what])}.`;
  }
}
/** The same in full sentences, for the card sheet. */
export function cardText(c: CardId): string {
  const d = cardOf(c); const text = d.effects.map(effectLong).join(' ');
  if (d.aide) return `Лишається на столі, працює одразу й щоходу: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  return d.or ? `${text} Або: ${d.or.map(effectLong).join(' ')}` : text;
}

// ---------- exhibits and events ----------

function actShort(a: Act, where: 'exhibit' | 'event'): string {
  switch (a.k) {
    case 'mess': {
      const n = signed(a.n, NOUNS.mess);
      return a.where === 'here' ? `${n} тут` : a.where === 'all' ? `${n} у кожному залі` : a.where === 'tidiest' ? `${n}, де найчистіше` : a.where === 'awake' ? `${n}, де не сплять` : `${n} ${HALL_UK[a.where].at}`;
    }
    case 'coin': return signed(a.n, NOUNS.coin);
    case 'str': return signed(a.n, NOUNS.str);
    case 'drop': return where === 'exhibit' ? `${signed(-a.n, NOUNS.card)} з руки` : `${signed(-a.n, NOUNS.card)} з руки`;
    case 'rest': return a.where === 'all' ? `${signed(-a.n, NOUNS.str)} на кожному експонаті` : `${signed(-a.n, NOUNS.str)} на собі`;
    case 'pep': return `${signed(a.n, NOUNS.pep)}${a.who === 'both' ? ' обом' : ''}`;
  }
}
/** What an exhibit does every turn, as it stands on its card: «+1 безлад тут». */
export function exhibitLine(id: string): string { return tie(cap(exhibitOf(id).acts.map((a) => actShort(a, 'exhibit')).join(', '))); }
/** What a night event does: «+1 безлад у Природі», or its joke when it does nothing. */
export function eventLine(id: string): string { const { acts } = eventOf(id); return acts.length === 0 ? EVENT_UK[id].say : cap(acts.map((a) => actShort(a, 'event')).join(', ')); }

// ---------- the log ----------

export type Names = readonly [string, string];

/** One change, as the end of a sentence: «+1 безлад у Природі». Null = nothing worth saying. */
function change(e: LogEntry, names: Names): string | null {
  switch (e.k) {
    case 'mess': return `${signed(e.n, NOUNS.mess)} ${HALL_UK[e.hall].at}`;
    case 'pool': return [e.str ? signed(e.str, NOUNS.str) : '', e.coins ? signed(e.coins, NOUNS.coin) : ''].filter(Boolean).join(', ');
    case 'pep': return `${names[e.who]}: ${signed(e.n, NOUNS.pep)}`;
    case 'drop': return `карта «${cardName(e.card.c)}» йде у скид`;
    case 'rest': return `${EXHIBIT_UK[e.id].short} ${signed(-e.n, NOUNS.str)}`;
    case 'draw': return e.cards.length > 0 ? `${signed(e.cards.length, NOUNS.card)} з колоди` : null;
    case 'gift': return `наступного ходу ${names[e.to]} має ${e.what === 'draw' ? signed(e.n, NOUNS.card) : signed(e.n, NOUNS[e.what])}`;
    default: return null;
  }
}
/** Disorder that gets a sentence of its own. */
const QUIET: readonly string[] = ['doze', 'back', 'dawn'];
const joined = (then: readonly LogEntry[], names: Names): string => {
  // three halls at once read better in one piece
  const mess = then.filter((e) => e.k === 'mess' && !QUIET.includes(e.by.k));
  const same = mess.length === HALLS.length && mess.every((e) => e.k === 'mess' && e.n === (mess[0] as { n: number }).n);
  const out: string[] = []; let told = false;
  for (const e of then) {
    if (e.k === 'mess' && QUIET.includes(e.by.k)) continue;
    if (e.k === 'mess' && same) { if (!told) out.push(`${signed(e.n, NOUNS.mess)} у кожному залі`); told = true; continue; }
    const c = change(e, names); if (c) out.push(c);
  }
  return out.join(', ');
};

/** One step of the playback or of the log in one or more short sentences: «Кабан бешкетує: +1 безлад у Природі.» */
export function stepText(step: Step, names: Names): string {
  const { head: e, then } = step; const me = names[e.seat]; const mate = names[e.seat === 0 ? 1 : 0]; const what = joined(then, names);
  const out: string[] = [];
  switch (e.k) {
    case 'night': out.push(`Ніч ${e.night}: «${NIGHT_UK[e.night].name}».`); break;
    case 'turn': { const g = change({ ...e, k: 'pool', by: { k: 'doze', seat: 0 } } as LogEntry, names); out.push(g ? `Хід: ${me}. Від партнера: ${g}.` : `Хід: ${me}.`); break; }
    case 'late': out.push(UK.toastLate); break;
    case 'dawn': out.push('Світає: +1 безлад у кожному залі.'); break;
    case 'event': out.push(what ? `${EVENT_UK[e.id].name}: ${what}.` : `${EVENT_UK[e.id].name}. ${eventOf(e.id).acts.length === 0 ? EVENT_UK[e.id].say : 'Цього разу обійшлося.'}`); break;
    case 'act': out.push(what ? `${EXHIBIT_UK[e.id].does}: ${what}.` : `${EXHIBIT_UK[e.id].does}. Цього разу обійшлося.`); break;
    case 'walk': out.push(`Мамонт іде ${HALL_UK[e.hall].to}${what ? `: ${what}` : ''}.`); break;
    case 'wake': out.push(`${HALL_UK[e.at].name}: прокидається «${EXHIBIT_UK[e.id].name}».`); break;
    case 'aide': out.push(what ? `${cardName(e.card.c)}: ${what}.` : `${cardName(e.card.c)}: робити нічого.`); break;
    case 'knack': out.push(`${KEEPER_UK[e.who].works}${what ? `: ${what}` : ''}.`); break;
    case 'play': out.push(`${me}: «${cardName(e.card.c)}»${what ? `, ${what}` : ''}.`); break;
    case 'toss': out.push(`${mate} підкидає карту «${cardName(e.card.c)}»${what ? `: ${what}` : ''}.`); break;
    case 'buy': out.push(`${me} бере з комори карту «${cardName(e.card.c)}» за ${plural(e.cost, ['монету', 'монети', 'монет'])}.`); break;
    case 'calm': out.push(e.n < 0 ? `${me} забирає ${plural(-e.n, ['силу', 'сили', 'сил'])}: ${EXHIBIT_UK[e.id].short}.` : `${EXHIBIT_UK[e.id].short}: ${signed(e.n, NOUNS.str)}.`); break;
    case 'end': out.push(`${me} завершує хід.`); break;
    case 'won': out.push('Усі експонати за склом. Світає!'); break;
    case 'lost': out.push(`${HALL_UK[e.hall].name}: безладу по вінця. Ніч програно.`); break;
    default: { const c = change(e, names); if (c) out.push(`${cap(c)}.`); }
  }
  for (const x of then) {
    if (x.k === 'back') { const t = then.find((y) => y.k === 'mess' && y.by.k === 'back'); out.push(`${EXHIBIT_UK[x.id].short} за склом!${t && t.k === 'mess' ? ` ${signed(t.n, NOUNS.mess)} ${HALL_UK[t.hall].at}.` : ''}`); }
    if (x.k === 'doze') out.push(`${names[x.who]} куняє: +1 безлад у кожному залі.`);
    if (x.k === 'knack' && x.who !== 'hnat') out.push(`Хист: ${KEEPER_UK[x.who].works}.`);
  }
  return out.join(' ');
}

/** «Купити за 4 монети». */
export function buyText(cost: number): string { return fmt(UK.btnBuy, { n: plural(cost, ['монету', 'монети', 'монет']) }); }
/** What a card or a toss would do, for the hint line while it is chosen and not yet played: «+3 сили», «−2 безлади у Побуті. Самовар за
 *  склом!» Empty when nobody can know (it only draws). `preview` = `previewIntent(...)`. */
export function previewText(preview: Preview, names: Names): string {
  const text = joined(preview.entries.slice(1), names);
  const draws = preview.draws > 0 ? signed(preview.draws, NOUNS.card) : '';
  const all = [text, draws].filter(Boolean).join(', ');
  return all === '' ? '' : `${cap(all)}.`;
}

// ---------- what now (docs/PLAN.md 3.3): one sentence for the hint line, always true, never empty ----------

/** The hint line of the phone that looks at `v`. `guide` = `guideFor(v)`, null when it is not this phone's turn. `point`: night 1,
 *  the guide names one place (ai/guide.ts `points`). */
export function hintText(v: GameView, guide: Guide | null, point: boolean, names: Names): string {
  if (!guide || v.turn !== v.you) return fmt(!rulesOf(v.setup.night, v.setup.level).toss || v.players[v.you].hand.length === 0 ? UK.now.theirs : v.tossed ? UK.now.tossed : UK.now.toss, { name: names[v.turn] });
  const now = UK.now; const str = plural(v.pool.str, NOUNS.str); const coins = plural(v.pool.coins, NOUNS.coin);
  switch (guide.k) {
    case 'plain': return now.plain;
    case 'choice': return point && guide.hall ? fmt(now.choiceAt, { card: cardName(guide.card.c), hall: `«${HALL_UK[guide.hall].name}»` }) : fmt(now.choice, { card: cardName(guide.card.c) });
    case 'calm': { const e = guide.at === 'roam' ? v.roam : v.halls[guide.at].awake; return fmt(!point ? now.calm : guide.done ? now.calmDone : now.calmAt, { str, who: EXHIBIT_UK[e!.id].short }); }
    case 'buy': return fmt(point ? now.buyAt : now.buy, { coins, card: `«${cardName(v.store.open[guide.slot]!.c)}»` });
    case 'end': return v.pool.coins < 1 ? now.end : v.store.open.some((c) => c && costNow(v, c.c) <= v.pool.coins) ? now.endSkip : now.endSave;
  }
}
/** «Згорить 1 монета» / «Згорять 3 сили»: the verb follows the number. */
export function burnText(n: number, what: 'str' | 'coin'): string {
  const form = plural(n, ['one', 'few', 'many'], false); const verb = form === 'few' ? 'Згорять' : 'Згорить';
  return `${verb} ${plural(n, NOUNS[what])}${what === 'coin' ? ', а в коморі є що купити' : ''}.`;
}
/** The next danger phase for a hall: «Наступного ходу: +1..3 безлади». */
export function forecastText(f: Forecast, hall: Hall): string {
  const { min, max } = f.halls[hall];
  if (max <= 0) return 'Наступного ходу тут спокійно.';
  return min === max ? `Наступного ходу тут додасться ${plural(max, NOUNS.mess)}.` : `Наступного ходу тут може додатися до ${max} безладу.`;
}
/** What the partner's cards promise for a next turn: «+2 сили, +1 монета». Empty when nothing. */
export function giftText(g: { coin: number; str: number; draw: number }): string {
  return [g.str ? signed(g.str, NOUNS.str) : '', g.coin ? signed(g.coin, NOUNS.coin) : '', g.draw ? signed(g.draw, NOUNS.card) : ''].filter(Boolean).join(', ');
}
/** The idea of a night, with the limit of the level put in. */
export function ideaText(night: NightNo, limit: number): string { return fmt(NIGHT_UK[night].idea.p, { limit }); }
/** The glossary of a night: only words it knows. */
export function wordsOf(night: NightNo, limit: number): { w: string; p: string }[] { return UK.words.filter((x) => x.from <= night).map((x) => ({ w: x.w, p: fmt(x.p, { limit }) })); }

// ---------- the result ----------

/** One friendly nickname per player: what they did more of than the partner, by share. */
export function resultTitle(r: NightResult, seat: Seat): string {
  const a = r.stats[seat]; const b = r.stats[seat === 0 ? 1 : 0];
  const keys: (keyof SeatStats)[] = ['back', 'tidied', 'tossed', 'bought', 'dozed'];
  let best: keyof typeof UK.titles = 'calm'; let most = 0.05;
  for (const k of keys) { const lead = a[k] + b[k] === 0 ? 0 : (a[k] - b[k]) / (a[k] + b[k]); if (lead > most) { most = lead; best = k; } }
  return UK.titles[best];
}
export function resultStats(r: NightResult): string { return fmt(UK.resultStats, { turns: plural(r.turns, NOUNS.turn), minutes: plural(r.minutes, NOUNS.minute) }); }

/** The clock of the night: ten minutes a turn from 23:00, so that it gets light at 06:00 (RULES.dawn). */
export function clockText(turnNo: number): string {
  const min = (23 * 60 + 10 * Math.max(0, turnNo - 1)) % (24 * 60);
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}
/** What a view needs to say in the table's top line. */
export function limitOf(v: Pick<GameView, 'setup'>): number { return rulesOf(v.setup.night, v.setup.level).limit; }
export type { Card };

// ---------- the hub banner (server/lanInfo.ts) ----------
export const BANNER_TITLE = 'РУКАМИ НЕ ЧІПАТИ';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
];
export const BANNER_CODE = 'Код домашньої зміни: {code}';
export const BANNER_RESTORED = 'Відновлено збережені зміни: {codes}';
export const BANNER_CAMPAIGN = 'Кампанія: виграно ночей {n} із 6.';
