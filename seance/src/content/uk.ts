// Every UI string of «Мовчун з горища» (final copy).
// `{name}`-style placeholders are filled by `fmt`. Counted nouns: plural(n, NOUNS.x).
// Builders do not reword anything here: if a string looks wrong, report it in docs/DEVIATIONS.md.
// The players are addressed neutrally: «Мовчун» and «Сновида» are role names and fit anybody; no gendered past tense.
import type { MannerId, MotifId, PaletteId } from '../shared/types.ts';

export const UK = {
  // ---- app, title ----
  appTitle: 'Мовчун з горища',
  appSubtitle: 'Гра в сни без жодного слова',
  titleTagline: 'На горищі живе привид. Чемний, тихий, говорити не вміє зовсім. Зате вміє насилати сни. Один із вас складає сон, другий вгадує, про що він. Поки горить свічка.',
  nameLabel: 'Твоє ім\'я',
  namePlaceholder: 'Як тебе звати?',
  defaultName: 'Гість',
  btnCreate: 'Нова гра на двох',
  btnJoin: 'Приєднатися',
  btnResume: 'Повернутися на горище',
  codeLabel: 'Код гри',
  codePlaceholder: '1111',
  openRooms: 'Ігри в цій мережі',
  openRoomLine: 'Гра {code} · {name} чекає',
  noOpenRooms: 'Поки що жодної. Створи гру, і другий гравець побачить її тут.',
  soloTitle: 'Сам на сам із Мовчуном',
  soloNote: 'Комп\'ютер насилає сни, ти вгадуєш.',
  btnSoloKind: 'Мовчун уважний · насилає найясніший сон',
  btnSoloSly: 'Мовчун химерний · любить заплутати',
  botName: 'Мовчун',
  btnHotseat: 'Удвох на одному телефоні',
  btnHowTo: 'Як грати',
  btnGallery: 'Сонник',
  howItWorks: 'Два телефони в одній Wi-Fi. Одна ніч триває хвилин двадцять.',

  // ---- connection ----
  connecting: 'Шукаємо горище на ноутбуці…',
  reconnecting: 'Зв\'язок зник. Повертаємось…',
  offline: 'Немає зв\'язку з ноутбуком. Перевір Wi-Fi і чи запущено гру на ноутбуці.',
  partnerAway: '{name} зникає зі зв\'язку. Чекаємо…',
  partnerBack: '{name} знову тут.',
  btnLeave: 'Вийти з гри',
  leaveConfirm: 'Вийти? Гра збережеться, і до неї можна повернутися з цим самим кодом.',
  leaveConfirmLocal: 'Вийти? Цю ніч буде збережено на цьому телефоні.',
  btnYes: 'Так',
  btnNo: 'Ні',
  btnBack: 'Назад',
  btnClose: 'Закрити',

  // ---- lobby ----
  lobbyTitle: 'Чекаємо на другого гравця',
  lobbyCode: 'Код гри: {code}',
  lobbyWaiting: 'Хай відкриє цю саму адресу на своєму телефоні й натисне на гру у списку.',
  lobbyRoles: 'Хто буде Мовчуном першим, вирішить жереб. Наступної ночі поміняєтесь.',
  seatYou: 'ти',
  seatEmpty: 'вільне місце',

  // ---- roles ----
  roleGhost: 'Мовчун',
  roleMedium: 'Сновида',
  roleCardGhost: 'Цієї ночі ти Мовчун',
  roleCardGhostText: 'Ти знаєш, який спогад справжній. Сказати не можеш: складай сни.',
  roleCardMedium: 'Цієї ночі ти Сновида',
  roleCardMediumText: 'Тобі насняться дивні сни. Здогадайся, про який спогад вони.',
  roleCardGo: 'Гасимо світло',

  // ---- game: top bar ----
  candleAria: 'Свічка: лишилося {n} із {max}',
  candleLow: 'Свічка догоряє!',
  candleLast: 'Останній сон: далі темрява.',
  memoryOf: 'Спогад {n} із {total}',
  memoriesAria: 'Знайдено спогадів: {n} із {total}',
  btnAlbum: 'Альбом',
  btnHelp: 'Як грати',

  // ---- game: the ghost ----
  ghostDream: 'Склади сон',
  ghostDreamHint: 'Обери, що сниться, якої воно барви і в якому ладі.',
  ghostDreamMore: 'Не той спогад. Спробуй сказати інакше.',
  ghostTargetBadge: 'справжній',
  ghostTargetAria: 'Справжній спогад. Сновида цього не бачить.',
  rowMotif: 'Що',
  rowPalette: 'Барва',
  rowManner: 'Лад',
  dreamCaption: '{motif} · {palette} · {manner}',
  previewEmpty: 'Тут з\'явиться сон',
  previewAria: 'Сон, який піде до Сновиди',
  btnSend: 'Наслати сон',
  btnSendPick: 'Обери три шматочки',
  sendConfirm: 'Наслати цей сон? Він забере одну поділку свічки.',
  btnDraft: 'Протяг',
  draftAria: 'Протяг: лишилося {n}',
  draftConfirm: 'Влаштувати протяг? Він здуває всі шматочки й приносить нові. Свічка від нього не тане. Лишилося протягів: {n}.',
  draftDone: 'Протяг! Шматочки нові.',
  draftNone: 'Протяги скінчилися.',
  ghostWaiting: '{name} розглядає сон…',
  ghostEye: '{name} придивляється сюди',
  ghostSilence: 'Пам\'ятай: ані слова. Зітхати можна.',

  // ---- game: the art deck («Гравюри») ----
  ghostArt: 'Обери гравюру',
  ghostArtHint: 'Гортай вбік. Обери малюнок і барву, якою його підфарбувати.',
  ghostArtMore: 'Не той спогад. Надішли іншу гравюру.',
  btnSendPickArt: 'Обери гравюру й барву',
  artHandAria: 'Твої гравюри',
  artCardAria: 'Гравюра {n} із {total}',
  artZoomBtn: 'Роздивитися гравюру',
  artZoomChoose: 'Обрати цю гравюру',
  artCaptionNone: 'гравюра · обери барву',
  artCaptionTint: 'гравюра · {palette}',
  artPreviewAria: 'Гравюра, яка піде до Сновиди',
  artSendConfirm: 'Наслати цю гравюру? Вона забере одну поділку свічки.',
  draftConfirmArt: 'Влаштувати протяг? Він здуває всі гравюри й барви та приносить нові. Свічка від нього не тане. Лишилося протягів: {n}.',

  // ---- the deck choice («Сни: малюнки / гравюри») and the credits ----
  deckLabel: 'Сни',
  deckCompose: 'малюнки',
  deckArt: 'гравюри',
  deckComposeAbout: 'Мовчун складає сон із трьох шматочків.',
  deckArtAbout: 'Мовчун надсилає старі гравюри, підфарбовані однією з барв.',
  deckLobbyCompose: 'Сни: малюнки',
  deckLobbyArt: 'Сни: гравюри',
  howArtNote: 'У режимі «гравюри» Мовчун нічого не складає: у нього сім старих малюнків і три барви. Він надсилає один малюнок, підфарбований обраною барвою. Про спогад кажуть те, що намальовано на гравюрі, її лад і барва.',
  btnCredits: 'Про гравюри',
  creditsTitle: 'Гравюри: подяки',
  creditsText: 'Усі малюнки гравюр належать суспільному надбанню (public domain, CC0). Автори давно померли. Джерело: Вікісховище.',
  creditsCount: 'Гравюр: {n}',
  creditsLicense: 'Ліцензія',
  creditsSource: 'Сторінка файлу',
  creditsLoading: 'Завантажую список…',

  // ---- game: the medium ----
  mediumWaiting: 'Мовчун складає сон…',
  mediumWaitingName: '{name} складає сон…',
  mediumWaitingLong: 'Мовчун досі думає. Привиди нікуди не поспішають.',
  mediumGuess: 'Який спогад справжній?',
  mediumGuessMore: 'Ще один сон. Який спогад справжній?',
  dreamsTitle: 'Сни про цей спогад',
  dreamAria: 'Сон {n}',
  dreamNew: 'новий',
  memoryAria: 'Спогад {n}',
  memoryOutAria: 'Спогад {n}: не той, перевернуто',
  btnPick: 'Це він!',
  btnPickNone: 'Торкнися спогаду',
  btnLook: 'Роздивитися',
  zoomHint: 'Торкнися, щоб закрити',
  zoomPick: 'Обрати цей спогад',

  // ---- reveal after a pick ----
  revealHit: ['Так! Саме це він і хотів сказати.', 'Є! На горищі хтось радісно гупнув.', 'Влучно. Мовчун задоволено мовчить.', 'Саме так. Фіранка схвально хитнулась.'],
  revealMiss: ['Ні. Мовчун зітхає й думає далі.', 'Не те. На горищі впала ложка.', 'Мимо. Десь тихо рипнули сходи.', 'Не той. Мовчун береться за голову. Якщо вона в нього є.'],
  revealHitFirst: 'З першого сну!',
  revealNext: 'Наступний спогад',
  revealGhostHit: '{name} вгадує! Далі наступний спогад.',
  revealGhostMiss: '{name} обирає не той. Потрібен ще один сон.',

  // ---- hot seat ----
  hotseatNames: ['Перший гравець', 'Другий гравець'],
  curtainToMedium: 'Передай телефон Сновиді',
  curtainToMediumText: 'Мовчун уже склав сон. Мовчуне, відвернись і не підказуй обличчям.',
  curtainToMediumBtn: 'Я Сновида. Показуй сон',
  curtainToGhost: 'Передай телефон Мовчунові',
  curtainToGhostText: 'Сновидо, не підглядай: на тому боці видно справжній спогад.',
  curtainToGhostBtn: 'Я Мовчун. Далі',
  curtainRole: '{name}: {role}',

  // ---- result ----
  resultWon: 'Усе згадалось!',
  resultLost: 'Свічка згасла',
  resultWonText: 'П\'ять спогадів із п\'яти, і ще {notches} свічки в запасі.',
  resultWonTextNone: 'П\'ять спогадів із п\'яти, на останньому вогнику.',
  resultLostText: 'Знайдено спогадів: {n} із {total}. Решту Мовчун доснить іншим разом.',
  resultStarsAria: 'Зірок: {n} із 3',
  resultStarTitles: ['Ніч у тумані', 'Встигли до світанку', 'Розуміння з півсну', 'Одна душа на двох'],
  lastWordsTitle: 'Мовчун нарешті каже:',
  lastWords: [
    ['«…»', '«Нічого. Я звик. Двісті років практики.»', '«Гаразд, завтра спробую простіші сни. Про борщ.»', '«Свічка згасла, а я ж іще про рибу не розповів!»'],
    ['«Ледве встигли. Свічки купіть довші.»', '«Фух. Я вже думав писати пальцем на дзеркалі.»', '«Зрозуміли. Хоч і з третього позіху.»', '«Встигли. Але в сонник я б вам радив зазирнути.»'],
    ['«Непогано. На вашу честь рипітиму тихіше.»', '«Майже все зрозуміли. Решту доснимо завтра.»', '«Добре посиділи. Двері зачиню сам, не вставайте.»', '«Дякую. І полийте вже той фікус.»'],
    ['«Нарешті! Сто років ніхто мене так не розумів.»', '«Блискуче. Тепер про головне: хто переставив мої капці?»', '«Ви чуєте мене краще, ніж я сам себе.»', '«Оце розмова! Заходьте ще, я поставлю чайник. Подумки.»'],
  ],
  resultStats: 'Снів наслано: {dreams} · з першого сну: {first} · {minutes} хв',
  albumTitle: 'Альбом ночі',
  albumMemory: 'Спогад {n}',
  albumFound: 'снів: {dreams} · хибних здогадів: {wrong}',
  albumLost: 'так і не згадався',
  albumTarget: 'справжній',
  albumWrong: 'не той',
  albumEmpty: 'Тут збиратимуться знайдені спогади разом зі снами про них.',
  revealSkip: 'Пропустити',
  btnAgain: 'Ще одну ніч',
  btnAgainWait: 'Чекаємо на відповідь…',
  againPartner: '{name} хоче ще одну ніч.',
  againNote: 'Наступної ночі міняєтесь ролями: Мовчуном буде {name}.',
  againNoteSolo: 'Мовчун уже складає нові сни.',
  btnToTitle: 'На головну',

  // ---- gallery (?gallery, «Сонник») ----
  galleryTitle: 'Сонник',
  galleryText: 'Усе, з чого Мовчун складає сни: двадцять чотири речі, вісім барв і вісім ладів.',
  galleryRandom: 'Ще сон',

  // ---- how to play ----
  howTitle: 'Як грати',
  how: [
    { h: 'Про що гра', p: 'На горищі живе Мовчун: привид, який не вміє говорити. Цієї ночі він хоче нагадати про п\'ять речей. Один із вас грає за Мовчуна, другий стає Сновидою, якому все це сниться. Ви в одній команді.' },
    { h: 'Шість спогадів', p: 'На столі шість спогадів, схожих на старі світлини. Справжній лише один, і знає його тільки Мовчун.' },
    { h: 'Сон із трьох шматочків', p: 'Мовчун складає сон: що сниться, якої воно барви і в якому ладі. Шматочки щоразу випадкові, тож точнісінько такого сну не скласти. Шукай схоже: місяць натякає на годинник, бо обоє круглі; море на чорнило, бо барви сусідні; рій на зливу, бо всього багато й безладно.' },
    { h: 'Здогад', p: 'Сновида роздивляється сон і обирає спогад. Вгадано: беремося за наступний. Ні: спогад перевертається, а Мовчун насилає ще один сон про той самий.' },
    { h: 'Свічка', p: 'Кожен сон забирає одну поділку свічки. Поділок десять, спогадів п\'ять. Згадаєте всі п\'ять, поки свічка горить, і ніч ваша. Що більше свічки лишилось, то більше зірок.' },
    { h: 'Протяг', p: 'Шматочки зовсім не пасують? Двічі за ніч Мовчун може влаштувати протяг: він здуває всі шматочки й приносить нові. Свічка від цього не тане.' },
    { h: 'Ані слова', p: 'Про сон не можна говорити й показувати пальцем теж. Зітхати, гмикати й багатозначно мовчати можна. Сновида може думати вголос скільки завгодно. Мовчун бачить, до якого спогаду придивляється Сновида.' },
    { h: 'Наступна ніч', p: 'Після гри міняєтесь ролями.' },
  ],
  howTip: 'Порада Мовчунові: спершу глянь, чим справжній спогад відрізняється від сусідів, а вже тоді шукай шматочки.',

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
    not_your_role: 'Це справа другого гравця.',
    not_in_hand: 'Такого шматочка в тебе вже немає.',
    no_drafts: 'Протяги скінчилися.',
    no_card: 'Цей спогад уже перевернуто.',
    unknown: 'Щось пішло не так.',
  },
} as const;

export type ErrorCode = keyof typeof UK.errors;

/** Names of the fragments. Shown to the ghost only (tile captions and the caption under the preview); the medium never sees words. */
export const MOTIF_UK: Record<MotifId, string> = {
  moon: 'місяць', star: 'зірка', cloud: 'хмара', bird: 'птах', moth: 'метелик', fish: 'риба', wave: 'хвиля', boat: 'кораблик',
  umbrella: 'парасолька', lighthouse: 'маяк', key: 'ключ', door: 'двері', window: 'вікно', stairs: 'сходи', cup: 'горнятко', candle: 'вогник',
  clock: 'годинник', mirror: 'люстерко', envelope: 'лист', eye: 'око', hand: 'долоня', cat: 'кіт', tree: 'дерево', snail: 'равлик',
};
export const PALETTE_UK: Record<PaletteId, string> = {
  ember: 'жар', honey: 'мед', moss: 'мох', sea: 'море', ink: 'чорнило', lilac: 'бузок', rose: 'шипшина', ash: 'попіл',
};
export const MANNER_UK: Record<MannerId, { name: string; about: string }> = {
  solo: { name: 'сам-один', about: 'одна річ посеред тиші' },
  giant: { name: 'велетень', about: 'одна, але не влазить у сон' },
  mirror: { name: 'відбиток', about: 'річ і її відображення' },
  swarm: { name: 'рій', about: 'багато, хто куди' },
  fall: { name: 'злива', about: 'падають згори' },
  row: { name: 'вервечка', about: 'ідуть одна за одною й ростуть' },
  ring: { name: 'коло', about: 'стали в коло' },
  tower: { name: 'вежа', about: 'одна на одній' },
};

/** Ukrainian plural forms: [one, few, many]. */
export const NOUNS = {
  notch: ['поділка', 'поділки', 'поділок'],
  dream: ['сон', 'сни', 'снів'],
  memory: ['спогад', 'спогади', 'спогадів'],
} as const;

/** plural(3, NOUNS.notch) -> '3 поділки'. */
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

/** «метелик · мед · рій»: the caption under the ghost's preview. */
export function dreamCaption(motif: MotifId, palette: PaletteId, manner: MannerId): string {
  return fmt(UK.dreamCaption, { motif: MOTIF_UK[motif], palette: PALETTE_UK[palette], manner: MANNER_UK[manner].name });
}

// The hub banner (server/lanInfo.ts)
export const BANNER_TITLE = 'МОВЧУН З ГОРИЩА';
export const BANNER_HELP = [
  'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
  'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
  'Не закривайте це вікно, поки граєте.',
] as const;
export const BANNER_CODE = 'Код гри: {code} (друга людина просто тисне на гру у списку або вводить код)';
export const BANNER_RESTORED = 'Відновлено ігор: {n}';
