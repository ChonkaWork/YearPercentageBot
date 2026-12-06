# «Мовчун з горища» — build plan

A co-operative game of wordless hints for two phones and one laptop hub. A polite ghost who cannot speak lives in the attic. One player is the ghost («Мовчун») and composes strange dreams out of three fragments; the other («Сновида») looks at the dreams and works out which of six old photographs the ghost means. Five memories, one candle, about 20 minutes. The roles swap every game.

The genre is "one player hints with pictures, the other guesses". **Everything else is our own**: the name, the attic, the dreams composed from fragments, the candle, the photographs, every picture (all procedural), the numbers. Nothing is taken from any published game: no names, no art, no card lists, no staged "who / where / with what" structure, no vote tokens. Builders must not "fix" the design towards one.

Already in the repo (written and tested with this plan, treat as given):

| File | What |
|---|---|
| `src/shared/types.ts` | the contract: fragments, `VisionSpec`, `MemorySpec`, `Rules`, `GameState`, `Intent`, `GameView`, `Result` |
| `src/shared/wire.ts`, `session.ts`, `constants.ts`, `rng.ts` | wire frames, the `Session` interface, port and storage keys, the seeded generator |
| `src/content/features.ts` | `RULES`, the 24 motifs, 8 palettes and 8 manners with their tags, the likeness numbers. Tuned; see `docs/BALANCE.md` |
| `src/content/uk.ts` | every UI string, the how-to, fragment names, `fmt`, `plural`, `errorText`, `dreamCaption`, hub banner lines |
| `src/engine/ids.ts` | card ids: `visionId`, `memoryId`, `parseVision`, `parseMemory`, `vision`, `memory` |
| `src/engine/match.ts` | likeness of fragments, `score`, `margin`, `handQuality` |
| `src/engine/deal.ts` | `dealSpread`, `dealHand`: the spread and the tuned hand |
| `src/engine/engine.ts` | `newGame`, `applyIntent`, `legalIntents`, `resultOf`, `nextVisionSeed` |
| `src/engine/view.ts` | `viewFor`: hides the target, the hand and the next seed from the medium |
| `src/ai/ghostBot.ts` | `chooseDream(view, level, rnd)`: the solo ghost |
| `src/ai/mediumBot.ts` | `choosePick(view, reader, rnd)`: a model of a human medium, for the sim and `autoPlay` only |
| `src/art/palette.ts`, `motifs.ts`, `render.ts` | **the painter**: `visionSvg(id)`, `memorySvg(id)`, `memoryBackSvg()`, the three tile functions, `arrange`. Pure strings, no React |
| `src/engine/engine.test.ts`, `src/art/render.test.ts`, `src/content/uk.test.ts` | 33 reference tests (extend, do not delete) |
| `scripts/balance.ts`, `scripts/sheet.ts` | the hint checker + balance sim (`npm run sim`), the contact sheet (`npm run sheet`) |
| `docs/art/*.{png,jpg}` | what the painter produces today: the motifs, 64 dreams, four dealt spreads |
| `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `.gitignore` | project setup with the right ports |

Templates to copy from (never import across packages): **`pysanky/`** for the hub, rooms, store, sessions, platform, shell, e2e helpers; `quilt/` is the same family. Where this plan says "as pysanky", copy the file and change only what is listed.

Builders do not change `features.ts`, `uk.ts`, `types.ts`, `wire.ts`, `match.ts`, `deal.ts`, the motif paths or the palettes. If something there looks wrong, write it in `docs/DEVIATIONS.md` and carry on.

---

## 1. Pillars

1. **Not a word.** The medium never sees a word about a dream: no captions, no fragment names, no tags. Dreams and memories carry only generic aria-labels («Сон 2», «Спогад 4»). The ghost sees fragment names, because the ghost is building.
2. **The ghost builds the dream.** Three taps: what, which colour, in what manner. The fragments are random, so the exact dream is almost never available: the ghost looks for the nearest thing. This is the twist and the whole game.
3. **A fair deal, never a free one.** The dealer guarantees a hand with a real hint in it and removes hands that would solve the round by themselves (section 8.4, `docs/BALANCE.md`).
4. **Two minutes to learn.** One screen each. The ghost: target, six photographs, three rows of tiles, one button. The medium: dreams, six photographs, one button.
5. **Cards are the show.** Big, procedural, tap to enlarge. Dreams glow in the dark; memories are faded photographs. They can never be mixed up.
6. **Cosy, a little eerie, funny.** The ghost sighs, a spoon falls in the attic, and at the end he finally says one sentence.

## 2. Rules (exact)

All numbers live in `RULES` (`src/content/features.ts`).

### 2.1 Things
- **Fragments**: 24 things («що»), 8 colours («барва»), 8 manners («лад»). Lists in 8.2.
- **A dream** («сон») = one thing + one colour + one manner, painted as a night card.
- **A memory** («спогад») = a photograph with five features: a big thing arranged in a manner, a small thing on the ground, the colour of the sky and the big thing, the colour of the ground and the small thing.
- **The candle**: 10 notches.
- **Drafts** («протяг»): 2 per game.

### 2.2 A game («ніч»)
1. Roles: in the first game of a room the seed decides who is the ghost (`(seed + game) % 2`); in every rematch the roles swap.
2. The game is **5 memories**, one after another. For each one the engine deals **6 memory cards** in a 3 x 2 spread (the same order on both phones) and secretly picks one as the target. Only the ghost sees which.
3. The ghost gets a **hand**: 4 things, 3 colours, 3 manners (no duplicates in a row).
4. **Phase `dream`** (the ghost acts): the ghost picks one fragment from each row and sends the dream. It costs **one notch**. The three fragments are used up. Instead of sending, the ghost may first call a **draft** (if any are left): the whole hand is replaced; no notch is burnt; then the ghost still has to send.
5. **Phase `guess`** (the medium acts): the medium sees all dreams sent for this memory and picks one card that is still face up. Before picking, the medium may point at a card («придивляюся»): the ghost sees that as a small eye on the card. It is free and can be changed any number of times.
6. **Right**: the memory is found. If it was the fifth, the game is **won**. If the candle is at 0, the game is **lost** (nothing left to dream the next one with). Otherwise the next memory: a new spread, a new target, a **completely new hand**.
7. **Wrong**: the card is turned face down for good. If the candle is at 0, the game is **lost**. Otherwise back to `dream` for the same memory: the hand is refilled to 4 / 3 / 3 (the unused fragments stay) and the ghost sends one more dream. Dreams for one memory accumulate on the medium's screen.
8. No clock. The candle is the only limit. (After 60 s of the ghost thinking the medium's screen shows `mediumWaitingLong`; nothing else happens.)
9. Talking about the dream is forbidden, pointing too. Sighing is allowed. The game cannot enforce this and does not try.

### 2.3 End and score
- **Won**: all 5 memories found. Stars by notches left: **4 or more: 3 stars; 2-3: 2 stars; 0-1: 1 star** (`RULES.stars3`, `stars2`).
- **Lost**: the candle went out. 0 stars; the result says how many memories were found.
- `Result.words` (0..3) picks one of four lines the ghost "finally says" for that star count (`UK.lastWords[stars][words]`).
- **Rematch**: both tap «Ще одну ніч» → a new game in the same room, `game + 1`, roles swapped, a new deal.

### 2.4 Why these numbers (details in `docs/BALANCE.md`)
- 5 memories x about 1.5 dreams = 7-8 dreams a game; a dream takes the ghost about a minute and the medium less: 15-20 minutes.
- Candle 10: a careful pair wins almost always, with three stars in a quarter to a third of the games; a careless pair loses one game in six; guessing at random wins 3%.
- 6 cards from 3 colours x 3 manners: every colour and every manner appears on exactly two cards, so one matching fragment never settles it.
- A fresh hand per memory keeps bad luck from carrying over; the two drafts are the ghost's safety valve.

## 3. Screens and flows

Phone first: 360 x 640 CSS px, portrait, no horizontal scroll anywhere; the two game screens fit **360 x 560 without vertical scroll**. Side padding 12 px, content width 336 px. Every tappable thing is at least 44 x 44. All text from `uk.ts`. Test ids in `monospace`.

Flow: Title → (create | join | solo | hot seat) → Lobby (online only, until the second seat is taken) → Game → Result → again or Title. URL switches: `?debug`, `?solo=kind|sly`, `?hotseat`, `?seed=N` (local games), `?gallery`.

### 3.1 Title (`title-screen`)
As pysanky's title, restyled (section 10). Order top to bottom: the title art (an attic window with a candle and the silhouette of a sheet-ghost peeking in, CSS/SVG, about 150 px tall, built from the given motif paths `window`, `candle`, `moon`), `appTitle`, `appSubtitle`, `titleTagline`, the name field (`name-input`), `btn-create`, the open rooms list (`room-<code>`) or `noOpenRooms`, `code-input` + `btn-join`, `btn-resume` (only when a save exists), then the block `soloTitle` + `soloNote` with `btn-solo-kind`, `btn-solo-sly`, then `btn-hotseat`, `btn-howto`, `btn-gallery`, and `howItWorks`. The page scrolls vertically.

### 3.2 Lobby (`lobby-screen`)
As pysanky: `lobbyTitle`, the big code (`lobbyCode`), `lobbyWaiting`, the two seats (`seatYou`, `seatEmpty`), `lobbyRoles`, `btn-leave`. The game starts by itself when the second player sits down.

### 3.3 Role card (`role-card`)
A full-screen overlay at the start of every game (when `view.seq` is the first `spread` event of the game and this device has not shown it for this game: `sessionStorage` `seance.role.<code|local>.<game>`): `roleCardGhost` + `roleCardGhostText`, or `roleCardMedium` + `roleCardMediumText`, a big tile-style picture (ghost: a sheet-ghost; medium: the `eye` motif with closed lashes), `btn-role-go` (`roleCardGo`). In hot seat it is skipped (the curtain says who is who).

### 3.4 Game, the ghost (`game-screen`, `data-role="ghost"`)

```
┌──────────────────────────────────────┐ 360
│ ▮▮▮▮▮▮▮░░░ 🕯   ●●○○○  [альбом] [?] │ 44  top-bar: candle, memories, btn-album, btn-help
│ Склади сон                           │ 24  status
│ ┌────────┐ ┌────────┐ ┌────────┐     │
│ │ спогад │ │ спогад │ │★справж.│     │ 118  spread: 3 x 2, cards 84 x 118, gap 8,
│ └────────┘ └────────┘ └────────┘     │      centred. The target has a gold ring
│ ┌────────┐ ┌────────┐ ┌────────┐     │      and the badge ghostTargetBadge.
│ │ ░перев.│ │ спогад │ │спогад 👁│     │ 118  face-down cards show the back; the
│ └────────┘ └────────┘ └────────┘     │      medium's eye sits on a corner.
│ ┌────────┐ Що    [🐟][🗝][☁][🐈]     │ 44
│ │ сон    │ Барва [● ][● ][● ]        │ 44  composer: preview 84 x 118 on the left,
│ │ (прев.)│ Лад   [⋯ ][◯ ][▮ ]        │ 44  three tile rows on the right
│ └────────┘ риба · море · рій         │ 18  caption (dreamCaption)
│ [Протяг 2]        [ Наслати сон ]    │ 52  action-bar: btn-draft, btn-send
└──────────────────────────────────────┘
```
(The emoji above stand for SVG tiles; the app has no emoji.)

- `top-bar`: `candle` (aria `candleAria`), `memories` (five dots: found = filled, current = ring, aria `memoriesAria`), `btn-album`, `btn-help`.
- `status`: `ghostDream` (+ `ghostDreamHint` as a second line only if the height allows, i.e. `innerHeight >= 620`); after a wrong pick `ghostDreamMore`; while the medium guesses `ghostWaiting`.
- `spread`: `memory-<i>` (i = 0..5). The target: `data-target="true"`, a 3 px `--candle` ring, the badge. Face down: `data-out="true"`. The eye: `eye-mark` on `memory-<view.eye>`, with the title `ghostEye`. Tap any card: zoom (3.6).
- `composer`: `preview` (the real card that will be sent, from `view.nextSeed`; empty state: a dashed frame with `previewEmpty`), rows `row-motif`, `row-palette`, `row-manner` with tiles `tile-<id>` (`aria-pressed`), the caption.
- `action-bar`: `btn-draft` («Протяг» with the number left; disabled at 0 and outside `dream`), `btn-send` (`btnSendPick` and disabled until three are chosen; then `btnSend`).
- While the medium guesses, the composer is replaced by the dreams already sent for this memory (`dreams-strip`, as on the medium's screen) and `ghostSilence`; the spread stays, so the ghost watches the eye move.

### 3.5 Game, the medium (`game-screen`, `data-role="medium"`)

```
┌──────────────────────────────────────┐
│ ▮▮▮▮▮▮▮░░░ 🕯   ●●○○○  [альбом] [?] │ 44  top-bar
│ Який спогад справжній?               │ 28  status
│ ┌─────┐ ┌─────┐ ┌─────┐              │
│ │сон 1│ │сон 2│ │сон 3│ новий        │ 96  dreams-strip: thumbs 60 x 84, newest last
│ └─────┘ └─────┘ └─────┘              │     and marked dreamNew; scrolls sideways
│ ┌─────────┐ ┌─────────┐ ┌─────────┐  │
│ │ спогад1 │ │ спогад2 │ │ спогад3 │  │ 148  spread: 3 x 2, cards 106 x 148, gap 8
│ └─────────┘ └─────────┘ └─────────┘  │
│ ┌─────────┐ ┌─────────┐ ┌─────────┐  │
│ │ ░░░░░░░ │ │▣спогад5 │ │ спогад6 │  │ 148  ▣ = chosen (gold ring, lifted 4 px)
│ └─────────┘ └─────────┘ └─────────┘  │
│ [Роздивитися]        [  Це він!  ]   │ 56  action-bar: btn-look, btn-pick
└──────────────────────────────────────┘
```
- `status`: `mediumWaiting` (`mediumWaitingName` online and hot seat; after 60 s `mediumWaitingLong`), `mediumGuess`, `mediumGuessMore` from the second dream of a memory on.
- `dreams-strip`: `dream-<n>` (n from 1), tap = zoom. Empty while the first dream is being composed: a dashed 60 x 84 placeholder with a slow breathing glow.
- `spread`: `memory-<i>`; tap selects (`aria-pressed`), tap again deselects; face-down cards are inert. Selecting sends `eye` (4.3).
- `action-bar`: `btn-look` (`btnLook`, opens the zoom of the selected card; hidden when nothing is selected), `btn-pick` (`btnPickNone` and disabled without a selection; `btnPick` with one). Outside `guess` the bar shows only the status text.

### 3.6 Zoom (`zoom`)
A full-screen dim overlay with one card at `min(336 px, (innerHeight - 140) x 5/7)` wide. Swipe left/right or the side arrows (`zoom-prev`, `zoom-next`, 44 x 44) walk through the cards of the same kind (the six memories, or the dreams of this memory). Tap outside the card or `zoom-close` closes; `zoomHint` under the card. For the medium, zooming a face-up memory during `guess` shows `btn-zoom-pick` (`zoomPick`): it selects that card and closes (it does **not** send the pick). Dreams and memories can also be compared: in the memory zoom a row of 44 x 62 dream thumbs sits under the card.

### 3.7 Hot seat curtain (`curtain`)
An opaque full-screen sheet (the attic at night, no card visible behind it): `curtainToMedium` + `curtainToMediumText` + `btn-curtain` (`curtainToMediumBtn`), or the `ToGhost` set. Under the title: `curtainRole` for both players. Logic in 4.6.

### 3.8 Album (`album-sheet`)
A bottom sheet from `btn-album`, also the body of the result screen: one block per finished memory (`album-<n>`): the found photograph (84 x 118, badge `albumTarget`), the dreams sent for it (60 x 84 each), the wrong picks as small face-up photographs with a cross and `albumWrong`, and the line `albumFound`. During a game it shows only rounds with `found === true` (the current round's target is not in the medium's view anyway); empty: `albumEmpty`.

### 3.9 Result (`result-screen`), phase `done`
After the final reveal (section 11): `resultWon` or `resultLost`; the stars (`stars`, aria `resultStarsAria`) and `resultStarTitles[stars]`; `resultWonText` (`{notches}` = `plural(candleLeft, NOUNS.notch)`; `resultWonTextNone` at 0) or `resultLostText`; `lastWordsTitle` and the line; `resultStats`; the album of all rounds (an unfound memory shows its target with `albumLost`); `btn-again` (`btnAgain` → `btnAgainWait`; `againPartner` when the other one asked; `againNote` with the name of the next ghost; solo: `againNoteSolo`), `btn-title`.

### 3.10 Sheets and others
- How-to (`howto-sheet`): `howTitle`, the eight `how` blocks, `howTip`. Next to block 3 a live example: one memory and one dream from fixed ids (`m-clock-key-ink-honey-ring-1`, `v-moon-sea-ring-1`). Opens by itself on the first visit (`seance.howto`).
- Gallery (`gallery-screen`, `?gallery`, «Сонник»): `galleryTitle`, `galleryText`, all 24 + 8 + 8 tiles with their names, and a random dream that changes on `btn-gallery-random`. No game state.
- Connection banner (`net-banner`), confirm dialog, toasts (`toast`): as pysanky.

## 4. Interactions (exact)

### 4.1 Composing (ghost, `dream`)
UI state `compose: { motif: MotifId | null; palette: PaletteId | null; manner: MannerId | null }` in the store.
- Tap a tile: it becomes the choice of its row (one per row); tap it again: cleared. `haptics.tick()`.
- The preview shows `visionSvg(visionId({ ...compose, seed: view.nextSeed }))` as soon as all three are chosen; with one or two chosen it shows the dashed frame with the chosen tiles' art at 50% opacity.
- `btn-send` → a confirm dialog `sendConfirm` with the preview at 168 x 235 → `{ t: 'send', ... }`. On acceptance `compose` is cleared.
- A new hand (after a draft, a wrong pick or a new memory) clears any choice that is no longer in the hand.
- `btn-draft` → confirm `draftConfirm` → `{ t: 'draft' }` → toast `draftDone`; the tiles flip in (150 ms each, staggered 30 ms).

### 4.2 A dream arrives (medium)
On a `vision` event the new dream opens **by itself** in the zoom, large, with `zoomHint`; the first tap closes it and it lands in the strip (300 ms flight), marked `dreamNew` until the pick. One vibration (30 ms). The candle loses a notch at the same moment on both phones (the notch turns into a wisp of smoke, 600 ms).

### 4.3 The eye
Selecting or deselecting a card on the medium's screen sends `{ t: 'eye', card }`, at most one frame per 250 ms (trailing edge). The ghost's `eye-mark` moves with a 200 ms slide. Nothing is shown to the medium about it. `eye` is cleared by the engine on every pick and every new dream.

### 4.4 The pick and its reveal
`btn-pick` sends `{ t: 'pick', card }` at once (no confirm: the selection was the confirmation). Both phones then play the same staged reveal from the `pick` event (`src/game/reveal.ts`, pure; `revealControl` keeps the **old round on screen** until it ends, because after a right pick the view already holds the next spread):

| At | What |
|---|---|
| 0 ms | input locked; the picked card lifts and grows to 1.08; the other cards dim to 60% |
| 0-900 ms | suspense: the card trembles (2 px, 6 times); the candle flame leans |
| 900 ms, right | a gold ring bursts from the card, the photograph "develops" (CSS `saturate(.5)` → `1.15` → `1`), a double vibration; line: `revealHit[event.seq % 4]`, plus `revealHitFirst` when it was the first dream of this memory; the ghost's phone shows `revealGhostHit` |
| 900 ms, wrong | the card shakes sideways (3 times, 6 px) and flips to its back (rotateY, 400 ms), one long vibration; line: `revealMiss[event.seq % 4]`; the ghost's phone shows `revealGhostMiss` |
| 2400 ms | right: the six cards slide out to the left; the found photograph flies to `btn-album`; a `spread` event follows: the new six deal in one by one (80 ms apart), the dreams strip empties. Wrong: the dimming lifts |
| ~3200 ms | input unlocked |

A tap anywhere skips to the end state. Under `prefers-reduced-motion`: no movement; the text line and the end state appear after a 300 ms cross-fade.

### 4.5 Candle (`src/ui/game/Candle.tsx`)
A lying candle, 10 notches as segments of wax (`candle-notch-<i>`), a flame at the burning end (CSS flicker, off under reduced motion), burnt notches as a thin dark wick. `candle <= 2`: the flame pulses and the status shows `candleLow` once (toast); `candle === 0` while guessing: `candleLast`.

### 4.6 Hot seat
One phone, `mode: 'hotseat'`. The local session **never changes `seat` by itself**. The screen shows the view of `snapshot.seat`. The curtain is shown whenever `view.phase !== 'done' && !view.yourTurn` and no reveal is playing; its button calls `session.setSeat(other seat)`.
- After `send` the ghost's own view has `yourTurn === false`, so the curtain covers the ghost's screen in the same render: the target is never visible to the next holder.
- The pick's reveal plays on the medium's view (which holds no secret), **then** the curtain `ToGhost` appears.
- The ghost's screen appears only after `btn-curtain` on the `ToGhost` curtain.
- A new game after `again` needs nothing special: if the holder is now the medium, the curtain appears.
- One tap on `btn-again` restarts (the session votes for both seats).
The eye is not shown in hot seat.

### 4.7 Solo
`mode: 'solo'`: the human is seat 0 and always the medium; seat 1 is the ghost bot (`UK.botName`). See 9.

## 5. State model and engine

Given: `src/engine/engine.ts`, pure and deterministic.

```ts
newGame(rules, seed, { now, game?, ghost? }): GameState
applyIntent(rules, state, seat, intent, now): IntentOutcome     // never mutates `state`
legalIntents(state, seat): Intent[]                              // without `eye`
resultOf(rules, state): Result | null
nextVisionSeed(state): number
viewFor(rules, state, seat): GameView                            // src/engine/view.ts
```

### 5.1 State (`GameState`, see `types.ts`)
`rounds` holds every memory so far, the current one last. `hand` is the ghost's. `draws` counts random draws: the n-th draw uses `drawRng(seed, game, n)`, so a saved game continues with the same future, and no generator state is stored. `events` is the log for reveals (newest 60).

### 5.2 Intents and errors, checked in this order

| Intent | Who, when | Errors (first that applies) | Effect |
|---|---|---|---|
| `again` | anyone, `done` | `bad_phase` | sets the vote; both → `newGame(rules, seed, { game + 1, ghost: other })` |
| `send` | ghost, `dream` | `not_your_role`, `bad_phase`, `not_in_hand` | dream id with `nextVisionSeed`, three fragments leave the hand, `candle - 1`, `guess`, `eye = null`, event `vision` |
| `draft` | ghost, `dream` | `not_your_role`, `bad_phase`, `no_drafts` | `drafts - 1`, a new tuned hand, event `draft` |
| `eye` | medium, `guess` | `not_your_role`, `bad_phase`, `no_card` | `eye = card` (no event, `seq` unchanged) |
| `pick` | medium, `guess` | `not_your_role`, `bad_phase`, `no_card` | event `pick`; right: `found`, then won / lost (candle 0) / next round with event `spread`; wrong: `out.push`, then lost (candle 0) / refill and `dream` |

### 5.3 Views and redaction (`viewFor`)
The medium's view differs from the state in exactly this:
- `rounds[i].target` is `null` unless that round is found or the game is done;
- `hand` is `null` (the hand is dealt with the target in mind, so it would leak);
- `nextSeed` is `null`.
The ghost's view: everything; `hand` is `null` only in `done`. Both get the same `cards` order, `eye`, `events`, `candle`, `drafts`. Card ids carry no information about being the target (the target index is drawn after the spread is shuffled). `engine.test.ts` checks the redaction along 60 random games; the hub tests check it on real frames (12.2).

## 6. Wire protocol

`src/shared/wire.ts` (given): identical to pysanky except `app: 'seance-hub'`. JSON text frames over WebSocket at `/ws`; `C2S`: `hello`, `create`, `join`, `rejoin`, `intent`, `leave`, `pong`; `S2C`: `welcome`, `rooms`, `seated`, `state`, `rejected`, `ping`.

Room rules: exactly pysanky's `server/rooms.ts`: `create` (the first free room gets the home code `1111`), `join` (the empty seat, or takeover of a disconnected one), the game is created when both seats are filled (`newGame(RULES, seed, { now })`), `intent` → strict `parseIntent` → `applyIntent(RULES, game, seat, intent, now)` → a `state` frame to each seat with **its own** `viewFor`, `leave`, ping/pong, rate limit, idle expiry, max 20 rooms.

`parseIntent` (strict: exact keys per type, anything else → `bad_frame`):
- `send`: `motif` a string in `MOTIF_IDS`, `palette` in `PALETTE_IDS`, `manner` in `MANNER_IDS`;
- `draft`: no other keys;
- `eye`: `card` is `null` or an integer 0..5;
- `pick`: `card` an integer 0..5;
- `again`: `on` boolean.

An accepted `eye` is sent to both seats like any change (the `rev` grows) but is not worth a disk write of its own: it rides on the 200 ms debounce.

## 7. Hub, persistence, reconnect, client

Copy from pysanky and adapt: `server/hub.ts`, `rooms.ts`, `parse.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `qrcode-terminal.d.ts`, `testkit.ts` and their tests.
- Default port **5281** (`HUB_PORT`); the same CLI flags: `--port --host --dist --data --no-static --no-qr --no-save --code --seed`.
- Banner: `BANNER_TITLE`, urls, QR, `BANNER_HELP`, `BANNER_CODE`. `/healthz` → `ok`. Static files from `dist/`.
- Persistence: `.rooms/<CODE>.json`, atomic write, debounced 200 ms, flushed on close: `{ v: 1, code, seats: [{ name, token } | null, ...], game: GameState | null, savedAt }`. On start every valid, fresh file is restored.
- `plausibleGame(rules, g)` in `src/engine/plausible.ts` (shared by the hub store and the local session): `v === 1`; `phase` is one of three; `ghost` is a seat; 1..`memories` rounds; every round has `spread` distinct ids that all pass `parseMemory`, an integer `target` in range, `out` distinct, in range and not containing `target`, every vision passes `parseVision`; every round but the last is `found`; `candle` is an integer and equals `rules.candle` minus the number of visions; `drafts` in 0..`rules.drafts`; the hand rows hold valid ids without duplicates and are not longer than their sizes; `eye` is `null` or a face-up index; `guess` implies at least one vision in the last round; `done` iff `outcome !== null`; `viewFor` does not throw for either seat. Anything else is skipped, never fatal.
- Reconnect: `{ code, token }` in `localStorage` `seance.session`; backoff and `rejoin` as pysanky. A hub restart is the same path. The whole state is saved, so a restored game has the same target, hand and future deals.

### 7.1 Client structure
```
src/main.tsx, src/App.tsx
src/shared/      types.ts, wire.ts, session.ts, constants.ts, rng.ts      (given)
src/content/     features.ts, uk.ts (+ test)                               (given)
src/engine/      ids.ts, match.ts, deal.ts, engine.ts, view.ts (+ test)    (given); plausible.ts (+ test)  step 0
src/ai/          ghostBot.ts, mediumBot.ts                                 (given); ghostBot.test.ts       step 0
src/art/         palette.ts, motifs.ts, render.ts (+ test)                 (given); Cards.tsx              step 0
src/session/     socket.ts, onlineSession.ts, fakeSocket.ts, localSession.ts (+ tests)   step 0
src/state/       store.ts (snapshot + ui state), profile.ts                step 0; WS-A adds its ui state in a marked block
src/game/        sessionHost.ts, debugApi.ts                               step 0
                 reveal.ts, revealControl.ts, compose.ts (+ tests)         WS-A
                 finale.ts, toasts.ts (+ tests)                            WS-B
src/platform/    wakeLock.ts, viewport.ts, useViewport.ts, haptics.ts      step 0 (copied)
src/ui/common/   Sheet.tsx, Toasts.tsx, ConnectionBanner.tsx, Confirm.tsx  step 0 (copied)
src/ui/game/     GameScreen, TopBar, Candle, Spread, MemoryCard, DreamsStrip, Composer, Tile,
                 GhostBar, MediumBar, Zoom, Curtain, RoleCard, AlbumSheet  WS-A
src/ui/screens/  TitleScreen, LobbyScreen, ResultScreen, Finale, HowToSheet, GalleryScreen, TitleArt   WS-B (step 0 leaves bare Title, Lobby, Result)
src/styles/      tokens.css, base.css (step 0), game.css (WS-A), shell.css, finale.css (WS-B)
server/          hub.ts, rooms.ts, parse.ts, store.ts, static.ts, lanInfo.ts, testkit.ts (+ tests)   step 0
e2e/             helpers.ts (step 0), *.spec.ts (WS-B)
```

`src/art/Cards.tsx` (step 0, final): `<VisionCard id label? className? />`, `<MemoryCard id label? back? />`, `<MotifTile id />`, `<PaletteTile id />`, `<MannerTile id />`. Each is a `memo` component that renders a `<span class="card-box">` with `dangerouslySetInnerHTML={{ __html: svg }}`; the SVG string comes from a module-level `Map<string, string>` cache (ids are the keys; cap 400 entries, drop the oldest). Card ids reach the client only from the engine, and `render.ts` builds markup only from parsed ids (a bad id throws), so this is safe; wrap the call in a try and render the card back on a throw. The box has `aspect-ratio: 5 / 7`; the size comes from CSS.

### 7.2 Session
`Snapshot.mode: 'online' | 'solo' | 'hotseat'`. The UI talks only to `Session`.
- `onlineSession.ts`: pysanky's; storage key `seance.session`; `debugCut`.
- `localSession.ts`: `createLocalSession({ mode, level?, seed?, storage?, now?, botDelay? })`. Runs the engine in the browser; saves after every accepted intent except `eye` in `localStorage` `seance.local`: `{ v: 1, mode, level, name, state }`; a save that fails `plausibleGame` is dropped. `leave()` keeps the save; a new local game overwrites it. See 4.6 and 9 for the two modes.

### 7.3 Debug API (`?debug`, `window.__seance`)
```ts
interface SeanceDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;        // resolves on the next snapshot of this client (state or rejection), 3 s timeout
  auto(): Promise<Intent | null>;             // if it is my turn: the ghost sends chooseDream(view, 'kind'), the medium picks choosePick(view, READERS.sharp); returns it
  autoPlay(): Promise<number>;                // repeats auto() while it is my turn or the game is local, until 'done'; returns the number of intents.
                                              // In hot seat it switches the seat itself. It does not vote `again`.
  target(): number | null;                    // view.rounds[view.round].target: a number for the ghost, null for the medium
  ui: { compose(c: Partial<{ motif: MotifId; palette: PaletteId; manner: MannerId }>): void; select(card: number | null): void;
        zoom(what: { memory: number } | { dream: number } | null): void; state(): unknown };
  local: { start(mode: 'solo' | 'hotseat', level?: BotLevel, seed?: number): Promise<void>; seat(seat: 0 | 1): void };
  reveal: { skip(): void };                   // the pick reveal and the finale
  net: { cut(ms: number): void };
}
```
The random source of `auto` is `rng(view.seq + 1)`, so runs repeat.

## 8. The generator

Three layers, all given as code: the **feature space** (`features.ts`), the **likeness and the dealer** (`match.ts`, `deal.ts`), the **painter** (`src/art/`). This section is the specification those files implement; if they disagree, the code wins and the difference goes into `DEVIATIONS.md`.

### 8.1 Ids
- A dream: `v-<motif>-<palette>-<manner>-<seed base36>`, e.g. `v-fish-sea-swarm-1k2j`.
- A memory: `m-<main>-<side>-<palette>-<accent>-<manner>-<seed base36>`, e.g. `m-clock-key-ink-honey-ring-9x`.
The picture is a pure function of the id (`render.test.ts`). `parseVision` / `parseMemory` return `null` for anything else (unknown word, `main === side`, `palette === accent`, a seed that is not 1-7 base-36 digits). 24 x 8 x 8 = **1536** dreams and 24 x 23 x 8 x 7 x 8 = **247 296** memories before the seed; the seed (31 bits) moves the brush: positions, tilt, sizes, the background texture.

### 8.2 The feature space

**Things** (24), each with two or three tags a person sees without being told: where it lives (`sky water home alive`), what it does (`light road secret wing`), its shape (`round long sharp curl`).

| | | | |
|---|---|---|---|
| moon: sky light round | star: sky light sharp | cloud: sky water round | bird: sky alive wing |
| moth: alive wing light | fish: water alive long | wave: water curl long | boat: water road sharp |
| umbrella: water road round | lighthouse: water light long | key: home secret long | door: home secret road |
| window: home light sharp | stairs: home road sharp | cup: home water round | candle: home light long |
| clock: home round | mirror: home secret round | envelope: road secret sharp | eye: alive secret round |
| hand: alive long | cat: alive home curl | tree: alive long | snail: alive curl round |

**Colours** (8): `ember honey moss sea ink lilac rose` form a ring in this order (rose is next to ember); `ash` (grey) stands outside. Warm: ember, honey, rose. Cool: moss, sea, ink, lilac.

**Manners** (8): `solo` (one, calm), `giant` (one, big: does not fit the card), `mirror` (two, calm: the thing and its reflection), `swarm` (many, chaos), `fall` (many, chaos, tall: falling with trails), `row` (many, order, flat: five in a line, growing), `ring` (many, order, round: eight in a circle), `tower` (many, order, tall: five stacked).

### 8.3 Likeness (`match.ts`)
- two things: the same = 1; otherwise by shared tags: 0 → 0, 1 → 0.3, 2 → 0.55, 3 → 0.7;
- two colours: the same = 1; neighbours on the ring = 0.45; the same warmth = 0.15; otherwise 0 (`ash` is like nothing);
- two manners: the same = 1; otherwise by shared tags: 1 → 0.25, 2 → 0.5.

`score(dream, memory)` = `1.0 x max(like(thing, main), 0.7 x like(thing, side))` + `0.9 x max(like(colour, palette), 0.5 x like(colour, accent))` + `0.6 x like(manner, manner)`. Range 0..2.5.
`margin(dream, target, others)` = `score(dream, target)` minus the best `score(dream, other)`.

These numbers are never shown to players. They exist so that the dealer can promise a fair hand, the solo ghost can play, and the checker can measure.

### 8.4 The dealer (`deal.ts`)
**Spread** (`dealSpread`): pick 3 colours, 3 manners and 8 things at random. Six cards: the (colour, manner) pairs are six different cells of the 3 x 3 grid, each colour twice and each manner twice; the six big things are different; each small thing is another thing of the same eight (so one card's big thing is often another card's small thing; no unordered pair repeats); the accent is another colour of the three half of the time, any other colour otherwise. Then the six are shuffled and the target index is drawn.
Consequences (tested): no single fragment identifies the target; an exact colour + exact manner would, which is why the hand is checked.

**Hand** (`dealHand`): sample up to 24 hands (keeping the fragments the ghost still holds); take the first whose best dream has a margin in **0.3 .. 0.7** against the face-up cards and that holds at least **2** dreams with margin ≥ 0.3; if none fits, the one closest to the band. Used for the first hand of a memory, after a draft, and for the refill after a wrong pick.

### 8.5 The painter: motifs (`motifs.ts`)
Each thing is a list of layers in a 100 x 100 box centred on (0, 0): `f` filled figure (evenodd, for holes), `l` figure-coloured stroke, `cf` / `c` fill / stroke in the "cut" colour (the colour behind the figure, for inner detail), `g` glow accents (a flame, an eye highlight, a lit window). `motifSvg(id, { fig, cut, glow })` returns the markup. Flat silhouettes with a few cut lines, so they read at 30 px and at 400 px. See `docs/art/motifs.png`.

### 8.6 The painter: arrangements (`render.ts`, `arrange(manner, rnd)`)
Returns placements in a unit area (`u`, `v` in 0..1; `s` = size as a share of the area's width; rotation; optional flip, opacity, `alt` for a second tone) plus abstract helper lines (never thing-shapes):

| manner | placements | extra |
|---|---|---|
| solo | 1, centre, s 0.56, tilt ±9° | |
| giant | 1, off-centre, s 1.35-1.6, tilt ±22°: cropped by the frame | |
| mirror | 2: at v 0.29 and, flipped at 42% opacity, at v 0.74 | a horizon line and five shrinking ripples |
| swarm | 14 of a jittered 4 x 5 grid, s 0.13-0.27, tilt ±40°, every third in the second tone | |
| fall | 6, top-left to bottom, rotating 25° a step, fading in | two dotted trails above each |
| row | 5 on a shallow arc, rising or sinking, s 0.14 → 0.34 | a dotted path under them |
| ring | 8 on an ellipse, each turned outward, alternating tones | a dotted ellipse |
| tower | 5 stacked from the bottom, s 0.36 → 0.16, alternating tilt, a slight lean | a dotted floor line |

### 8.7 The painter: the two kinds of card (300 x 420, `viewBox`, 5:7)
**A dream** (`visionSvg`): a night gradient of the palette (`night1` → `night2`, tilted by the seed); one of four abstract textures at 9% (grain, mist bands, slanted hatch, ripples); a soft halo behind the focus; the arrangement in the luminous `fig` colour (second tone: `fig` mixed 38% towards `night2`; cut colour: the mid night); three bands of mist over the bottom; a vignette; a thin glowing inner frame; corner radius 18. See `docs/art/dreams.jpg`.

**A memory** (`memorySvg`): an old photograph: a cream border of 14 units with a shaded edge; inside, a paper sky (`paper1` → `paper2` of the palette) with the same textures in dark ink at 7%; the big thing arranged in the sky area in the palette's `deep` ink (second tone `mid`); a wavy ground at 74.5% of the height in the **accent's** `mid`, darker below; the small thing standing on the ground on the left or the right (by the seed) in the accent's `deep`, with a shadow; a soft dark vignette. See `docs/art/spreads.jpg`.

So every feature is visible: big thing (shape), manner (count and layout), colour (sky + ink), accent (ground), small thing (shape on the ground). Dreams are dark and luminous, memories are light and inky: the two kinds cannot be confused, and a dream never contains a second thing or a ground.

**Tiles**: `motifTileSvg` (the silhouette), `paletteTileSvg` (a round swatch: night sky, a `mid` hill, a `fig` moon-dot), `mannerTileSvg` (the arrangement drawn with plain dots, fixed seed). **Back**: `memoryBackSvg` (the grey back of a photograph with dotted lines).

Rules for all of it: SVG only; no `<image>`, `<text>`, `href`, fonts, emoji, external anything (`render.test.ts` checks); gradient and clip ids are derived from the card id, so any number of cards can share a page.

### 8.8 Performance
A dream is 2-6 kB of markup, a swarm memory up to about 14 kB. A screen shows at most 6 memories + 6 dreams + 10 tiles. Strings are cached by id (7.1); cards are `memo`; no SVG filters are used anywhere (the glow is gradients and opacity), so scrolling and the flip animation stay cheap on a mid-range Android.

## 9. Solo: the computer as the ghost (`ghostBot.ts`, given)

`chooseDream(view, level, rnd)`: for every dream the hand can make (36), the value is (sum of scores of all dreams of this memory, this one included, for the target) minus (the best such sum of any other face-up card). `kind` («уважний») sends the best; `sly` («химерний») sends one of the best three at random. The bot never drafts.

`localSession` in `mode: 'solo'`: `names = [name, UK.botName]`; every game is created with `ghost: 1`; while `phase === 'dream'` a timer (1500-2500 ms; 0 in tests through `botDelay`) applies `chooseDream(viewFor(RULES, state, 1), level, rng(state.seq + 7))`. On `again` from the human the session itself starts `newGame(RULES, seed, { now, game: game + 1, ghost: 1 })` (the engine's own rematch would swap the roles). The medium's screen is the normal one; the status uses `mediumWaiting`.

The sim's medium model (`mediumBot.ts`) is not a mode. It exists for `npm run sim` and `__seance.auto()`.

## 10. Look

An attic at night: deep plum-black, one candle, old photographs, luminous dreams. Distinct from the walnut-and-linen of pysanky and from the witch games: no cauldrons, no runes, no purple-green potion palette; the only "magic" is light. SVG and CSS only. Fonts through `@fontsource` (already in `package.json`): **Yeseva One 400** for display, **Nunito 600 / 800** for text; import only the `cyrillic`, `cyrillic-ext` and `latin` subsets.

### 10.1 Tokens (`src/styles/tokens.css`, step 0 writes it verbatim)
```css
:root {
  --night-0: #0f0b14; --night-1: #17131c; --night-2: #241d2c; --night-3: #33293d;   /* page, base, panel, raised / tile */
  --text: #f3ead6; --text-soft: #b9aecb;                         /* on --night-1: 15.3:1 and 8.7:1 */
  --candle: #ffd98a; --candle-hot: #ffb347; --wick: #4a3f52;     /* confirm, target ring, flame; burnt notch */
  --photo: #f6eedd; --photo-shade: #d9cdb4; --ink: #2a2233;      /* photograph border; text on --photo (13.2:1) and on --candle (11.3:1) */
  --ok: #8fe0b0; --bad: #ff8a73;
  --font-display: 'Yeseva One', serif; --font-body: 'Nunito', sans-serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
- **Background:** `--night-1` with two very faint slanted roof beams (linear gradients at 3% contrast) and a warm radial glow from the top-left where the candle sits. Panels: `--night-2`, radius 12.
- **Primary button** (`btn-send`, `btn-pick`, `btn-create`): `--candle` with `--ink` text, radius 12, 48 px tall; disabled: `--night-3` with `--text-soft`. Secondary: an outline in `--text-soft`.
- **Tiles:** 44 x 44, `--night-3`, radius 10; chosen: a 2 px `--candle` ring and a 2 px lift. Motif tiles use the default colours of `motifTileSvg`.
- **Cards:** a soft shadow `0 4px 14px rgba(0,0,0,.45)`; memories tilt by ±1.2° alternately in the spread (0° under reduced motion and while selected), like photographs laid on a table.
- **Target ring** (ghost): 3 px `--candle` + an outer glow. **Selected** (medium): the same ring without the badge.

### 10.2 Motion
Tile lift 120 ms; the preview cross-fades 150 ms; sheets 200 ms; the dream flight 300 ms; the pick reveal of 4.4; the candle flame flickers with a 2.4 s loop; the placeholder for the awaited dream breathes (3 s). Under `prefers-reduced-motion: reduce` every animation and transition is off except opacity cross-fades of at most 300 ms; the flame is still; reveals show their end state. Viewport guards, wake lock, haptics: copy `src/platform/` from pysanky.

## 11. End of the game: the finale

`src/game/finale.ts` exports a pure `finaleScript(view)` returning timed steps; `Finale.tsx` plays them; a tap anywhere or `btn-skip` (`revealSkip`) jumps to the result screen (3.9). Once per game and device (`sessionStorage` `seance.finale.<code|local>.<game>`); after a reload the result shows directly. It starts after the last pick's reveal (4.4) has ended.

| # | At | What |
|---|---|---|
| 1 | 0.0 s | The screen dims to `--night-0`. Won: the candle moves to the centre and the notches left light up one by one (150 ms each). Lost: the flame shrinks, a wisp of smoke rises, darkness for 600 ms. One vibration. |
| 2 | 1.4 s | The photographs of the night fly in as a fan, in order (350 ms apart), each with its dreams as small glowing cards above it; a memory that was never found comes last, face down, and turns over. |
| 3 | after 2 | Won: the stars pop one by one (scale 1.4 → 1, 300 ms apart) with `resultStarTitles[stars]`. Lost: `resultLost`. |
| 4 | +0.8 s | `lastWordsTitle`, then the line `UK.lastWords[stars][words]` appears letter by letter (35 ms a letter; whole at once under reduced motion). A double vibration on a win. |
| 5 | +1.2 s | The result screen with `btn-again`, `btn-title`. |

At most about 9 s. Under `prefers-reduced-motion` only step 5.

## 12. Test plan

### 12.1 Unit (vitest, `src/**/*.test.ts`)
- `engine.test.ts` (given; step 0 extends): ids; likeness; the spread invariants; the tuned hand inside the band in ≥ 97% of deals; every intent, every error, determinism, win, loss by candle (also on a right pick that is not the last memory), rematch with swapped roles, 200 finished games; the medium's view never holds a live target, a hand or a seed. Step 0 adds: the error order of 5.2 row by row; `eye` does not change `seq`; a JSON round trip of the state mid-game continues to the identical end; `draws` makes the next spread independent of how the current round went.
- `plausible.test.ts` (step 0): a real mid-game state passes; each rule of 7 broken in turn fails (a duplicated card id, a bad vision id, `target` inside `out`, a candle that disagrees with the number of dreams, a hand with a duplicate, an `eye` on a face-down card).
- `ghostBot.test.ts` (step 0): only legal intents along 50 seeded games; deterministic for a seeded `rnd`; the same answer for a view and for its JSON round trip; `kind` + `READERS.sharp` wins at least 95 of 100 seeded games; `kind` + `READERS.blind` wins at most 15.
- `render.test.ts` (given): all 1536 dreams well formed and different; 600 dealt memories well formed, different, stable; no external references; unique ids per card; arrangements stay on the card.
- `localSession.test.ts` (step 0): solo plays to `done` with `botDelay: 0` and the human is always the medium, also after `again`; hot seat never changes the seat by itself and `setSeat` does; save and resume; a damaged save is dropped; `eye` is not saved.
- `reveal.test.ts`, `compose.test.ts` (WS-A): the steps of 4.4 for a right and a wrong pick, for the last pick, and for several events at once (reconnect: only the last pick is replayed); the composer: one per row, clearing, choices dropped when the hand changes, `ready` only with three.
- `finale.test.ts`, `toasts.test.ts` (WS-B): the script for a win with 3 / 2 / 1 stars and for a loss with an unfound memory; reduced motion; toasts for a draft, a low candle, a rejected intent, the partner leaving and returning.
- `uk.test.ts` (given): plural; a text for every error; every fragment named, all names different; the how-to agrees with `RULES`.

### 12.2 Hub (vitest, `server/*.test.ts`, fake sockets)
Adapted from pysanky: create / join / rejoin / leave, home code 1111, `room_full`, takeover, strict `parseFrame` / `parseIntent` (an unknown motif, `card: 6`, `card: 1.5`, `card: '1'`, extra keys → `bad_frame`), rate limit. **The medium's `state` frames, searched as raw text over a whole game, never contain `"target":<number>` for an unfinished round, nor `"hand":{`, nor a non-null `nextSeed`**; the ghost's do. `store` / `restore`: atomic write; a game restored mid-way has identical views for both seats; corrupt and implausible files are skipped. `static`, `lanInfo`. One test plays a whole game over a real hub (`startHub({ port: 0 })`) with two sockets (ghost: `chooseDream`; medium: reads nothing but its own frames and uses `choosePick`), kills the hub half-way, restarts it on the same data dir and finishes.

### 12.3 End-to-end (Playwright, WS-B)
`e2e/helpers.ts` (step 0): `openPhone(browser, name)`, `dbg(page, fn)`, `seatTwo()`, `roles(a, b)` → `{ ghost, medium }` pages (by `view().role`), with `__seance` and the `seance.*` keys.
- `happy.spec.ts`: two contexts; create + join through the room list; both dismiss the role card; the ghost page shows `data-target` on exactly one card and the medium page on none; real taps: three tiles, the preview appears, `btn-send`, confirm; the medium page gets the dream in the zoom, closes it, taps a wrong card (index from the ghost page's `__seance.target()`), `btn-pick`: the card is face down on both pages; then right picks driven by the test (ghost: `auto()`; medium: taps `memory-<target>`), to the result: both pages show the same stars; `again` on both starts game 1 with the roles swapped.
- `eye.spec.ts`: the medium selects a card; `eye-mark` appears on the same card on the ghost page and moves with the selection; it is gone after the pick.
- `draft.spec.ts` `@small`: a draft changes the tiles, the counter drops, the candle does not; at 0 the button is disabled.
- `solo.spec.ts`: `/?debug`, start both solo levels from the Title by tap; the human is the medium; `autoPlay()` reaches the result; the finale can be skipped; `again` keeps the human as the medium.
- `hotseat.spec.ts`: a hot-seat game with `?seed`; after `btn-send` the curtain is visible and **no element with `data-target` exists in the DOM**; `btn-curtain`; a pick; the reveal; the curtain back; play to the end with `autoPlay()`.
- `reconnect.spec.ts`: mid-game `net.cut(3000)` → banner → the same state; a page reload on the medium page → the same seat, the same dreams, still no target; a reload on the ghost page → the same hand and target.
- `layout.spec.ts` `@small` and `@portrait`: Title, Lobby, both game screens (idle, composing with a preview, guessing with five dreams, zoom, album, how-to), the curtain, Result: `scrollWidth <= innerWidth`; at 360 x 560 neither game screen scrolls vertically and the action bar is fully visible; every visible `button`, `[role=button]`, `input` is at least 44 x 44; with `reducedMotion: 'reduce'` no element has a running animation.
Do not run `playwright install`. If the browsers are missing, say so and rely on unit and hub tests plus a manual two-window run.

## 13. Project setup

- `package.json` (given): scripts `dev`, `build`, `preview`, `typecheck`, `test`, `test:e2e`, `sim`, `sheet`, `hub`, `lan`. Plain command chains with `&&` only: they work in PowerShell. No env-var prefixes, no shell globs, no `rm`.
- Ports: hub **5281**, vite dev **5283** (proxy `/ws` → `ws://localhost:5281`), preview **4283**, e2e **4285** (`E2E_PORT`).
- `playwright.config.ts` (step 0): copy pysanky's; `E2E_PORT` default 4285; data dir `.rooms-e2e`; projects `desktop`, `small`, `portrait`; `webServer.command` with the port and `--seed 7`.
- `package-lock.json` is committed; the owner runs `npm ci`. No new dependencies without a line in `DEVIATIONS.md`.
- `index.html`: as pysanky (viewport meta, theme colour `#17131c`, favicon, manifest, `lang="uk"`); `public/favicon.svg`, `icon.svg` (the `candle` motif in `--candle` on `--night-1`), `manifest.webmanifest`.
- Launcher: add `{ id: 'seance', dir: 'seance', name: 'Мовчун з горища', port: 5281, kind: 'hub' }` to `GAMES` in `hub/launch.mjs` (step 0).
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `cd seance`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5281/`.

## 14. Workstreams

**Step 0 lands first, alone. Then WS-A and WS-B run in parallel** from the step-0 commit and touch disjoint files. Nobody edits the given files (see the top).

### Step 0. Scaffold: hub, sessions, shell (one agent, mostly copying from pysanky; keep it lean)
Owns: `server/**`, `src/session/**`, `src/state/**`, `src/platform/**`, `src/game/sessionHost.ts`, `src/game/debugApi.ts`, `src/engine/plausible.ts` and its test, the additions to `engine.test.ts`, `src/ai/ghostBot.test.ts`, `src/art/Cards.tsx`, `src/ui/common/**`, `src/styles/tokens.css`, `src/styles/base.css`, `src/main.tsx`, `src/App.tsx`, `index.html`, `public/**`, `playwright.config.ts`, `e2e/helpers.ts`, the line in `hub/launch.mjs`, `docs/DEVIATIONS.md`.
Stubs it leaves so that both streams can start: bare `TitleScreen` and `LobbyScreen` (functional, unstyled, with their test ids), a `GameScreen` that shows the spread and the dreams with `<MemoryCard>` / `<VisionCard>` in a plain grid and prints the rest of the view as text (`game-screen`), a `ResultScreen` with `btn-again` and `btn-title`.
Done when:
- `npm ci`, `npm run typecheck`, `npm test`, `npm run build` pass; the tests of 12.2 and the step-0 part of 12.1 exist and pass;
- `npm run hub` starts on 5281 and prints the banner with the code 1111; `node hub/launch.mjs --only seance` lists «Мовчун з горища»;
- two browser windows on `npm run lan` with `?debug` finish a whole game through `__seance.autoPlay()` on both, including one hub restart and one page reload in the middle;
- `?solo=kind`, `?solo=sly` and `?hotseat` start local games that `autoPlay()` finishes;
- in the two-window game, the medium window's `__seance.view()` has `hand === null` and `target === null` for the live round at every step.

### WS-A. The night: the game screen for both roles
Owns: `src/ui/game/**`, `src/styles/game.css`, `src/game/reveal.ts`, `src/game/revealControl.ts`, `src/game/compose.ts` and their tests; adds its ui state (`compose`, `selected`, `zoom`, `shownRound`, `seenSeq`) to `src/state/store.ts` in a clearly marked block; fills `debugApi.ui` and `debugApi.reveal`.
Done when:
- the two game screens are sections 3.3-3.8 with every test id named there: `game-screen`, `role-card`, `btn-role-go`, `top-bar`, `candle`, `candle-notch-<i>`, `memories`, `btn-album`, `btn-help`, `status`, `spread`, `memory-<i>`, `eye-mark`, `composer`, `preview`, `row-motif`, `row-palette`, `row-manner`, `tile-<id>`, `action-bar`, `btn-draft`, `btn-send`, `dreams-strip`, `dream-<n>`, `btn-look`, `btn-pick`, `zoom`, `zoom-prev`, `zoom-next`, `zoom-close`, `btn-zoom-pick`, `curtain`, `btn-curtain`, `album-sheet`, `album-<n>`;
- sections 4.1-4.7 work exactly as written, checked by hand at 360 x 640 with touch emulation in a solo game, a hot-seat game and a two-window game: compose and send, a draft, the dream arriving in the zoom, the eye, a wrong pick, a right pick, the last pick, the low candle, the curtain in both directions;
- in the medium's DOM there is never a `data-target`, a fragment name or a dream caption; in hot seat the same holds while the curtain or the medium's screen is up;
- no horizontal scroll, and no vertical scroll at 360 x 560 on either game screen; every tappable thing is at least 44 x 44; `prefers-reduced-motion` is respected as in 10.2;
- every string comes from `uk.ts`; `npm run typecheck`, `npm test`, `npm run build` pass.

### WS-B. Around the night: title, lobby, result, finale, how-to, gallery, e2e, README
Owns: `src/ui/screens/**`, `src/styles/shell.css`, `src/styles/finale.css`, `src/game/finale.ts`, `src/game/toasts.ts` and their tests, `e2e/*.spec.ts`, `README.md`, `docs/screens/**`. Uses the cards only through `src/art/Cards.tsx` and the album through `<AlbumSheet>`'s props (until WS-A lands: a local list of `<MemoryCard>`). After WS-A is merged, WS-B makes the e2e suite green and may fix bugs in any file of `seance/` that is not a given file.
Done when:
- Title, Lobby, how-to, gallery, Result and the finale are sections 3.1, 3.2, 3.9, 3.10 and 11 with the test ids `title-screen`, `name-input`, `btn-create`, `btn-join`, `code-input`, `room-<code>`, `btn-solo-kind`, `btn-solo-sly`, `btn-hotseat`, `btn-resume`, `btn-howto`, `btn-gallery`, `lobby-screen`, `btn-leave`, `howto-sheet`, `gallery-screen`, `btn-gallery-random`, `result-screen`, `stars`, `btn-skip`, `btn-again`, `btn-title`, `net-banner`, `toast`;
- the finale plays once and can be skipped; the toasts work;
- `npm run test:e2e` passes after the merge with WS-A, or is reported as not runnable for lack of browsers together with a written manual two-window check;
- `README.md`: Ukrainian first (how to start on Windows, how to join, the rules in ten lines, solo, one phone for two), then a short English dev section (scripts, ports, `?debug`, `npm run sim`, `npm run sheet`);
- screenshots of every screen at 360 x 640 are in `docs/screens/`;
- `npm run typecheck`, `npm test`, `npm run build` pass.

## 15. Decisions that are closed

- Two players, co-operative. No spectators, no accounts, no sound, no chat, no clock. Nothing leaves the LAN.
- No ready step: the game starts when the second player sits down. The first ghost is a coin from the seed; the roles swap on every rematch.
- A dream is exactly three fragments, one of each kind. No two-thing dreams, no skipping a row.
- The medium sees no words about dreams or memories, ever. The ghost sees fragment names.
- Sending asks for a confirmation (it costs a notch); picking does not (select, then «Це він!»).
- A wrong pick costs only the notch of the next dream. There is no extra penalty and no limit of wrong picks per memory.
- A fresh hand for every memory; a refill (not a new hand) after a wrong pick; two free drafts a game.
- The dealer tunes every hand against the target. This is invisible and is not an option.
- Solo: the human is always the medium. There is no computer medium to play the ghost against.
- One phone for two works through the curtain; the eye is not shown there.
- The engine picks the brush seed of a dream; the ghost's preview is the card that is sent.
- No undo after a confirm.
- `eye` frames are not logged as events and never replayed.

## 16. For the owner to decide (none blocks the build)

1. **The name.** «Мовчун з горища» (the silent one from the attic), with the roles «Мовчун» and «Сновида». Alternatives that fit the same art: «Сни з горища», «Тихий квартирант». Changing it touches `uk.ts`, `index.html`, the launcher line and the banner. The folder stays `seance/`.
2. **The length of the candle.** 10 is tuned for "usually won, three stars are earned" (BALANCE.md). If real evenings turn out too easy, 9 makes it tense (a careless pair then loses about one game in three); 11 makes it relaxed. It is one number in `RULES` (and the word «десять» in the how-to).
3. **Fragment names on the ghost's tiles.** The plan shows them only as a caption under the preview. If the ghost should work purely by eye too, remove the caption (one line in WS-A).
