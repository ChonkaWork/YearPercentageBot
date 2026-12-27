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
