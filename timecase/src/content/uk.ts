// Every UI string of the game (final copy). The case texts are NOT here: they live in case.json and reach a phone only through its view.
// `{name}`-style placeholders are filled by `fmt`. The player is addressed as «ти» with no gendered forms; the two sides are «Ніч» and «Архів».

export const UK = {
  // ---- app, title ----
  appTitle: 'Тринадцятий удар',
  appSubtitle: 'Детектив крізь час на двох',
  titleTagline: 'Одне з вас у ночі 1936 року, друге в музеї 2026-го. Між вами дев\'яносто років і один годинник.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Гість',
  btnCreate: 'Створити гру',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися до справи',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  noOpenRooms: 'Поки що жодної. Створи гру, і напарник побачить її тут.',
  btnSolo: 'Один пристрій (перевірка)',
  howItWorks: 'Двоє гравців, два телефони, одна справа. Кожен бачить лише свій час, тож говоріть уголос. Близько пів години.',
  spoilerNote: 'Справа одна: вдруге розгадка вже не буде таємницею.',

  // ---- connection ----
  connecting: 'Заводимо годинник…',
  reconnecting: 'Зв\'язок зник. Повертаємось…',
  offline: 'Немає зв\'язку з ноутбуком. Перевір Wi-Fi і чи запущено гру на ноутбуці.',
  partnerAway: '{name} поза зв\'язком. Чекаємо…',
  partnerBack: '{name} знову тут.',
  btnLeave: 'Вийти з гри',
  leaveConfirm: 'Вийти? Справа збережеться, і до неї можна повернутися з цим самим кодом.',
  btnYes: 'Так',
  btnNo: 'Ні',
  btnBack: 'Назад',
  btnClose: 'Закрити',

  // ---- lobby / briefing ----
  lobbyTitle: 'Двоє в різних часах',
  lobbyCode: 'Код гри: {code}',
  lobbyWaiting: 'Чекаємо на напарника. Хай відкриє цю саму адресу й натисне на гру у списку.',
  seatYou: 'ти',
  seatEmpty: 'вільне місце',
  briefTitle: 'Справа',
  sideYours: 'Твій час',
  sidePartner: 'Час напарника',
  sideLine: '{side} · {tagline}',
  btnSwap: 'Помінятися часами',
  swapHint: 'Ніч більше робить руками, Архів більше читає. Помінятися можна, доки не почали.',
  howToTitle: 'Як грати',
  howTo: [
    'Кожен бачить лише свій час. Усе, що знайдеш, переказуй уголос.',
    'Документи відкриваються на весь екран. Розсувай двома пальцями: найважливіше буває написано найдрібніше.',
    'Годинник можна крутити, наближати й торкатися його частин. Він у вас один на двох, тільки з різницею в дев\'яносто років.',
    'Що Ніч зробить із годинником, те Архів побачить у себе.',
    'Якщо застрягли, беріть підказку в записнику. Вона коштує балів, але не гри.',
    'Наприкінці ви разом відповідаєте на п\'ять запитань.',
  ],
  btnReady: 'До справи!',
  btnNotReady: 'Ще хвилинку',
  readyYou: 'Ти вже напоготові. Чекаємо на напарника.',
  readyPartner: '{name} вже напоготові.',

  // ---- game: header and tabs ----
  headerMine: 'Ти: {n} з {total}',
  headerPartner: '{side}: {n} з {total}',
  tabScene: 'Місце',
  tabClock: 'Годинник',
  tabPapers: 'Папери',
  tabNotebook: 'Записник',
  headerHint: 'Підказка',

  // ---- first task: the hands (before sync) ----
  syncTitle: 'Спершу перевірте зв\'язок',
  syncPast: 'Нехай голос із годинника назве будь-яку годину. Відкрий «Годинник», торкнися циферблата й переведи стрілки на неї.',
  syncPresent: 'Назви вголос будь-яку годину, наприклад «за чверть третя». Потім відкрий «Годинник» і дивися на стрілки.',
  syncDone: 'Зв\'язок є. Час слухається.',

  // ---- scene ----
  sceneHint: 'Торкайся того, що хочеш оглянути.',
  spotListTitle: 'Що тут є',
  spotNew: 'нове',
  spotEmpty: 'Тут поки нічого нового.',
  spotLockedCabinet: 'Шафка отрут замкнена. Ключика при ній немає.',
  spotLockedLab: 'Лабораторія чекає на зразок. Поки що віддати нічого.',
  btnLook: 'Оглянути',
  btnRead: 'Розгорнути',
  btnReread: 'Переглянути ще раз',

  // ---- cards ----
  cardTell: 'Перекажи це напарникові вголос.',
  btnPin: 'До записника',
  btnUnpin: 'Прибрати із записника',
  pinnedMark: 'у записнику',

  // ---- document viewer ----
  docHint: 'Розсунь двома пальцями, щоб наблизити. Двічі торкнись, щоб наблизити швидко.',
  docZoomIn: 'Ближче',
  docZoomOut: 'Далі',
  docReset: 'Увесь аркуш',
  docChanged: 'змінилося',
  docAria: 'Документ: {title}',

  // ---- clock ----
  clockHint: 'Крути одним пальцем, наближай двома, торкайся частин.',
  clockTime: 'Стрілки: {time}',
  btnViewReset: 'Спереду',
  btnViewBack: 'Ззаду',
  btnFlip: 'Перехилити',
  btnUnflip: 'Поставити рівно',
  clockLoading: 'Розглядаємо годинник…',
  clockFlatNote: 'Простий вигляд: цей телефон не показує об\'ємний годинник.',
  flatFront: 'Спереду',
  flatBack: 'Ззаду',
  flatUnder: 'Спід',
  partDial: 'Циферблат',
  partRosettes: 'Розети',
  partRosette: 'Розета {n}',
  partDrawer: 'Шухляда',
  partBackdoor: 'Задні дверцята',
  partBflap: 'Накривка під маятником',
  partLetter: 'Лист',
  partUnder: 'Спід',
  handsTitle: 'Перевести стрілки',
  handsHour: 'Година',
  handsMinute: 'Хвилини',
  btnHandsSet: 'Поставити',
  handsStuck: 'Стрілки приржавіли. У твоєму часі їх не зрушити.',
  handsSame: 'Стрілки вже стоять саме так.',
  rosettePressed: 'Натиснуто: {n} з 4',
  rosetteWrong: 'Усередині щось глухо впало на місце. Не той порядок: починай спочатку.',
  rosetteCost: 'Хибна спроба: мінус {n} бал.',
  wrongFree: 'Більше балів за хибні спроби не знімають.',
  drawerLocked: 'Тут гладке дерево. Жодної шпарини.',
  drawerOpened: 'Клацнуло. Із цоколя виїхала шухляда.',
  drawerEmpty: 'У шухляді порожньо.',
  drawerHolds: 'У шухляді лежить: {item}.',
  drawerKey: 'У шухляді лежить ключик із биркою.',
  btnDrawerOpen: 'Висунути шухляду',
  btnDrawerClose: 'Засунути шухляду',
  bClick: 'За маятником щось клацнуло.',
  backLockedPast: 'Замкнено.',

  // ---- tray and stash (past) ----
  trayTitle: 'Пляшечки на таці',
  btnStash: 'Сховати в шухляду годинника',
  btnUnstash: 'Забрати з шухляди',
  stashNeedDrawer: 'Сховати нема куди.',
  stashOne: 'У шухляду влазить лише одна пляшечка. Та, що там лежить, повернеться на тацю.',
  stashedMark: 'у шухляді годинника',
  stashDone: '{item}: тепер у шухляді годинника.',
  unstashDone: '{item}: знову на таці.',

  // ---- laboratory (present) ----
  labTitle: 'Лабораторія',
  labIntro: 'Лабораторія візьме те, що лежить у шухляді годинника. Перший аналіз безплатний.',
  labNothing: 'У шухляді порожньо. Віддавати нічого.',
  labNeedDrawer: 'Спершу треба дістатися до шухляди годинника.',
  btnLab: 'Віддати в лабораторію',
  btnLabCost: 'Віддати в лабораторію · мінус {n} бали',
  labCostNote: 'Кожен наступний аналіз коштує {n} бали.',
  labAlready: 'Цю пляшечку лабораторія вже бачила.',
  labDone: 'Лабораторія відповіла.',
  labReports: 'Висновки',

  // ---- card index (present) ----
  indexTitle: 'Картотека музею',
  indexAsk: 'Номер рецепта',
  btnIndexFind: 'Шукати',
  indexWrongCost: 'Мінус {n} бал.',
  indexTried: 'Уже шукали: {list}',
  indexFound: 'Знайдено',
  indexAskPartner: 'Номера не знаєш? Можливо, його знає той, хто в іншому часі.',
  keypadErase: 'Стерти',

  // ---- papers tab ----
  papersTitle: 'Оглянуте',
  papersSub: 'Усе, що вже було в тебе перед очима. Можна переглянути ще раз.',
  papersEmpty: 'Поки що нічого.',
  papersClock: 'Годинник',
  papersIntro: 'Початок',

  // ---- notebook ----
  notebookTitle: 'Спільний записник',
  notebookSub: 'Його бачите ви обоє.',
  suspectsTitle: 'Кого перевіряємо',
  markNone: 'невідомо',
  markSuspect: 'підозра',
  markCleared: 'поза підозрою',
  pinsTitle: 'Записане',
  pinsEmpty: 'Порожньо. Важливе з картки чи документа можна записати сюди кнопкою «До записника».',
  hintsTitle: 'Підказки',
  hintsEmpty: 'Підказок ви ще не брали.',
  hintLevel: ['Куди дивитися', 'Що з чим пов\'язати', 'Що зробити'],
  btnHint: 'Підказка · мінус {n} балів',
  hintConfirm: 'Взяти підказку? Вона коштує {n} балів і з\'явиться в обох.',
  hintNone: 'Підказки скінчилися. Далі тільки ви самі.',
  penaltiesLine: 'Втрачено балів: підказки {hints}, хибні спроби {wrong}, зайві аналізи {lab}.',
  finalTitle: 'Розв\'язка',
  finalTeaser: 'Коли будете готові, ви разом відповісте на п\'ять запитань: хто, коли, як, звідки й навіщо.',
  finalVoteWarn: 'Після цього шукати далі не можна. Оглянуте лишиться перед очима.',
  btnFinalVote: 'Ми готові відповідати',
  btnFinalUnvote: 'Ні, ще пошукаємо',
  finalVoteYou: 'Ти за розв\'язку. Чекаємо на напарника.',
  finalVotePartner: '{name} вже хоче відповідати.',

  // ---- final ----
  finalHeader: 'Час відповідати',
  finalIntro: 'Відповіді спільні: що обере одне, те бачить і друге. Домовляйтеся вголос.',
  questionOf: '{n} з {total}',
  btnLock: 'Підтверджую',
  btnUnlock: 'Зачекай, передумали',
  lockNeedAll: 'Спершу дайте відповідь на всі запитання.',
  lockYou: 'Ти підтверджуєш. Чекаємо на напарника.',
  lockPartner: '{name} підтверджує. Слово за тобою.',
  finalPaneAnswers: 'Відповіді',
  finalPanePapers: 'Оглянуте',
  finalPaneNotebook: 'Записник',

  // ---- result ----
  resultHeader: 'Справу закрито',
  scoreLine: '{score} зі 100',
  minutesLine: 'Ви впоралися за {n} хв.',
  answersTitle: 'Ваші відповіді',
  answerYours: 'Ви сказали: {text}',
  answerRight: 'Насправді: {text}',
  answerOk: 'Влучили',
  answerMiss: 'Мимо',
  pointsLine: '+{n}',
  penaltyHints: 'Підказки',
  penaltyWrong: 'Хибні спроби',
  penaltyLab: 'Зайві аналізи',
  missedTitle: 'Чого ви не побачили',
  missedNone: 'Ви оглянули все, що вціліло за дев\'яносто років.',
  btnAgain: 'Зіграти ще раз (часи поміняються)',
  againYou: 'Ти за ще одну гру. Чекаємо на напарника.',
  againPartner: '{name} хоче зіграти ще раз.',
  btnToTitle: 'На головну',

  // ---- toasts ----
  toastHandsMoved: 'Стрілки зрушили самі. Тепер на них {time}.',
  toastHandsSet: 'Стрілки стоять на {time}.',
  toastItemAppeared: 'У шухляді годинника щось з\'явилося.',
  toastItemGone: 'Шухляда годинника знову порожня.',
  toastBOpen: 'У годиннику клацнуло. Накривка під маятником відскочила.',
  toastDocChanged: 'Папір змінився: {title}.',
  toastNewNode: 'Є що оглянути: {title}.',
  toastPartnerPinned: '{name} дописує в записник.',
  toastHint: 'У записнику нова підказка.',
  toastPartnerFinal: '{name} вже хоче відповідати.',

  // ---- solo / debug ----
  soloBanner: 'Один пристрій: ти граєш за обох.',
  soloSwitch: 'Зараз: {side}. Перемкнути',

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
    not_yours: 'У твоєму часі це неможливо.',
    not_available: 'Сюди ще немає дороги.',
    already_open: 'Це вже оглянуто.',
    bad_value: 'Так не вийде.',
    same: 'Нічого не змінилося.',
    already_tried: 'Це ви вже перевіряли.',
    locked: 'Замкнено.',
    empty: 'Тут порожньо.',
    already_done: 'Це вже зроблено.',
    not_open: 'Спершу оглянь це.',
    no_hints: 'Підказки скінчилися.',
    incomplete: 'Спершу дайте відповідь на всі запитання.',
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

/** Hands as text for toasts and the clock chip: { h: 4, m: 10 } -> '4:10'. */
export function timeText(h: number, m: number): string {
  return `${h}:${String(m).padStart(2, '0')}`;
}

// The hub banner (server/lanInfo.ts)
export const BANNER_TITLE = 'ТРИНАДЦЯТИЙ УДАР';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
