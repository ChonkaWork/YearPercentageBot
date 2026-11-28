# Чух-Чух Експрес

Гра для двох на телефонах: «намалюй і поїдь». Ви - двоє машиністів чарівної залізниці. Мапа 7×7 і сім раундів, щоб прокласти колію й розвезти чарівників. Щораунду падають чотири кубики (три колійні й один чарівний), однакові для обох. За замовчуванням мапа однакова для обох; при створенні гри можна обрати «Різні мапи (перевірені на рівність)». Можна грати вдвох через домашній Wi-Fi або наодинці проти бота Добрика.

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
npm run sim          # balance simulation, writes docs/BALANCE.md and docs/balance.json (slow)
npm run maps         # curate map pairs, writes src/content/mapPairs.json (slow)
npx playwright test --trace off   # e2e: solo, completion moment, two-browser hub game, reconnect, phone layouts
```

Hub options: `--port <n>` (default 5191, `0` = random), `--host`, `--no-static`, `--no-qr`, `--dist <dir>`, `--data <dir>` (room autosave, default `.rooms`), `--no-save`. Endpoints: `/healthz` and the WebSocket at `/ws`.

URL flags:

- `?debug` exposes `window.__chuh` (state, startSolo, fast, legal, playRound, playToEnd, completions, trains, audioLog, net.cut).
- `?seed=<int>` fixes the seed of a solo game; `?pair=<id>` forces a map pair (for example `p01`).
- `?slot=<a-z0-9>` gives a separate save profile, for two tabs in one browser.
- `?room=<CODE>` prefills the join code. `?hub=<ws url>` points the lobby at another hub.

Docs: `docs/PLAN.md` is the design, `docs/DEVIATIONS.md` lists where the build departed from it, `docs/BALANCE.md` is the generated balance report.

## Credits

- **Код і графіка / code and art:** уся графіка намальована кодом; персонажі, мапи й назви оригінальні, використано лише назви місць. All graphics are drawn in code.
- **Fan project:** це приватна некомерційна фан-гра. Вона не пов'язана з правовласниками відповідних творів і не схвалена ними. A private, non-commercial fan game, not affiliated with or endorsed by the rights holders.
- **Шрифти / fonts:** Caveat і Alegreya (SIL Open Font License), через `@fontsource`.
- **Музика / music:** обидва треки з OpenGameArt.org, під CC0 1.0 (подробиці в `public/music/CREDITS.md`). Both tracks are CC0 from OpenGameArt.org:
  - *Long Road* by oglsdl, https://opengameart.org/content/long-road (game screen);
  - *Eyeless (Retrowave)* by Never Sleep, https://opengameart.org/content/eyeless-retrowave (multi-licensed, used under its CC0 option; title, lobby and results).

  Якщо запис не завантажився, гра грає власну синтезовану музику.
