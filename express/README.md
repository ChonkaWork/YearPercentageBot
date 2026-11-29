# Чух-Чух Експрес

Гра для двох на телефонах: «намалюй і поїдь». Ви - двоє машиністів чарівної залізниці. Мапа 8×8 і вісім раундів, щоб прокласти колію й розвезти чарівників. Щораунду падають чотири кубики (три колійні й один чарівний), однакові для обох. За замовчуванням мапа однакова для обох; при створенні гри можна обрати «Різні мапи (перевірені на рівність)». Можна грати вдвох через домашній Wi-Fi або наодинці проти бота Добрика.

## Два режими

У грі два набори правил. Обирай їх перемикачем **«Пасажири» / «Нічний рейс»** на головному екрані й у лобі (вибір запам'ятовується).

- **«Пасажири»** - гра, описана вище й нижче в розділі «Правила коротко»: потяг, пасажири, замовлення, чари.
- **«Нічний рейс»** - друга гра на тій самій мапі 7×7: дві мережі (колії для Гоґвортс-експреса й дороги для Лицарського автобуса), дванадцять названих зупинок на краях, бали лише наприкінці та вистава «Відкрити конверти». Правила - в розділі «Нічний рейс: правила коротко».

Запуск той самий: `npm run lan`, одна адреса, один QR. Той, хто створює гру, обирає режим перемикачем у лобі; другий гравець приєднується зі списку (на кожній грі є позначка режиму) або за кодом, і його екран сам перемикається на правильну гру, хоч би що стояло в його власному перемикачі. Сам проти бота працює в обох режимах. Налаштування «Підказки в записнику» (лише «Нічний рейс») вимикає числа в записнику.

## Гра вдвох на двох телефонах (домашній Wi-Fi)

Потрібен ноутбук у тій самій мережі Wi-Fi з [Node.js](https://nodejs.org) 20 або новішим (перевірено на 22) і git. Ноутбук роздає гру й передає ходи між телефонами. Грають на телефонах, ноутбук просто лишається ввімкненим.

```bash
git clone https://github.com/ChonkaWork/YearPercentageBot.git
cd YearPercentageBot
git checkout claude/ashen-veil-deckbuilder-bplziz
cd express
npm ci
npm run lan
```

У терміналі з'явиться адреса на кшталт `http://192.168.x.y:5191/` і QR-код.

1. Відкрийте цю адресу на обох телефонах або проскануйте QR-код. Обидва телефони мають бути в тій самій мережі Wi-Fi, що й ноутбук.
2. Кожен вписує своє ім'я (екран «Грати вдвох» або «Налаштування»).
3. Перший телефон: **Грати вдвох**, потім **Створити гру**. З'явиться код гри (перша гра на хабі завжди має код `1111`).
4. Другий телефон: **Грати вдвох**, потім торкніться гри у списку або впишіть код (літери латиницею, цифри як є; для першої гри це `1111`) і натисніть **Приєднатися**.
5. Щойно сіли обоє, гра починається сама.

На iPhone: у Safari натисніть «Поділитися», потім **На екран «Додому»**, і запускайте гру з нового значка. Так вона відкривається без смуг Safari.

Якщо ноутбук перезапустили посеред гри, просто знову запустіть `npm run lan`: кімнати зберігаються, телефони самі повертаються на свої місця, і гра продовжується з того самого раунду. Адреса ноутбука при цьому має лишитися тією самою.

### Якщо не підключається

- Усі три пристрої мають бути в одній мережі: не в гостьовій і не на мобільному інтернеті.
- **Windows:** перший раз з'явиться запит брандмауера. Дозвольте Node у приватних мережах. macOS теж може запитати.
- Деякі роутери ізолюють бездротових клієнтів («AP isolation» / «client isolation»). Вимкніть це або зробіть точку доступу з телефону й підключіть до неї ноутбук та другий телефон.
- Порт 5191 зайнятий: `npm run lan -- --port 5192`.
- Не давайте ноутбуку заснути й не закривайте термінал. Якщо його адреса змінилася, перезапустіть `npm run lan` і відкрийте нову адресу.
- Коротка перерва зв'язку не страшна: гра чекає й відновлюється сама.

## Сам проти бота

Усе працює й без хаба: на головному екрані натисніть **Сам проти бота**. Найпростіше відкрити гру на телефоні через `npm run lan`; на комп'ютері можна `npm run dev` і відкрити адресу з терміналу. Гру можна продовжити («Продовжити подорож»).

## Правила коротко

1. **Кубики.** Щораунду падають чотири кубики: три колійні й один чарівний. Намалюй усі чотири на своїй мапі: обери кубик, торкнись клітинки, за потреби оберни й натисни «Намалювати». Помилився - стирай, поки не натиснув «Готово».
2. **Куди можна.** Новий шматок має хоч одним кінцем торкатися твоєї колії, станції або Платформи 9¾. На озеро лягає тільки міст, крізь ліс і під вербою проходить тільки тунель. Якщо кубик нікуди не стає, він пропадає без штрафу.
3. **Пасажири.** Потяг виїжджає з Платформи 9¾. Щойно він може доїхати до обох станцій одного кольору, ця пара щораунду дає по 2 пасажири, тож що раніше з'єднаєш, то більше раундів вона працює. Кожен полустанок у мережі дає ще 1 пасажира за раунд.
4. **Чари.** Камін з'єднує станцію з платформою без жодної колії; він випадає не частіше разу за гру. Паличка малює що завгодно. Сова повторює колійний кубик. А Войовничу вербу ти садиш на мапі суперника.
5. **Замовлення.** У кожній грі три замовлення з дев'яти можливих (вісім станцій, чиста робота з восьми шматків колії, Гоґвортс, коло, мости, тунелі, стрілки, полустанки та інші). Хто виконає першим, отримує 10 балів, другий - 5; якщо обоє впоралися в одному раунді, обоє по 10.
6. **Фінал.** Наприкінці кожна колія в нікуди забирає 1 бал. У кого більше пасажирів, того Гріша Поттер і підвезе до самого Гоґвортсу. Торкнись рахунку вгорі, щоб побачити таблицю балів, а після кожного раунду на екрані коротко з'являється, звідки взялися бали. Після гри можна зіграти реванш на іншій мапі пари (за різних мап вони міняються місцями).

## Нічний рейс: правила коротко

1. **Одна мапа, дванадцять зупинок.** Ви обоє малюєте на однаковій мапі 7×7. На краях дванадцять зупинок, по три з кожного боку: шість для Гоґвортс-експреса коліями і шість для Лицарського автобуса дорогами. Кубики теж однакові для обох.
2. **Чотири кубики.** Щораунду падають три однакові кубики маршруту (пряма, поворот або розвилка, колії чи дороги) і кубик пересадки: пересадка, пересадка на розі або віадук. Намалюй усі чотири: обери кубик, торкнись клітинки, оберни чи віддзеркаль і натисни «Намалювати». Раундів сім.
3. **Куди можна.** Новий шматок має одним кінцем продовжувати твою колію чи дорогу того ж виду або починатися від зупинки такого ж виду. Колію з дорогою з'єднує лише пересадка. Решта кінців може торкатися чужого виду - вони просто не з'єднуються. Кубик, який нікуди не стає, пропадає без штрафу.
4. **Особливі шматки.** Шість штук: дорога з трьох боків і колія з одного, колія з трьох боків і дорога з одного, дорожнє перехрестя, залізничний хрест, дві дороги й дві колії на сусідніх боках, і ті самі на протилежних. Один на раунд, три на гру, кожен лише раз, у будь-якому раунді.
5. **За що бали (лише наприкінці).** Мережі: бали за кількість різних зупинок (2 - 4, 3 - 8, ... 11 - 40, усі 12 - 45). Найдовше шосе й найдовша залізниця: бал за кожну клітинку, повз яку проходить лінія; лінія може перетинати себе, але кожен відрізок - лише раз. Центр: бал за кожну заповнену з дев'яти клітинок. Помилки: мінус бал за кожен кінець, що нікуди не веде й не дивиться на край мапи. Рівні бали вирішують помилки.
6. **Конверти.** Під час гри балів ніхто не бачить, а хід суперника відкривається лише після раунду. Після сьомого раунду ви разом відкриваєте конверти: мережі, шосе, залізниця, центр - і насамкінець помилки.

Скільки триває: близько 15-20 хвилин удвох і приблизно хвилина на фінальне відкриття.

## Розробка (English)

Chuh-Chuh Express is a two-player roll-and-write railway game (React, TypeScript, Vite) with a tiny LAN hub (Node, `ws`) that serves the built client and relays the game between two phones. Solo play needs no hub.

```bash
npm ci
npm run dev          # Vite dev server (port 5193); run `npm run hub` alongside for two players
npm run hub          # hub only, no static files (port 5191; the dev server proxies /ws to it)
npm run typecheck
npm test             # unit tests (engine, maps, bots, hub, UI logic)
npm run build
npm run lan          # build, then serve dist and the hub on port 5191
npm run sim          # balance simulation of "Пасажири", writes docs/BALANCE.md and docs/balance.json (slow)
npm run sim2         # balance simulation of "Нічний рейс" (3000 strong-vs-strong games plus variants), writes docs/BALANCE-V2.md and docs/balance-v2.json (several minutes)
npm run maps         # curate map pairs, writes src/content/mapPairs.json (slow; 8x8 maps, `mapPairs7.json` is the old 7x7 set kept for history, not loaded)
npx playwright test --trace off   # e2e: solo, completion moment, two-browser hub game, reconnect, phone layouts
```

Hub options: `--port <n>` (default 5191, `0` = random), `--host`, `--no-static`, `--no-qr`, `--dist <dir>`, `--data <dir>` (room autosave, default `.rooms`), `--no-save`. Endpoints: `/healthz` and the WebSocket at `/ws`.

URL flags:

- `?debug` exposes `window.__chuh` (state, startSolo, fast, legal, playRound, playToEnd, completions, trains, audioLog, net.cut) and, next to it, `window.__chuh.v2` for "Нічний рейс" (state, startSolo, fast, legal, legalSpecials, send, playRound with the strong bot, playToSealed, playToEnd, score, links, vehicles, reveal, revealSkip, audioLog, net.cut).
- `?rules=night` or `?rules=pax` picks the ruleset for this page (it is stored like a click on the switch on the title screen).
- `?seed=<int>` fixes the seed of a solo game; `?pair=<id>` forces a map pair (for example `p01`).
- `?slot=<a-z0-9>` gives a separate save profile, for two tabs in one browser.
- `?room=<CODE>` prefills the join code. `?hub=<ws url>` points the lobby at another hub.

Docs:

- `docs/PLAN.md` is the design of "Пасажири", `docs/DEVIATIONS.md` lists where the build departed from it, `docs/BALANCE.md` is its generated balance report.
- `docs/PLAN-V2.md` is the design of "Нічний рейс", `docs/DEVIATIONS-V2.md` lists where the build departed from it (its «Класичні правила» section describes the current rules of the night mode: the original roll-and-write mechanics), `docs/BALANCE-V2.md` (with `docs/balance-v2.json`) is its generated balance report, `docs/requests/` holds the notes between workstreams.

One app, two rulesets: the hub keeps a ruleset registry (`server/rulesets.ts`), the client shell picks the screen by the room's ruleset, and the code of "Нічний рейс" lives in `src/engine2`, `src/ai2`, `src/sim2`, `src/content2`, `src/ui2` and `src/game2` (the v1 folders are unchanged apart from the shell hooks). The final tuned numbers are in `src/shared/constants2.ts` and every number in the Ukrainian texts is rendered from them.

## Credits

- **Код і графіка / code and art:** уся графіка намальована кодом; персонажі, мапи й назви оригінальні, використано лише назви місць. All graphics are drawn in code.
- **Fan project:** це приватна некомерційна фан-гра. Вона не пов'язана з правовласниками відповідних творів і не схвалена ними. A private, non-commercial fan game, not affiliated with or endorsed by the rights holders.
- **Шрифти / fonts:** Caveat і Alegreya (SIL Open Font License), через `@fontsource`.
- **Музика / music:** обидва треки з OpenGameArt.org, під CC0 1.0 (подробиці в `public/music/CREDITS.md`). Both tracks are CC0 from OpenGameArt.org:
  - *Long Road* by oglsdl, https://opengameart.org/content/long-road (game screen);
  - *Eyeless (Retrowave)* by Never Sleep, https://opengameart.org/content/eyeless-retrowave (multi-licensed, used under its CC0 option; title, lobby and results).

  Якщо запис не завантажився, гра грає власну синтезовану музику.
