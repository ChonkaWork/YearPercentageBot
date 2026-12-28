# Deviations from PLAN.md

## Step 0 (scaffold)

No bug was found in the given files.

**Left out on purpose**
- The launcher line (10, 12 «Step 0»: `hub/launch.mjs`, `hub/index.html`) is not added: the game stays out of the family's launcher until it is finished. Start it with `npm run lan` in `museum/`. So «`node hub/launch.mjs --only museum` lists the game» is not met yet.

**Added to what the plan says**
- **Campaign (7.3):** a room also takes the hub's campaign whenever it comes back to its setup (`stop`, `again`). Else a room that was playing while another one won would not see the new night.
- **One phone (8.1):** `send({t:'ready'})` and `send({t:'start'})` without `as` speak for both seats, so a screen sends each once (never a second time `as` the other: that is refused with `bad_phase`). With `as` they speak for that seat only.
- **Local session:** besides `Session` it has `botWants()` (the card the partner waits for, mirrored into the store as `botWants`) and `load(state)` (debug `scene`). `shared/session.ts` is unchanged.
- **Partner (8.2):** with `botDelay: 0` it neither waits for a card nor pauses before a toss (options `helpMs`, `tossDelay`). While held it also does not answer `ready` or `start`. A UI that holds it must not hold it over the setup or the intro for good.
- **Local save:** `museum.local` may carry `open: true` (`?night=`, debug `scene`): then a win does not write `museum.campaign`.
- **Debug API:** `bot.next()` and `auto()` give the bot's toss on the partner's turn; `autoPlay()` leaves tosses out. `send` and `autoPlay` pace themselves under the hub's rate limit.
- **Store:** besides the fields of the two marked blocks there are shared ones: `help`, `hints`, `hintsForced`, `botWants`. The partner is held while `queue` is not empty or `tip`, `sheet` or `help` is set.
- `server/campaign.ts` holds the campaign file (the plan lists no module for it); `src/game/resultControl.ts` and `toasts.ts` exist as small stand-ins for WS-B, because `App.tsx` and `main.tsx` call them.

## WS-B (title, lobby, setup, intro, help, result, toasts)

No bug was found in the given files.

**Differences from the plan**
- **Toasts (8.4)** stand at the top LEFT, over the clock and the turn chip of the table's top bar, not under it: under the bar are the hall buttons, and a toast must not cover buttons. Log and help (right) stay free. On the result they stand in a slot under the buttons.
- **«Твій хід» has no toast (8.4):** it lay over the chip that says the same. The chip hops when it turns (not with reduced motion) and the phone still buzzes.
- **A toast that was on the screen never comes back:** if a playback starts while it is shown, it is dropped, not repeated.
- **Connection banner (4.9):** a small notice in the same top left corner; the screens around the table move down under it (`body.net-down`). Setup and intro buttons other than «leave» are disabled while the link is down; disabling the table is the table's part.
- **Night 3 intro and help** add the line «Хист: …» of my own caretaker under the idea: the idea text alone does not say what it does.
- **The examples (4.4)** have one sentence under the picture about the frame on the screen, built by `stepText` and friends, so it is the sentence the game will say later. Night 2 shows three card backs as the partner's hand.
- **Setup:** «Вийти з гри» is at the end of the page, not pinned. In the lobby the address of the hub is shown under the text.
- **Result:** the button row is pinned, with the toast slot under it; the end of the page fades under it until scrolled.
- `ui/common/Toasts.tsx` and `ConnectionBanner.tsx` were changed for the above; `toasts.ts` exports `noteMySetupChange` so that a phone is not told about its own change of night or level.

**Noted for the others**
- `engine/testkit.ts` `scene()` leaves `startedAt` 0, so a night won from a scene says it took millions of minutes (only under `?debug`).

## WS-A (the table)

**Different from the plan, on purpose**
- **The hint line answers, not a toast (5.1, 5.3).** Every «why nothing happened» (`UK.why.*`, `UK.errors.*`) stands for 2.6 s in the hint line, on cream with a small shake. A toast lies over the meters or the cards, and while anything plays toasts are held back, so `why.wait` could never be seen. Toasts that others push stand over the top bar while the table is up (`table.css`), not under it: there are the meters.
- **The gold button is always the one the hint line means (3.3).** «Зіграти все» or «Завершити хід» is gold only when it is the next thing to do. Buttons that cannot do anything now use `aria-disabled`, not `disabled`, because a tap on them says why.
- **A card with a hall or «або» is tossed by the tap on the hall or the half**, as in my own turn; «Підкинути» is only needed for a card without a choice.
- **`endWarn` follows the guide:** it warns exactly while `guideFor` still has something to do, so that hint and warning never contradict each other.
- **Tip `risk` (3.4)** comes for a hall with three or fewer places left only when that hall can grow next turn: the text explains the red places, so there must be some.
- **Tips `pep` and `knack`** point at the bulbs or the portrait on the danger stage while it is up, because it covers the portraits.
- **Times (6):** the partner's moves are slower than in the table (`play`, `calm` 600, `buy` 800, `toss` 1100, `aide`, `knack` 1000), my own about half as long. A turn that begins with a gift gets the stage too, so that a counter that is not at zero has a reason.
- **Six cards and more** are a little narrower as well as overlapping; the text keeps to the visible strip.
- **The back gesture** puts a chosen card down, else it opens the help.
- **One phone:** the whole toss happens in the sheet «Карта від напарника» (`mate-card-<u>`, `mate-half-<n>`, `mate-hall-<hall>`, `mate-toss`). The table shows «Перша зміна» and «Друга зміна», not «Ти».
- **While I choose a card to toss, the local partner waits.** `busy` in `sessionHost.ts` does not know `chosen`, so `playbackControl.ts` holds the session itself.
- `ExhibitCard.tsx` and the five sheet files of step 0 are now parts of `Halls.tsx` and `Sheets.tsx`. The store block «WS-A» has more fields: `beat`, `omen`, `lostWaits`, `passTo`, `note`, `mateSays`.

**Found in files of others, not changed**
- `src/ui/common/Sheet.tsx`, `useBackClose`: `history.back()` is asynchronous. When the last open thing closes and another opens before the pop has arrived, the two cross, and the next close leaves the page. The table avoids it by keeping its entry a little longer than itself (`Playback.tsx`); a sheet that closes and reopens at once elsewhere could still meet it.
- `src/game/debugApi.ts`, `autoPlay('end')`: it returns while the last turn still plays, and a lost night then waits for `btn-see` (6). One more `debugHooks.playSkip()` before `return n` shows the result; until then a test calls `play.skip()` after `autoPlay()`.
- `e2e/step0.spec.ts`: three tests were written for a table without a playback and fail now. `?bot` compares the view before and after a reload while the museum's steps still play: the reload drops them, and with `botdelay=0` the partner moves at once (`play.skip()` and a wait for my own turn before the comparison). Then `?bot` and `?hotseat` expect the result right after `autoPlay()` (see above; with seed 5 both nights are lost). The third expects the partner's first move within 8 s; it comes after the danger phase, 11.5 s in the first two phases of a device.

**For the other screens and the tests**
- All styles are global. The classes of the table are its own (`src/ui/table/css.test.ts` compares them with every other style sheet); what can be tapped next has the class `t-glow`, and `faint` when it is not the best one.
- Playwright takes `aria-disabled` for disabled: `click()` on such a button waits. Use `click({ force: true })` to see its answer in the hint line.
- **A full hand on a small phone:** a word that is wider than the visible strip («бадьорість», «бутерброда») makes its line smaller. With eight cards at 360 px the strip is 42 px: the words go to 1 px from its edges and may be as small as 6.8 px, and the part of a card that a finger can hit is 42 px, not 44.
