# Велика планірка

Гра для двох на двох телефонах у домашній Wi-Fi, за мотивами «Офісу» (The Office, US). Дві філії паперової компанії наймають працівників потай і водночас, а потім офіси б'ються у конференц-залі самі. Партія триває 20-30 хвилин. Лише для дому.

## Як запустити

1. На ноутбуці (Windows): `cd $HOME\YearPercentageBot`, `git pull`.
2. `cd office`, потім `npm ci` (один раз) і `npm run lan`.
3. У терміналі з'явиться QR-код і адреса на кшталт `http://192.168.1.20:5221/`. Обидва телефони мають бути в тій самій Wi-Fi.
4. Відкрийте адресу на обох телефонах. Не закривайте вікно терміналу, поки граєте. Зупинити: Ctrl+C.

Усі ігри разом запускає `npm run lan` у корені репозиторію.

## Два режими

- **Вдвох.** Обоє тиснете «Грати вдвох» і заходите в кімнату `1111`. Далі кожен обирає філію й тисне «Почати». Якщо розірвалося з'єднання, партія чекає: просто відкрийте сторінку знову.
- **Проти бота.** «Проти бота» не потребує ні хаба, ні другого телефона: гра йде просто в браузері. Три рівні: «Стажер» (для першої партії), «Помічник менеджера», «Регіональний менеджер» (грає добре). Партію можна покинути й продовжити пізніше: вона зберігається в телефоні.

## Правила за десять рядків

1. У кожної філії бюджет 40. Хто його втратив, той програв.
2. Раунд: найм (обоє водночас, потай), потім планірка (працівники б'ються самі).
3. На початку раунду ти дістаєш монети (2, 2, 3, 3, 4, 4, далі по 5) і 5 карток зі своєї колоди. Монети не переносяться.
4. Працівник коштує 3 монети й сідає за один із семи столів. Порядок важливий: б'ють зліва направо.
5. «Оновити» (1 монета) міняє ринок, «Притримати» лишає його на наступний раунд.
6. «Поверх вище» відкриває сильніших працівників; ціна падає щораунду.
7. Картки з «Канцелярії» йдуть у колоду. Спам викидай у шредері (раз на раунд, 1 монета).
8. Три однакові працівники стають «Працівником місяця» (подвійні сили) і дають премію: одного з трьох працівників вище поверхом.
9. Хто лишився без людей на планірці, програє її й втрачає бюджет: поверх переможця плюс поверхи тих, хто в нього встояв. Із 9-го раунду додається тиск кварталу.
10. Після 14-го раунду перемагає той, у кого більший бюджет. Повний опис є в грі: кнопка «Як грати».

---

## Dev notes (English)

Stack: React 18, Vite 5, TypeScript 5.6, vitest 2, `ws` for the hub, Playwright for e2e. The plan is `docs/PLAN.md`; balance numbers are `docs/BALANCE.md`; any departure from the plan is logged in `docs/DEVIATIONS.md`.

```
npm run dev         # vite on :5223, /ws proxied to the hub on :5221
npm run hub         # hub only (no static files)
npm run lan         # build, then hub + dist on :5221
npm test            # unit tests (engine, content, bots, battle script, local session, hub)
npm run typecheck && npm run build
npm run sim         # balance sim, ~8 min; `npx tsx scripts/balance.ts 300` for a quick look
npm run cards       # regenerates docs/CARDS.md from src/content/cards.json
npm run test:e2e    # Playwright (E2E_PORT, default 4225); browsers are not installed by this repo
```

Layout:

- `src/shared`: the contract (`types.ts`, `constants.ts`, `wire.ts`, the `Session` interface, the seeded RNG).
- `src/content`: `cards.json` (data only), the typed loader, and every UI string in `uk.ts`.
- `src/engine`: `engine.ts` (pure rules: `newGame`, `applyIntent`, `applyIntentMut`), `battle.ts` (the seeded combat resolver and its log), `view.ts` (`viewFor`, the per-seat redaction), `testkit.ts` (test helpers, not imported by the app).
- `src/ai/bots.ts`: `botStep(view, level)`, one intent per call, from the bot's own view only.
- `src/game/battleScript.ts`: `battleScript(record)` groups the log into animation beats; `applyEvent` replays one event onto both rows.
- `src/session/localSession.ts`: `createLocalSession(opts)` implements `Session` for solo play (`localStorage` key `office.local`). Options: `level`, `seed`, `storage`, `readyMs` (0 = the bot readies at once), `setTimeout`/`clearTimeout` for tests. `readSavedLocal()` tells the title screen whether there is a game to resume.

Rules of the road: the engine has no clock and no randomness outside its seeded generators; the card set, the rules, the bot weights and the UI copy are not changed by feature work (fix a bug with a test and a line in `docs/DEVIATIONS.md`, then re-run `npm run sim` and compare with `docs/BALANCE.md`).
