# Мовчун з горища

Невелика кооперативна гра для двох. На горищі живе привид, який не вміє говорити. Один із вас — **Мовчун**: він складає сни з трьох шматочків. Другий — **Сновида**: він дивиться на сни й вгадує, про який зі спогадів (старих світлин) ішлося. Поки горить свічка.

Гра працює на двох телефонах (Chrome, портрет) через ноутбук у тій самій Wi-Fi. Усе, що ви бачите, намальовано кодом (крім необов'язкової колоди гравюр із суспільного надбання); ніякого звуку, чату чи акаунтів.

## Як запустити (Windows)

1. Відкрийте PowerShell і перейдіть у теку з грою:
   ```
   cd $HOME\YearPercentageBot
   git pull
   cd seance
   npm ci
   npm run lan
   ```
   (`npm run lan` сам збирає гру й запускає ноутбук-хаб.)
2. У вікні з'являться адреса на кшталт `http://192.168.0.12:5281/`, QR-код і код гри `1111`.
3. Якщо телефони не бачать сторінки: дозвольте Node у брандмауері Windows і переконайтеся, що роутер не ізолює Wi-Fi-клієнтів (AP isolation). Не закривайте вікно, поки граєте.

## Як приєднатися

- Перший гравець відкриває адресу на телефоні, вводить ім'я й тисне **«Нова гра на двох»**.
- Другий відкриває ту саму адресу й тисне на гру у списку (або вводить код). Гра починається сама.
- Якщо зв'язок урвався, нічого страшного: сторінка повертається до тієї самої гри. Ноутбук можна навіть перезапустити, гра збережеться.

## Правила за десять рядків

1. Ночі п'ять спогадів. Шість світлин лежать на столі, справжня лише одна, і знає її тільки Мовчун.
2. Мовчун складає сон: що сниться, якої барви і в якому ладі. Шматочки випадкові, тож точного сну майже ніколи не вийде. Шукайте схоже.
3. Сон забирає одну поділку свічки. Поділок десять.
4. Сновида дивиться на сни й обирає світлину. Влучив: наступний спогад. Ні: світлина перевертається, і Мовчун насилає ще один сон про той самий спогад.
5. Двічі за ніч Мовчун може влаштувати **протяг**: усі шматочки заміняються новими, свічка не тане.
6. Сновида може придивлятися до світлини (Мовчун бачить маленьке око) і не обирати.
7. Говорити про сон і показувати пальцем не можна. Зітхати можна.
8. П'ять спогадів, поки горить свічка: ніч ваша. Що більше свічки лишилось, то більше зірок (до трьох).
9. Свічка згасла раніше: програш, але Мовчун усе одно щось скаже наприкінці.
10. Після гри міняєтесь ролями.

## Режими

- **Удвох, кожен на своєму телефоні:** основний режим.
- **Сам на сам із Мовчуном:** комп'ютер складає сни, а ви вгадуєте. Є два Мовчуни: уважний (насилає найясніший сон) і химерний (любить заплутати).
- **Удвох на одному телефоні:** телефон передаєте з рук у руки; завісу «Передай телефон» не пропускайте, бо за нею ховається справжній спогад.
- **Сни: малюнки або гравюри:** на головній можна обрати, з чого сни. «Малюнки» складаються з шматочків, «гравюри» — це справжні старі гравюри (Редон, Доре, Гранвіль, Геккель та інші), які Мовчун підфарбовує однією з барв. Вибір робить той, хто створює гру. Подяки авторам: у «Як грати» → «Про гравюри», `docs/CREDITS.md`.
- **Сонник:** сторінка `?gallery` (кнопка на головній) показує всі шматочки, з яких складаються сни.

## Develop (English)

Stack: React 18, zustand, Vite, a Node WebSocket hub (`server/`), Playwright for e2e. Memories, the procedural dreams and every tile are procedural SVG (`src/art/`); the optional «Гравюри» deck is public-domain engravings from Wikimedia Commons (`public/deck/`, `src/content/engravings.json`, `docs/CREDITS.md`, rebuilt by `scripts/curate.ts`); the engine (`src/engine/`) is pure and shared by the hub and the local (solo / hot seat) session.

```
npm ci
npm run typecheck && npm test && npm run build
npm run hub            # hub only (no static files), port 5281
npm run lan            # build + hub serving dist/, prints URLs, QR and the room code
npm run dev            # vite on 5283, proxies /ws to the hub on 5281
npm run test:e2e       # Playwright: E2E_PORT (default 4285); E2E_CHROME=/path/to/chrome if the bundled browser is missing
npm run sim            # the hint checker and balance simulation (docs/BALANCE.md)
npm run sheet          # contact sheet of the painter's cards (docs/art/)
NODE_USE_ENV_PROXY=1 npx tsx scripts/curate.ts search|shortlist|fetch|build   # the engravings: see the header of the script
```

- URL switches: `?debug` installs `window.__seance` (state, view, send, auto, autoPlay, ui, reveal.skip, net.cut), `?solo=kind|sly`, `?hotseat`, `?seed=N`, `?botdelay=ms` (local games), `?gallery`, `?room=CODE`.
- Layout: `src/game/` session host, debug API, reveal, finale, toasts; `src/ui/game/` the night; `src/ui/screens/` title, lobby, result, finale, how-to, gallery; `docs/PLAN.md` is the full spec, `docs/DEVIATIONS.md` what differs from it.
- Screenshots at 360 x 640 are in `docs/screens/`.
