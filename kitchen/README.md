# Кубик масла

Гра для двох про дві сімейні кухні на одній вулиці. Кидаєш кубик, картки з потрібним числом платять, купуєш одну картку або одне покращення. Хто першим збудує всі п'ять покращень, а останньою «Зірку від критика», той найкращий ресторан на вулиці. Партія триває хвилин п'ятнадцять-двадцять. Грають двоє на двох телефонах в одній Wi-Fi, а ноутбук працює вузлом (хабом). Можна й сам-на-сам проти бота, або вдвох на одному телефоні.

## Як запустити (Windows)

1. Потрібен Node.js 22 або новіший.
2. У PowerShell: `cd $HOME\YearPercentageBot`, `git pull`, `npm run lan` (усі ігри разом, обери «Кубик масла»). Або тільки цю гру: `cd kitchen`, `npm ci`, `npm run lan`.
3. Ноутбук покаже адресу на кшталт `http://192.168.0.12:5251/` і QR-код. Не закривайте вікно, поки граєте.
4. Якщо сторінка не відкривається: дозвольте Node у брандмауері й перевірте, що роутер не ізолює Wi-Fi-клієнтів.

## Як приєднатися

Перший гравець відкриває адресу й тисне «Нова гра на двох». Другий відкриває ту саму адресу й тисне на гру в списку (або вводить код; першій грі дістається `1111`). Гра починається, щойно сіла друга людина. Якщо зв'язок зник, гра чекає, а після повернення все на місці; сторінку можна перезавантажити, а ноутбук перезапустити: партія збережена.

## Правила за десять рядків

1. У кожного свій заклад. Стартові картки: «Грядка зелені» і «Пекарня», по 2 грн.
2. Хід: кидаєш кубик (з «Другою плитою» можна два). Спрацьовують усі картки з числом, що випало: твої й суперникові.
3. Сині постачальники платять на будь-чий кидок. Зелені цехи платять тільки на твій.
4. Червоні принади працюють на кидок суперника: він платить тобі зі свого гаманця. Фіолетові родзинки: по одній на заклад, працюють на твій кидок.
5. Якщо картки не дали тобі нічого, береш чайові. Порожніх ходів не буває.
6. Після кидка одна покупка: картка з ринку (кожної лише по кілька штук, на двох) або покращення. Можна нічого не купувати.
7. П'ять покращень: «Друга плита», «Літня тераса», «Бабусин рецепт» (раз на хід можна перекинути), «Столик шефа» (дубль дає ще хід), «Зірка від критика» (останньою).
8. Покращення, яке суперник збудував раніше, коштує тобі дешевше.
9. Зірка у того, хто ходив другим: він перемагає одразу. Зірка у того, хто починав: суперник має ще один хід.
10. У новій партії першим ходить той, хто програв.

## Боти

- **Стажер Стьопа** купує все, що блищить, і будує, щойно може.
- **Шеф Соломія** рахує кожну гривню: порівнює, за скільки кіл кожен закінчить будівництво.

Боти працюють у браузері, лише в режимах «Проти бота».

## For developers

```
npm ci
npm run dev          # vite on 5353 (proxy /ws -> hub 5251)
npm run hub          # the hub only (tsx server/hub.ts --no-static)
npm run lan          # build + hub serving dist/ on 5251
npm run typecheck && npm test && npm run build
npm run sim          # balance simulation (docs/BALANCE.md)
npm run test:e2e     # Playwright; E2E_PORT (default 4255) is the hub port
```

- Ports: hub 5251, vite dev 5353, preview 4353, e2e 4255 (and 4356 for the hub-restart spec).
- The engine (`src/engine`) is pure and runs on the hub and, for bot and hot-seat games, in the browser (`src/session/localSession.ts`).
- The UI plays an action queue (`src/game/player.ts`, timeline in `rollScript.ts`, lines in `logLines.ts`): display purses change as events are played and end equal to `view.coins`.
- `?debug` installs `window.__kitchen` (state, view, send, auto, autoPlay, local.*, anim.skip/idle/shownSeq, net.cut). `?bot=greedy|smart`, `?hotseat`, `?seed=N`, `?botdelay=MS`, `?fast` (no animation), `?room=1111`; with `?debug`, `?fixture=roll|decide|buy|market|rich|lastchance|extra|done` shows a static table for layout work.
- Playwright: set `E2E_CHROME=/usr/bin/google-chrome` to use the system Chrome; do not run `playwright install`. Specs in `e2e/` (solo, throw, market, layout, hub-game, reconnect, restart).
