# Тринадцятий удар

Кооперативний детектив крізь час для двох. Одне з вас у ночі 1936 року, в кабінеті аптекаря, друге у музеї 2026-го, де зберігся той самий камінний годинник. Між вами дев'яносто років і один годинник: що Ніч зробить із ним, те Архів побачить у себе. Справа одна, триває близько пів години (до сорока хвилин). Грають двоє на двох телефонах в одній Wi-Fi, а ноутбук працює вузлом (хабом).

## Як запустити (Windows)

1. Потрібен Node.js 22 або новіший.
2. У PowerShell із кореня репозиторію: `cd $HOME\YearPercentageBot`, `git pull`, `npm run lan` (запускає всі ігри й показує меню вибору, оберіть «Тринадцятий удар»). Лише цю гру: `cd timecase`, `npm ci`, `npm run lan`.
3. Ноутбук покаже адресу на кшталт `http://192.168.0.12:5271/` і QR-код. Не закривайте вікно, поки граєте.
4. Якщо сторінка не відкривається: дозвольте Node у брандмауері й перевірте, що роутер не ізолює Wi-Fi-клієнтів.

## Як приєднатися

Перший гравець відкриває адресу, вводить ім'я й тисне «Створити гру»: з'являється код (першій грі дістається `1111`). Другий відкриває ту саму адресу й тисне на гру у списку або вводить код. Коли сіла друга людина, обоє бачать «Справу»: вступ, свій час і правила. Хто з ким у яких часах, можна поміняти кнопкою, доки ніхто не натиснув «До справи!». Гра починається, коли натиснули обоє.

Якщо зв'язок зник, гра чекає, а після повернення все на місці. Сторінку можна перезавантажити, навіть ноутбук можна перезапустити: гра збережена.

## Двоє гравців, два часи

- **Ніч 1936** (тепле лампове світло). Ти в кабінеті, де все відбувається. Ти можеш оглядати, переставляти, ховати й переводити стрілки годинника. Чого не можеш, то знати, що буде потім.
- **Архів 2026** (холодне музейне світло). Ти розбираєш фонди й знаєш, що було потім: що вціліло з паперів, що кажуть лабораторія й картотека. Годинник перед тобою той самий, але у твоєму часі його не зрушити.

Годинник зв'язує вас. Спершу перевірте зв'язок: Архів називає будь-яку годину, Ніч переводить на неї стрілки, і Архів бачить, як стрілки в музеї повертаються самі. Далі кожен робить те, що може у своєму часі, і розповідає напарникові, що бачить. Телефони ніколи не показують знахідок напарника: єдиний спільний аркуш це записник, куди кожен сам вирішує щось записати.

Унизу чотири вкладки: «Місце» (кімната, що оглянути), «Годинник» (його можна крутити, наближати й торкатися частин), «Папери» (усе, що вже оглянуто) і «Записник» (спільний: підозрювані, записане обома, підказки). Крапка на вкладці означає, що там щось змінилося, поки ти був деінде. Коли в іншому часі щось змінюється, угорі з'являється сповіщення.

Таймера немає, ніхто не програє. Підказки, хибні спроби й зайві аналізи коштують балів, але не гри. Наприкінці ви разом відповідаєте на п'ять запитань, підтверджуєте, і бачите справжню історію та чого не побачили. Вдруге розгадка вже не буде таємницею, але зіграти ще раз, помінявшись часами, можна.

## Один пристрій

Для перевірки чи гри вдвох на одному телефоні: відкрийте адресу з `?solo` (наприклад `http://192.168.0.12:5271/?solo`) або з `?debug` і натисніть «Один пристрій (перевірка)». Смужка над вкладками перемикає, чий час зараз на екрані. Один з вас може пройти всю справу сам, але справжня гра це розмова.

## For developers

```
npm ci
npm run dev          # vite on 5273 (proxy /ws -> hub 5271); pass --port 5375 to move it
npm run hub          # the hub only (tsx server/hub.ts --no-static)
npm run lan          # build + hub serving dist/ on 5271
npm run check        # node scripts/check-case.mjs: the case validator and reference solver, prints "case OK"
npm run typecheck && npm test && npm run build
npm run test:e2e     # Playwright; E2E_PORT (default 4275) is the hub port, E2E_PORT_RESTART (4376) and E2E_PORT_RESTART2 (4379) belong to the restart tests
```

- Ports: hub 5271, vite dev 5273, preview 4273, e2e 4275 (+4376, 4379). Run the e2e suite with `E2E_CHROME=/usr/bin/google-chrome` if Playwright's own Chromium is missing (do not run `playwright install` here).
- Layout: the hub and the engine are pure TypeScript (`server/`, `src/engine/`); the hub holds the whole case and sends every phone a redacted `GameView` (`src/engine/view.ts`). `src/content/case.json` and `src/content/uk.ts` are the content; no text lives in the UI code. See `docs/PLAN.md` and `docs/DEVIATIONS.md`.
- The shell (this stream): `src/ui/screens/*` (title, lobby, brief, game frame, final, result), `src/ui/game/*` (header, tab bar, sync card, notebook, solo strip), `src/game/toasts.ts` (pure: toasts and tab dots from two consecutive snapshots plus `note` frames; installed through `snapshotHooks`), `src/styles/shell.css`. The side palettes switch with `data-side` on `<html>` while playing.
- URL flags: `?debug` installs `window.__timecase` (state, view, send, step, solve, ui.*, clock.*, local.*, net.cut); `?solo` starts one device with both seats; `?flat` forces the flat clock; `?room=1111` prefills the code; `?gfx=low` caps the pixel ratio.
- Specs in `e2e/`: happy, effects, hints, reconnect (net.cut, reload, hub restart), solo, layout (`@small` 360x640, `@portrait` Pixel 7), screens (screenshots, only with `SHOTS=<dir>`), plus the step 0 smoke and the stream specs of the clock and the papers.
