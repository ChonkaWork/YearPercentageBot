// Every UI string of «Відьмині мочарі» (final copy). Builders do not reword it; if something reads wrong, report it.
// `{name}`-style placeholders are filled by `fmt`. Numbers that depend on the rules come in through placeholders.
import type { BonusId, BotKind, Terrain } from '../shared/types';

export const UK = {
  // ---- app, title ----
  appTitle: 'Відьмині мочарі',
  appSubtitle: 'Дві хатки на одному болоті',
  titleTagline: 'Болото велике, а доброї трясовини на всіх не стане. Збирай довкола хатки ліс, озера й цвинтарі та приманюй блудні вогники.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Відьма',
  modeLan: 'Удвох, кожен зі свого телефона',
  btnCreate: 'Створити гру',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися на болото',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  noOpenRooms: 'Поки що жодної. Створи гру, і сусід побачить її тут.',
  modeBot: 'Проти сусідки з болота',
  btnBotToad: 'Кума Жаба (легко)',
  btnBotCrone: 'Стара Мокрина (складно)',
  botToadBlurb: 'Хапає те, що блищить просто зараз.',
  botCroneBlurb: 'Рахує наперед і забирає з-під носа.',
  btnHotseat: 'Удвох на одному телефоні',
  hotseatBlurb: 'Передавайте телефон одне одному. Згодиться й для того, щоб спробувати гру.',
  btnHowTo: 'Як грати',
  howItWorks: 'Гра на двох, близько двадцяти хвилин.',

  // ---- connection ----
  connecting: 'Шукаємо стежку через болото…',
  reconnecting: 'Зв\'язок зник. Повертаємось…',
  offline: 'Немає зв\'язку з ноутбуком. Перевір Wi-Fi і чи запущено гру на ноутбуці.',
  partnerAway: '{name} зник зі зв\'язку. Чекаємо…',
  partnerBack: '{name} знову тут.',
  btnLeave: 'Вийти з гри',
  leaveConfirm: 'Вийти? Гра збережеться, і до неї можна повернутися з цим самим кодом.',
  leaveConfirmLocal: 'Вийти? Цю партію буде втрачено.',
  btnYes: 'Так',
  btnNo: 'Ні',
  btnBack: 'Назад',
  btnClose: 'Закрити',

  // ---- lobby / setup ----
  lobbyTitle: 'Дві хатки',
  lobbyCode: 'Код гри: {code}',
  lobbyWaiting: 'Чекаємо на сусіда. Хай відкриє цю саму адресу й натисне на гру у списку.',
  seatYou: 'ти',
  seatEmpty: 'вільна хатка',
  setupTitle: 'Перед грою',
  setupFirst: 'Першим обирає: {name}',
  setupFirstYou: 'Першим обираєш ти',
  setupFirstNote: 'У першому колі черга така: перший, другий, другий, перший. Першому дістається плитка, що лишилася, тож він має світлячка: +{n} очко. Далі чергу визначають самі плитки.',
  optBonuses: 'Бонуси наприкінці',
  optBonusesOn: 'увімкнено',
  optBonusesOff: 'вимкнено',
  optBonusesNote: '«Затишна хатка» і «Ощадна господиня», по {n} очок кожен.',
  btnReady: 'На болото!',
  btnNotReady: 'Ще хвилинку',
  readyYou: 'Ти вже напоготові. Чекаємо на сусіда.',
  readyPartner: '{name} вже напоготові.',

  // ---- game: header ----
  roundLine: 'Коло {n} з {total}',
  lastRound: 'Останнє коло',
  scoreAria: 'Рахунок: {a} і {b}',
  turnYou: 'Твій хід: обери плитку',
  turnYouSecond: 'І ще раз твій хід',
  turnPartner: 'Обирає {name}',
  turnBot: '{name} думає…',
  tabMine: 'Мої мочарі',
  tabTheirs: 'Мочарі: {name}',
  viewingTheirs: 'Ти дивишся на чужі мочарі',

  // ---- game: rows ----
  rowNow: 'Зараз на вибір',
  rowNext: 'Наступне коло',
  rowNextNone: 'Далі плиток немає: це останнє коло.',
  rowHint: 'Що лівіша плитка, то раніше обиратимеш у наступному колі.',
  slotOrder: '{n}-й у черзі',
  takenByYou: 'твоя',
  takenBy: '{name}',
  orderTitle: 'Черга цього кола',
  orderNextTitle: 'Черга наступного кола',
  tileAria: 'Плитка {value}: {a} і {b}',
  cellAria: '{terrain}',
  cellAriaWisps: '{terrain}, вогників: {n}',
  deckLeft: 'У торбі ще {n}',

  // ---- game: placing ----
  placePickSpot: 'Торкнися підсвіченої клітинки, щоб покласти плитку.',
  placeAdjust: 'Крути, пересувай. Коли все гаразд, підтверджуй.',
  btnRotate: 'Повернути',
  btnConfirm: 'Покласти',
  btnUndo: 'Скасувати',
  btnOtherTile: 'Інша плитка',
  previewGain: 'Зараз: +{n}',
  previewGainZero: 'Зараз очок не додасть',
  tryOn: 'Примірка: хід ще не твій',
  noSpotTitle: 'Цій плитці немає місця',
  noSpotText: 'Її можна взяти, але доведеться втопити в трясовині: очок не дасть, зате черга в наступному колі буде твоя.',
  btnDrown: 'Взяти і втопити',
  drownConfirm: 'Втопити цю плитку? Вона зникне назавжди.',
  mustPlace: 'Цю плитку є куди покласти, тож топити не можна.',
  spotProblems: {
    occupied: 'Тут уже зайнято.',
    too_wide: 'Мочарі не можуть бути ширші чи довші за {n} клітинок.',
    no_match: 'Плитка має торкатися хатки або такої самої місцини хоча б однією половинкою.',
    off_board: 'Сюди вже не дотягнутися.',
  },

  // ---- game: toasts and log ----
  toastPartnerPlaced: '{name}: {a} і {b}',
  toastPartnerDrowned: '{name} топить плитку. Бульк.',
  toastYouDrowned: 'Бульк. Плитки більше немає.',
  toastNewRound: 'Коло {n}. Першим обирає {name}.',
  toastNewRoundYou: 'Коло {n}. Першим обираєш ти.',
  toastLastRound: 'Останнє коло. Черга вже нічого не важить, бери найкраще.',
  toastCosy: 'Хатку обступили з усіх боків. Затишно!',
  drownedCount: 'Втоплено: {n}',

  // ---- terrains ----
  terrains: {
    bog: 'Трясовина',
    wood: 'Грибний ліс',
    moor: 'Вересовище',
    lake: 'Туманне озеро',
    grave: 'Цвинтар',
    garden: 'Відьмин город',
  } satisfies Record<Terrain, string>,
  terrainNotes: {
    bog: 'Її найбільше, а вогників обмаль.',
    wood: 'Гриби тут світяться самі, без жодних чарів.',
    moor: 'Верес, вітер і чиєсь зітхання.',
    lake: 'Води не видно, зате добре чути.',
    grave: 'Тихі сусіди. Вогників багато.',
    garden: 'Блекота, беладона й кріп. Найрідкісніша місцина і найщедріша на вогники.',
  } satisfies Record<Terrain, string>,
  hut: 'Хатка',
  wisp: 'Блудний вогник',
  wispsMany: 'вогники',

  // ---- bots ----
  bots: {
    toad: 'Кума Жаба',
    crone: 'Стара Мокрина',
  } satisfies Record<BotKind, string>,

  // ---- final reveal and result ----
  revealTitle: 'Рахуємо вогники',
  revealRegion: '{terrain}: {size} × {wisps} = {points}',
  revealRegionAria: '{name}, {terrain}: клітинок {size}, вогників {wisps}, очок {points}',
  revealNoWisps: 'Без вогників: 0',
  revealBonus: '{bonus}: +{points}',
  revealHead: 'Світлячок за перший вибір: +{points}',
  headStart: 'Світлячок',
  headStartNote: 'за перший вибір на початку гри',
  btnSkip: 'Одразу до підсумку',
  btnReplayReveal: 'Показати підрахунок ще раз',
  bonuses: {
    cosy: 'Затишна хатка',
    frugal: 'Ощадна господиня',
  } satisfies Record<BonusId, string>,
  bonusNotes: {
    cosy: 'усі вісім клітинок довкола хатки зайняті',
    frugal: 'жодної втопленої плитки',
  } satisfies Record<BonusId, string>,
  resultWinYou: 'Болото твоє!',
  resultWinPartner: 'Болото дістається гравцеві {name}',
  resultWinHotseat: 'Перемагає {name}',
  resultDraw: 'Нічия. Болото спільне, жаби в захваті.',
  resultScore: '{a} : {b}',
  decidedBy: {
    score: 'За очками.',
    region: 'Очок порівну. Перемагає той, у кого більша найбільша ділянка.',
    wisps: 'Очок порівну, найбільші ділянки однакові. Перемагає той, у кого більше вогників.',
    draw: 'Порівну всього: очок, ділянок і вогників.',
  },
  resultRegions: 'Ділянки',
  resultRegionLine: '{terrain} · {size} × {wisps}',
  resultBonuses: 'Бонуси',
  resultNoBonus: 'немає',
  resultTotal: 'Разом',
  minutesLine: 'Грали {n} хв',
  btnAgain: 'Ще раз (першим обирає інший)',
  againYou: 'Ти за ще одну гру. Чекаємо на сусіда.',
  againPartner: '{name} хоче зіграти ще раз.',
  btnToTitle: 'На головну',

  // ---- how to play ----
  howTitle: 'Як грати',
  how: [
    { h: 'Що робимо', p: 'У кожного своя хатка і свої мочарі довкола неї. За гру ти викладаєш до {tiles} плиток по дві клітинки. Перемагає той, чиї мочарі зберуть більше очок.' },
    { h: 'Хід', p: 'На столі ряд із {row} плиток. У свою чергу бери будь-яку вільну й одразу клади до себе. За коло кожен бере дві плитки. Кіл у грі {rounds}.' },
    { h: 'Куди можна класти', p: 'Плитка має торкатися стороною хатки або такої самої місцини хоча б однією половинкою. Хатка пасує до всього. Мочарі мусять уміститися у квадрат {size} на {size} клітинок, разом із хаткою.' },
    { h: 'Черга', p: 'Плитки в ряду лежать від найскромнішої до найкращої. Хто взяв лівішу, той раніше обиратиме в наступному колі. Наступний ряд видно заздалегідь, тож можна прикинути, чи варто поступитися зараз.' },
    { h: 'Якщо плитці немає місця', p: 'Узяти її все одно можна, але вона потоне в трясовині. Очок не дасть, а місце в черзі лишиться за тобою. Плитку, яку є куди покласти, топити не можна.' },
    { h: 'Очки', p: 'Ділянка: це сусідні клітинки однієї місцини. Вона дає стільки очок, скільки в ній клітинок, помножити на кількість вогників. Ділянка без вогників не дає нічого, хоч яка велика.' },
    { h: 'Бонуси', p: '«Затишна хатка»: усі вісім клітинок довкола хатки зайняті, +{cosy}. «Ощадна господиня»: жодної втопленої плитки, +{frugal}.' },
    { h: 'Світлячок', p: 'Хто обирав найпершим, у першому колі бере ще й останню плитку, ту, що лишилася. За це на його хатці сидить світлячок: +{head} очко.' },
    { h: 'Якщо порівну', p: 'Перемагає той, у кого більша найбільша ділянка. Якщо й тут порівну, то той, у кого більше вогників.' },
  ],
  howTerrains: 'Місцини',
  howTip: 'Порада: велика ділянка без вогника чекає на свій вогник, а вогник без ділянки чекає на клітинки. Зводь їх докупи.',

  // ---- one device / debug ----
  hotseatBanner: 'Один телефон: зараз грає {name}.',
  hotseatNames: ['Перша хатка', 'Друга хатка'],
  debugSwitch: 'Перемкнути місце',

  // ---- errors ----
  errors: {
    bad_version: 'На телефоні стара версія гри. Онови сторінку.',
    bad_frame: 'Щось пішло не так. Онови сторінку.',
    no_room: 'Гри з таким кодом немає.',
    room_full: 'У цій грі вже двоє.',
    bad_token: 'Не вдалося повернутися на своє місце. Приєднайся за кодом.',
    limit_reached: 'Забагато ігор одночасно. Спробуй трохи згодом.',
    rate_limited: 'Не так швидко.',
    not_in_room: 'Ти не в грі.',
    bad_phase: 'Зараз цього зробити не можна.',
    not_your_turn: 'Зараз не твій хід.',
    no_tile: 'Цю плитку вже забрали.',
    illegal_spot: 'Сюди цю плитку покласти не можна.',
    can_place: 'Цю плитку є куди покласти, тож топити не можна.',
    unknown: 'Щось пішло не так.',
  },
} as const;

export type ErrorCode = keyof typeof UK.errors;

/** fmt('Гра {code}', { code: '1111' }) -> 'Гра 1111'. Unknown placeholders stay as they are. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function errorText(code: string): string {
  return (UK.errors as Record<string, string>)[code] ?? UK.errors.unknown;
}

// The hub banner (server/lanInfo.ts)
export const BANNER_TITLE = 'ВІДЬМИНІ МОЧАРІ';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
