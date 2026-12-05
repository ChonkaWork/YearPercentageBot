// Every UI string of «Кубик масла» (final copy). `{name}`-style placeholders are filled by `fmt`.
// Money is always written as a number plus «грн» (the abbreviation does not decline), or a number next to the coin icon.
// Card and upgrade numbers are never typed here: `effectText`, `markText` and the how-to take them from the content.
// Builders do not reword anything here: if a string looks wrong, report it.
import type { CardDef, CardId, Content, Kind, LandmarkId } from '../shared/types.ts';

export const UK = {
  // ---- app, title ----
  appTitle: 'Кубик масла',
  appSubtitle: 'Дві кухні на одній вулиці',
  titleTagline: 'Ви тримаєте заклади через дорогу одне від одного. Кубик вирішує, до кого сьогодні зайдуть гості, а ви вирішуєте, що з цим робити.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Шеф',
  onlineTitle: 'Удвох, кожен зі свого телефона',
  btnCreate: 'Нова гра на двох',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися на кухню',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  noOpenRooms: 'Поки що жодної. Створи гру, і другий гравець побачить її тут.',
  soloTitle: 'Проти бота',
  btnBotGreedy: 'Стажер Стьопа · купує все, що блищить',
  btnBotSmart: 'Шеф Соломія · рахує кожну гривню',
  botNameGreedy: 'Стажер Стьопа',
  botNameSmart: 'Шеф Соломія',
  btnHotseat: 'Удвох на одному телефоні',
  btnHowTo: 'Як грати',
  howItWorks: 'Два телефони в одній Wi-Fi. Партія триває хвилин п\'ятнадцять-двадцять.',

  // ---- connection ----
  connecting: 'Шукаємо ноутбук із грою…',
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
  btnMenu: 'Меню',

  // ---- lobby ----
  lobbyTitle: 'Чекаємо на другого шефа',
  lobbyCode: 'Код гри: {code}',
  lobbyWaiting: 'Хай відкриє цю саму адресу на своєму телефоні й натисне на гру у списку.',
  seatYou: 'ти',
  seatEmpty: 'вільне місце',

  // ---- game: header and turn line ----
  you: 'Ти',
  turnNo: 'Хід {n}',
  turnRoll: 'Твій хід: кидай',
  turnRollExtra: 'Дубль! Ходиш ще раз: кидай',
  turnDecide: 'Залишаєш чи перекидаєш?',
  turnBuy: 'Обери одну покупку',
  turnBuyNothing: 'Ні на що не вистачає',
  turnTheirRoll: '{name} кидає…',
  turnTheirRollExtra: 'Дубль! {name} ходить ще раз',
  turnTheirDecide: '{name} вагається: перекинути?',
  turnTheirBuy: '{name} обирає покупку…',
  lastChanceYou: 'Останній шанс: у суперника вже зірка. Це твій останній хід.',
  lastChanceThem: 'У тебе зірка! {name} має ще один, останній хід.',
  coinsAria: '{name}: {n} грн',
  marksAria: 'Покращення: {n} із {all}',
  unit: 'грн',

  // ---- game: the street (dice and payouts) ----
  btnRoll: 'Кинути кубик',
  btnRollOne: 'Один кубик',
  btnRollTwo: 'Два кубики',
  btnKeep: 'Залишити',
  btnRethrowOne: 'Перекинути одним',
  btnRethrowTwo: 'Перекинути двома',
  btnRethrow: 'Перекинути',
  decideHint: 'Бабусин рецепт: раз на хід можна перекинути.',
  decidePreview: 'Якщо залишити: тобі {me}, суперникові {them}',
  decidePreviewHotseat: 'Якщо залишити: {a} {me}, {b} {them}',
  diceAria: 'Випало {sum}',
  diceSum: 'Випало {sum}',
  diceDouble: 'Дубль!',
  nothingHit: 'На {sum} ні в кого нічого немає',
  chance: 'шанс {p}%',
  chanceOne: 'одним кубиком {p}%',
  chanceTwo: 'двома {p}%',

  // ---- game: tableau ----
  railMine: 'Моя кухня',
  railTheirs: 'Кухня: {name}',
  railAria: 'Картки за числами кубика. Торкнися, щоб роздивитися',
  tableauTitleMine: 'Мої картки',
  tableauTitleTheirs: 'Картки: {name}',
  tableauEmpty: 'Поки нічого.',
  ownedCount: 'у тебе {n}',
  ownedCountTheirs: 'у суперника {n}',
  incomeLine: 'У середньому за коло: {n} грн',

  // ---- game: market ----
  btnMarket: 'На ринок',
  btnMarketLook: 'Ринок',
  btnPass: 'Нічого не купувати',
  btnPassConfirm: 'Точно нічого?',
  marketTitle: 'Ринок',
  marketPurse: 'У тебе {n} грн',
  marketHintBuy: 'Одна покупка за хід: картка або покращення.',
  marketHintLook: 'Зараз не час купувати. Можна роздивитися й прицінитися.',
  marketLeft: 'лишилось {n}',
  marketSoldOut: 'розібрали',
  marketOneOnly: 'уже є',
  marketNeed: 'бракує {n}',
  btnBuy: 'Купити за {cost} грн',
  btnBuild: 'Збудувати за {cost} грн',
  cardOn: 'Число: {nums}',
  marksTitle: 'Покращення закладу',
  markBuilt: 'збудовано',
  markPriceFollow: 'Суперник це вже збудував, тож тобі дешевше: {cost} грн замість {full}.',
  markPriceLater: 'Якщо суперник збудує це раніше за тебе, тобі буде {follow} грн.',
  markStarLocked: 'спершу чотири інші',
  kinds: {
    supplier: { name: 'Постачальники', one: 'Постачальник', rule: 'Платить на будь-чий кидок: і твій, і суперника.' },
    station: { name: 'Цехи', one: 'Цех', rule: 'Платить тільки на твій кидок.' },
    lure: { name: 'Принади', one: 'Принада', rule: 'Працює на кидок суперника: він платить тобі зі свого гаманця.' },
    special: { name: 'Родзинки', one: 'Родзинка', rule: 'Тільки одна така на заклад. Працює на твій кидок.' },
  } satisfies Record<Kind, { name: string; one: string; rule: string }>,

  // ---- game: log and toasts ----
  logTitle: 'Що щойно було',
  logRoll: '{name}: випало {sum}',
  logRollPair: '{name}: випало {a} + {b} = {sum}',
  logRethrow: '{name} перекидає',
  logBank: '{card}: {who} +{n}',
  logBankMany: '{card} ×{count}: {who} +{n}',
  logTake: '{card}: {from} платить {n}',
  logTakeMany: '{card} ×{count}: {from} платить {n}',
  logFine: '{card}: {from} платить штраф {n}',
  logShort: '(мало бути {due}, але гаманець порожній)',
  logTip: 'Чайові: {who} +{n}',
  logTerrace: 'Літня тераса: {who} +{n}',
  logBuy: '{name} купує {acc}',
  logBuild: '{name} будує {acc}',
  logPass: '{name} нічого не купує',
  logExtra: 'Дубль за столиком шефа: {name} ходить ще раз',
  toastYourTurn: 'Твій хід',
  toastExtraTurn: 'Дубль! Ще один хід.',
  toastNotYourTurn: 'Зараз не твій хід.',
  toastGain: '+{n} грн',
  toastLoss: '−{n} грн',
  toastTheyBuilt: '{name} будує {acc}.',
  toastLastChance: '{name} отримує зірку. У тебе один хід, щоб наздогнати.',
  waitTheirTurn: 'Поки що можна зазирнути на ринок.',

  // ---- end of the game ----
  revealCritic: 'Критик уже за столиком…',
  revealStar: 'Зірка!',
  resultWinYou: 'Зірка твоя!',
  resultWin: 'Зірку забирає {name}',
  resultDraw: 'Дві зірки на одній вулиці. Нічия!',
  resultByCoins: 'Зірки в обох. Вирішив гаманець: {a} проти {b} грн.',
  resultByStar: 'Вулиця тепер знає, де вечеряти.',
  revealSkip: 'Пропустити',
  resultMinutes: 'Готували {n} хв, ходів: {turns}',
  statsTitle: 'Як минув вечір',
  stats: {
    marks: 'Покращень',
    fromBank: 'Зароблено',
    fromThem: 'Переманено в суперника',
    tips: 'з них чайових',
    best: 'Найщедріший кидок',
    spent: 'Витрачено',
    extraTurns: 'Додаткових ходів',
    rethrows: 'Перекидань',
  },
  btnAgain: 'Ще одну вечерю',
  btnAgainWait: 'Чекаємо на відповідь…',
  againPartner: '{name} хоче ще одну партію.',
  againNote: 'У новій партії першим ходить той, хто програв.',
  btnToTitle: 'На головну',

  // ---- hot seat ----
  hotseatBanner: 'Один телефон: зараз ходить {name}',
  hotseatNames: ['Перший шеф', 'Другий шеф'],
  debugSwitch: 'Перемкнути місце',

  // ---- how to play ----
  howTitle: 'Як грати',
  how: [
    { h: 'Навіщо все це', p: 'У кожного свій заклад. Хто першим збудує всі {marks} покращень, той і найкращий ресторан на вулиці. Останнім будують «Зірку від критика».' },
    { h: 'Хід', p: 'Кидаєш кубик. Спрацьовують усі картки з числом, що випало, і твої, і суперникові. Після цього можеш зробити одну покупку: картку з ринку або покращення.' },
    { h: 'Постачальники', p: 'Сині. Платять на будь-чий кидок, тож годують тебе навіть у чужий хід.' },
    { h: 'Цехи', p: 'Зелені. Платять більше, але тільки на твій кидок.' },
    { h: 'Принади', p: 'Червоні. Працюють на кидок суперника: він платить тобі зі свого гаманця. Немає в нього грошей — немає й платні.' },
    { h: 'Родзинки', p: 'Фіолетові. Сильні, але кожна лише одна на заклад. Працюють на твій кидок.' },
    { h: 'Хто кому платить', p: 'Спочатку той, хто кидав, розраховується з чужими принадами. Потім усі беруть своє з каси. Останніми працюють родзинки.' },
    { h: 'Чайові', p: 'Якщо на твоєму кидку твої картки не дали нічого, береш {tip} грн чайових. Порожніх ходів не буває.' },
    { h: 'Покращення', p: '«Друга плита» дозволяє кидати два кубики. «Літня тераса» дає +{terrace} грн на кожному твоєму кидку. «Бабусин рецепт» дозволяє раз на хід перекинути. «Столик шефа» дарує ще один хід за дубль.' },
    { h: 'Протоптана стежка', p: 'Покращення, яке суперник збудував раніше за тебе, коштує тобі дешевше. Перший платить повну ціну, зате й користується раніше.' },
    { h: 'Останній шанс', p: 'Якщо зірку першим отримав той, хто починав партію, суперник має ще один хід. Встиг і собі збудувати зірку (вона йому теж дешевша): перемагає той, у кого в гаманці лишилося більше.' },
    { h: 'Ринок не гумовий', p: 'Кожної картки по {copies} штук, принад по {lures}. Що забрав ти, того не купить суперник.' },
  ],
  howTip: 'Порада: поки кидаєш один кубик, числа від 7 і вище не випадають. Спершу плита, потім борщ.',
  howKindsTitle: 'Кольори карток',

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
    bad_step: 'Зараз так не можна: спершу кубик, потім покупка.',
    no_second_die: 'Для двох кубиків потрібна «Друга плита».',
    no_card: 'Такої картки немає.',
    sold_out: 'Цю картку вже розібрали.',
    one_only: 'Така родзинка в тебе вже є.',
    no_coins: 'Бракує грошей.',
    built: 'Це вже збудовано.',
    star_last: 'Критик прийде, коли буде готове все інше.',
    unknown: 'Щось пішло не так.',
  },
} as const;

export type ErrorCode = keyof typeof UK.errors;

/** Names, accusatives («купує …») and one line of flavour for every card. */
export const CARD_TEXT: Record<CardId, { name: string; acc: string; flavor: string }> = {
  herbs: { name: 'Грядка зелені', acc: 'грядку зелені', flavor: 'Кріп, петрушка і трохи бур\'яну для автентичності.' },
  hens: { name: 'Курник', acc: 'курник', flavor: 'Яйця свіжі. Кури про це ще не знають.' },
  cheese: { name: 'Сироварня', acc: 'сироварню', flavor: 'Сир дозріває. Сировар теж.' },
  apiary: { name: 'Пасіка', acc: 'пасіку', flavor: 'Мед до сирників. Бджоли беруть свій відсоток.' },
  bakery: { name: 'Пекарня', acc: 'пекарню', flavor: 'Пахне так, що вулиця прокидається о п\'ятій.' },
  coffee: { name: 'Кавомашина', acc: 'кавомашину', flavor: 'Шипить, плюється і годує весь заклад.' },
  varenyky: { name: 'Вареничня', acc: 'вареничню', flavor: 'Що більше постачальників, то більше начинок. Грядка теж рахується.' },
  borshch: { name: 'Казан борщу', acc: 'казан борщу', flavor: 'На другий день він тільки кращий. І дорожчий.' },
  kiosk: { name: 'Ятка з пиріжками', acc: 'ятку з пиріжками', flavor: 'Чужі гості йшли повз і не втрималися.' },
  truck: { name: 'Фудтрак', acc: 'фудтрак', flavor: 'Паркується просто перед чужими дверима.' },
  sweets: { name: 'Вітрина з тортами', acc: 'вітрину з тортами', flavor: 'Вечеряли в суперника, а на десерт прийшли до тебе.' },
  blogger: { name: 'Фудблогерка', acc: 'фудблогерку', flavor: 'Знімає кожну обновку закладу. Підписники несуть гроші.' },
  inspector: { name: 'Знайомий санінспектор', acc: 'знайомого санінспектора', flavor: 'Заходить до суперника. Найдовше рахує принади.' },
  banquet: { name: 'Весільний банкет', acc: 'весільний банкет', flavor: 'Буває рідко, зате на двісті гостей. Працюють усі цехи.' },
};

export const MARK_TEXT: Record<LandmarkId, { name: string; acc: string; flavor: string }> = {
  stove: { name: 'Друга плита', acc: 'другу плиту', flavor: 'Дві каструлі киплять одразу.' },
  terrace: { name: 'Літня тераса', acc: 'літню терасу', flavor: 'Хтось завжди сидить із лимонадом.' },
  recipe: { name: 'Бабусин рецепт', acc: 'бабусин рецепт', flavor: 'Не вдалося? Бабуся знає, як урятувати страву.' },
  table: { name: 'Столик шефа', acc: 'столик шефа', flavor: 'Найкраще місце в залі. Туди записуються за місяць.' },
  star: { name: 'Зірка від критика', acc: 'зірку від критика', flavor: 'Критик приходить лише туди, де є все інше.' },
};

const PER_KIND: Record<Kind, string> = {
  supplier: 'за кожного твого постачальника',
  station: 'за кожен твій цех',
  lure: 'за кожну твою принаду',
  special: 'за кожну твою родзинку',
};

/** What a card does, with its numbers taken from the content. */
export function effectText(d: CardDef): string {
  const e = d.effect;
  switch (e.k) {
    case 'bank': return `+${e.n} грн`;
    case 'bankPer': return `+${e.n} грн ${PER_KIND[e.per]}`;
    case 'bankPerMark': return `+${e.n} грн за кожне твоє покращення`;
    case 'take': return `Суперник платить тобі ${e.n} грн`;
    case 'fine': return `Суперник платить тобі ${e.n} грн штрафу і ще по ${e.perLure} за кожну свою принаду`;
  }
}

/** What an upgrade does. */
export function markText(c: Content, id: LandmarkId): string {
  switch (id) {
    case 'stove': return 'Можеш кидати два кубики замість одного.';
    case 'terrace': return `На кожному своєму кидку: +${c.rules.terraceBonus} грн.`;
    case 'recipe': return 'Раз на хід можеш перекинути кубики.';
    case 'table': return 'Викинув дубль: після покупки ходиш ще раз.';
    case 'star': return 'Будується останньою. Завершує гру.';
  }
}

/** '5–6' for a two-number card, '3' for one. */
export function numsText(nums: readonly number[]): string {
  return nums.length > 1 ? `${nums[0]}–${nums[nums.length - 1]}` : String(nums[0]);
}

/** The values for the placeholders of `UK.how`. */
export function howVars(c: Content): Record<string, number> {
  const copiesOf = (kind: Kind): number => c.cards.find((d) => d.kind === kind)?.copies ?? 0;
  return { marks: c.landmarks.length, tip: c.rules.tip, terrace: c.rules.terraceBonus, copies: copiesOf('supplier'), lures: copiesOf('lure') };
}

/** fmt('Гра {code}', { code: '1111' }) -> 'Гра 1111'. Unknown placeholders stay as they are. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** signed(3) -> '+3', signed(-2) -> '−2', signed(0) -> '0'. For «тобі +3, суперникові −1». */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
}

export function errorText(code: string): string {
  return (UK.errors as Record<string, string>)[code] ?? UK.errors.unknown;
}

// The hub banner (server/lanInfo.ts)
export const BANNER_TITLE = 'КУБИК МАСЛА';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
