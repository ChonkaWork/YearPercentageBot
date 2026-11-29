// Every UI string of the game (final copy). The case texts are NOT here: they live in case.json and reach a phone only through its view.
// `{name}`-style placeholders are filled by `fmt`.

export const UK = {
  // ---- app, title ----
  appTitle: 'Опівнічний гарбуз',
  appSubtitle: 'Детективна ніч на двох',
  titleTagline: 'Гоґвортс. Ніч проти Гелловіну. Із замкненої теплиці зник гарбуз вагою двісті чотирнадцять кілограмів.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Староста',
  btnCreate: 'Створити гру',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися до справи',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  noOpenRooms: 'Поки що жодної. Створи гру, і напарник побачить її тут.',
  btnSolo: 'Один пристрій (перевірка)',
  howItWorks: 'Двоє гравців, два телефони, одна справа. Кожен бачить лише свою половину, тож говоріть уголос. Близько пів години.',
  spoilerNote: 'Справа одна, тож удруге розгадка вже не буде таємницею.',

  // ---- connection ----
  connecting: 'Шукаємо замок…',
  reconnecting: 'Зв\'язок зник. Повертаємось…',
  offline: 'Немає зв\'язку з ноутбуком. Перевір Wi-Fi і чи запущено гру на ноутбуці.',
  partnerAway: '{name} зник зі зв\'язку. Чекаємо…',
  partnerBack: '{name} знову тут.',
  btnLeave: 'Вийти з гри',
  leaveConfirm: 'Вийти? Справа збережеться, і до неї можна повернутися з цим самим кодом.',
  btnYes: 'Так',
  btnNo: 'Ні',
  btnBack: 'Назад',
  btnClose: 'Закрити',

  // ---- lobby / briefing ----
  lobbyTitle: 'Двоє старост',
  lobbyCode: 'Код гри: {code}',
  lobbyWaiting: 'Чекаємо на напарника. Хай відкриє цю саму адресу й натисне на гру у списку.',
  seatYou: 'ти',
  seatEmpty: 'вільне місце',
  roleYours: 'Твоя роль',
  rolePartner: 'Роль напарника',
  btnSwap: 'Помінятися ролями',
  swapHint: 'Ролі різні, але однаково важливі. Помінятися можна, доки не почали.',
  btnReady: 'До справи!',
  btnNotReady: 'Ще хвилинку',
  readyYou: 'Ти вже напоготові. Чекаємо на напарника.',
  readyPartner: '{name} вже напоготові.',
  briefTitle: 'Справа',
  briefRules: 'Як грати',
  rules: [
    'Торкнися місця чи запису, щоб його відкрити. Кожна дія забирає чверть години свічки.',
    'Ти бачиш тільки своє. Прочитане переказуй уголос: напарникові це потрібно.',
    'Нові місця й записи з\'являються і від твоїх знахідок, і від знахідок напарника.',
    'Важливе прикріплюй до спільного записника: його бачите ви обоє.',
    'Застрягли? Є підказки, але вони коштують балів.',
    'Коли знатимете відповідь, натисніть «Ми готові відповідати». Назад дороги не буде.',
  ],

  // ---- game: header ----
  clockNow: 'Зараз {clock}',
  clockLeft: 'До світанку {h} год {m} хв',
  clockLeftMin: 'До світанку {m} хв',
  clockDawn: 'Світає. Кожна дія тепер коштує балів',
  candleAria: 'Свічка: лишилося {left} з {budget}',
  tabInvestigate: 'Слідство',
  tabNotebook: 'Записник',
  tabFinal: 'Фінал',
  tabScout: 'Місця',
  tabScribe: 'Записи',
  progressMine: 'Ти: {n} з {total}',
  progressPartner: '{role}: {n} з {total}',

  // ---- game: nodes ----
  sectionAvailable: 'Можна оглянути',
  sectionOpened: 'Уже оглянуто',
  badgeNew: 'нове',
  costLine: '{min} хв',
  costFree: 'без втрати часу',
  btnOpenScout: 'Оглянути · {min} хв',
  btnOpenScribe: 'Прочитати · {min} хв',
  btnTry: 'Перевірити · {min} хв',
  lockTried: 'Уже перевірено:',
  lockWrongTitle: 'Не те',
  lockWrongCost: 'Мінус {min} хв.',
  lockAskPartner: 'Не знаєш? Спитай напарника: відповідь є в його половині.',
  codeAria: 'Цифра {n}',
  btnErase: 'Стерти',
  toastUnlockedByPartner: 'Напарник щось знайшов, і в тебе з\'явилося нове: «{title}»',
  toastUnlockedBySelf: 'З\'явилося нове: «{title}»',
  toastPartnerGotNew: 'Твоя знахідка відкрила щось напарникові. Розкажи про неї!',
  emptyAvailable: 'Тут поки все оглянуто. Розпитай напарника: нове з\'являється і від його знахідок.',
  btnPin: 'До записника',
  btnUnpin: 'Прибрати із записника',
  pinnedNote: 'У записнику',
  readAloud: 'Перекажи це напарникові вголос.',

  // ---- notebook ----
  notebookTitle: 'Спільний записник',
  notebookSub: 'Його бачите ви обоє.',
  suspectsTitle: 'Кого перевіряємо',
  markNone: 'невідомо',
  markSuspect: 'підозра',
  markClear: 'поза підозрою',
  markAria: 'Позначка для {name}: {mark}. Торкнися, щоб змінити',
  pinsTitle: 'Прикріплені факти',
  pinsEmpty: 'Поки порожньо. Відкрий картку й натисни «До записника».',
  pinFromScout: 'Слідопит',
  pinFromScribe: 'Книжник',
  hintsTitle: 'Підказки',
  btnHint: 'Підказка · мінус {cost} балів',
  hintConfirm: 'Узяти підказку? Вона з\'явиться в обох і коштуватиме {cost} балів.',
  hintNone: 'Підказки скінчилися. Далі тільки власна голова.',
  hintLevel1: 'Куди дивитися',
  hintLevel2: 'Як думати',
  hintLevel3: 'Наступний крок',
  toastHint: 'Нова підказка в записнику',

  // ---- to the final ----
  finalTeaser: 'Коли будете готові, вас спитають: хто, коли, як, звідки і навіщо.',
  btnFinalVote: 'Ми готові відповідати',
  btnFinalUnvote: 'Ні, ще пошукаємо',
  finalVoteYou: 'Ти вже за фінал. Чекаємо, що скаже напарник.',
  finalVotePartner: '{name} пропонує переходити до відповідей.',
  finalVoteWarn: 'Після цього шукати вже не можна. Оглянуті картки й записник залишаться.',

  // ---- final ----
  finalTitle: 'Час відповідати',
  finalSub: 'Відповіді спільні: що обере один, те побачить і другий. Домовтеся вголос.',
  questionOf: 'Запитання {n} з {total}',
  btnLock: 'Підтверджую',
  btnUnlock: 'Зажди, передумали',
  lockNeedAll: 'Спершу дайте відповідь на всі запитання.',
  lockYou: 'Твоє підтвердження є. Чекаємо на напарника.',
  lockPartner: '{name} підтверджує. Твоє слово.',
  lockReset: 'Відповідь змінилася, підтвердження скинуто.',
  btnMyCards: 'Мої картки',

  // ---- epilogue ----
  resultTitle: 'Справу закрито',
  scoreLine: '{score} зі 100',
  starsAria: 'Зірок: {n} з 3',
  minutesLine: 'Ви впоралися за {min} хв.',
  answersTitle: 'Ваші відповіді',
  answerYours: 'Ви сказали:',
  answerRight: 'Насправді:',
  answerOk: 'Влучно',
  answerMiss: 'Мимо',
  pointsLine: '+{n}',
  bonusDawn: 'Встигли до світанку',
  penaltyHints: 'Підказки',
  penaltyOvertime: 'Шукали після світанку',
  missedTitle: 'Чого ви не побачили',
  missedNone: 'Ви оглянули все до останньої павутинки.',
  btnAgain: 'Зіграти ще раз (ролі поміняються)',
  againYou: 'Ти за ще одну гру. Чекаємо на напарника.',
  againPartner: '{name} хоче зіграти ще раз.',
  btnToTitle: 'На головну',

  // ---- solo / debug ----
  soloBanner: 'Один пристрій: ти граєш за обох.',
  soloSwitch: 'Зараз: {role}. Перемкнути',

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
    not_yours: 'Це не твоя половина справи.',
    not_available: 'Сюди ще немає дороги.',
    already_open: 'Це вже оглянуто.',
    need_value: 'Спершу обери відповідь.',
    bad_value: 'Такої відповіді тут немає.',
    already_tried: 'Це ви вже перевіряли.',
    not_open: 'Спершу відкрий цю картку.',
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

// The hub banner (server/lanInfo.ts)
export const BANNER_TITLE = 'ОПІВНІЧНИЙ ГАРБУЗ';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
