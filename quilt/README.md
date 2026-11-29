# Шито-крито

Відьомська гра для двох: дві відьми шиють ковдру кожна зі спільного кола клаптів, доки не проспівали треті півні. Партія триває хвилин двадцять-тридцять. Грають двоє на двох телефонах у одній Wi-Fi, а ноутбук працює вузлом (хабом). Можна й сам-на-сам проти бота.

## Як запустити (Windows)

1. Потрібен Node.js 22 або новіший.
2. У PowerShell: `cd $HOME\YearPercentageBot`, `git pull`, `cd quilt`, `npm ci`, `npm run lan`.
3. Ноутбук покаже адресу на кшталт `http://192.168.0.12:5211/` і QR-код. Не закривайте вікно, поки граєте.
4. Якщо сторінка не відкривається: дозвольте Node у брандмауері й перевірте, що роутер не ізолює Wi-Fi-клієнтів.

## Як приєднатися

Перший гравець відкриває адресу й тисне «Нова гра на двох». Другий відкриває ту саму адресу й тисне на гру в списку (або вводить код, першій грі дістається `1111`). Гра починається, щойно сіла друга людина. Якщо зв'язок зник, гра чекає, а після повернення все на місці; сторінку можна перезавантажити.

## Правила за десять рядків

1. У кожної своя ковдра 8×8. Клапті лежать колом; Міль стоїть перед трьома, які можна взяти.
2. Ходить той, хто позаду на стежці ночі (40 кроків). Хто відстав, ходить кілька разів поспіль.
3. Хід перший: взяти клапоть. Платиш нитками, пришиваєш де влізе (можна крутити й перевертати) і йдеш уперед на «час» клаптя.
4. Хід другий: прясти. Стаєш на крок попереду суперника й береш по мотку за крок.
5. Щойно минаєш дзвін, отримуєш 2 мотки і ще по одному за кожного павучка на ковдрі.
6. На стежці лежать п'ять латок 1×1: хто перший дійшов чи переступив, той одразу латає нею будь-яку дірку.
7. Перший, у кого є суцільний квадрат 6×6, дістає кота Смальця: +6.
8. Гра кінчається, коли обоє на кроці 40.
9. Рахунок: мотки, що лишилися, +6 за кота, −2 за кожну дірку.
10. Порівну: перемагає той, хто ходив другим.

## Боти

- **Тітка Мотря** шиє просто: бере найвигідніше зараз.
- **Кума Солоха** шиє хитро: дивиться на чотири ходи вперед.

Боти працюють у браузері, лише в режимі «Гра з ботом».

## For developers

```
npm ci
npm run dev          # vite on 5213 (proxy /ws -> hub 5211)
npm run hub          # the hub only (tsx server/hub.ts --no-static)
npm run lan          # build + hub serving dist/ on 5211
npm run typecheck && npm test && npm run build
npm run sim          # balance simulation (docs/BALANCE.md)
npm run test:e2e     # Playwright; E2E_PORT (default 4215) is the hub port
```

- Ports: hub 5211, vite dev 5213, preview 4213, e2e 4215.
- The engine (`src/engine`) is pure and runs on the hub and, for bot and one-device games, in the browser (`src/session/localSession.ts`).
- `?debug` installs `window.__quilt` (state, view, send, auto, autoPlay, place.*, local.*, reveal.skip, net.cut) and shows the one-device button; `?solo` shows the one-device button only; `?bot=greedy|strong`, `?hotseat`, `?seed=N`, `?botdelay=MS`, `?room=1111` prefill or start things.
- Placement is local UI state (`src/game/placing.ts`); nothing is sent before «Пришити».
- Playwright uses the preinstalled Chromium; do not run `playwright install` here. Specs are in `e2e/` (bot, place, latka, layout, hub incl. reconnect).
