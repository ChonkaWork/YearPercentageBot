# «Два вогнища»: what survived of the first plan

The first plan, engine, bots and simulation were lost with the machine they lived on. This file holds everything of them that was recovered, word for word: the summary of the rules and balance, the jobs, the screens up to the game screen, and the whole art specification. `src/content/theme/names.ts` and `look.ts` are recovered too, and `docs/sketch/` is the drawing the owner saw.

Section numbers are those of the lost plan.

## Name
**«Два вогнища»** (folder `tribe/`, debug object `window.__tribe`).

## Pitch
«Два вогнища» — легка гра на двох про вигадане річкове плем'я. Між двома вогнищами — одна стежка, і щоходу на неї хтось виходить: «Спить До Обіду», «Сама Знаю», «Знову Забув Весло». Кличеш до себе людей одного ремесла — і що більше таких уже гріється біля твого вогнища, то більше прийде. Зібрався гурт — берешся до справи, отримуєш очки, а гурт виходить назад на стежку, просто під ніс сусідові. Коли сонце сідає за сосни, рахуємо, чиє вогнище встигло більше.

## Rules in brief
- **Cards:** one deck of 60 people in five crafts (Човнярі 14, Ткачі 13, Кухарі 12, Казкарі 10, Вогнярі 11) plus 4 honey cakes. Three jobs lie open from a pile of 20, worth 3, 5, 7 or 10 points for crews of 3 to 6.
- **Turn:** one card walks onto the shared path by itself. You may look at one more (irreversible, and the opponent sees it too). Then you call one craft: up to 2 + the number of that craft already at your fire, oldest first.
- **Job:** in the same confirm you may do one job if your fire holds its crew.
- **Honey cake:** instead of a call, take a cake from the path and the opponent's newest person of one craft moves to you. It is the only mischief and it moves one person.
- **Limits:** the path holds 8 (the oldest leave the game); a fire seats 10 (the longest-seated walk back to the path).
- **End:** the deck is the sun. When it is empty the round is finished so both have equal turns. Most points wins; a tie goes to more people at the fire, then to the second mover.

## What makes it its own
- **The crew walks back.** After a job its crew returns to the path, so every scoring move hands the opponent a ready group. This is the one mechanic that needs explaining.
- The eight-place path, the ten seats, the open jobs with mixed crews, and the deck as a sunset clock are all ours.
- Crafts have no abilities. They differ only by size and by what the jobs ask for.

## What I changed to avoid overlaps
- **Roles:** own set (boat people, weavers, cooks, storytellers, fire keepers). None is tied to a card type or has a power.
- **Scoring:** points come only from jobs. No tribe colours on people, no own/foreign colour points, no people scored in the other camp, no trophies, rites or end-game multipliers.
- **End:** the deck simply runs out, with no special card shuffled near the bottom.
- **Layout and look:** no board with people below and goods above. The look is a dark evening by a river with cream "woven" cards, not a cream page with zigzag bands and thin line icons. No feathers, tipis, totems or war.
- **Cut from my own draft for simplicity:**
  - Two craft abilities: one became near-mandatory, the other was ignored.
  - An opening restriction on the first turn.
  - The second mover's starting point.
  - The second flip per turn.

## Balance
2000 games per pairing with the shipped rules; details in `docs/BALANCE.md`.

| Target | Result |
|---|---|
| First mover wins 47–53% | 51.3% (strong mirror), 51.5% (greedy mirror), ±2.2 |
| Smarter bot clearly beats greedy | 86.3% |
| Half-time leader wins ≤ ~70% | 67.9% / 68.6% — inside, near the edge |
| Length 20–30 min | 40.6 turns ≈ 22 min (strong mirror), 54.3 turns ≈ 28 min (greedy mirror) |
| No craft dominates or is dead | win share by most-held craft 45–56% in both mirrors |

- **Time is an estimate:** 30 s a turn plus 6 s a flip; nobody has played it yet.
- **The flip is a real choice:** a strong bot that never flips wins only 25% against the shipped one, which flips in a little under half its turns.
- **Watching the opponent pays:** the strong bot beats itself without the reply search 57 : 43.
- **Hoarding loses:** a bot valuing people three times more wins 18%.
- **Soft spot — gentle snowball:** an average call brings 1.7 people, because eight places rarely hold many of one craft. The "people make later calls bigger" effect is real but mild, and a bot that values people three times less is almost as good (48%).
- **Soft spot — few swings:** the half-time leader figure sits near the limit. If games feel decided early, add one or two more 10-point jobs rather than stronger mischief.

### 2.8 The jobs
Crafts: r1 Човнярі, r2 Ткачі, r3 Кухарі, r4 Казкарі, r5 Вогнярі (names in `ROLE_UK`).

| id | Name (`TASK_UK`) | Crew | Points |
|---|---|---|---|
| t01 | Латка на вітрило | 2 r1, 1 r2 | 3 |
| t02 | Ковдра для малечі | 2 r2, 1 r4 | 3 |
| t03 | Юшка на всіх | 2 r3, 1 r5 | 3 |
| t04 | Плітки за вечерею | 2 r4, 1 r3 | 3 |
| t05 | Дрова з того берега | 2 r5, 1 r1 | 3 |
| t17 | Сніданок на плоту | 1 r1, 1 r3, 1 r4 | 3 |
| t18 | Чай під ковдрою | 1 r2, 1 r3, 1 r5 | 3 |
| t06 | Човен з іменем | 3 r1, 1 r4 | 5 |
| t07 | Сітка на рибу | 3 r2, 1 r3 | 5 |
| t08 | Копчена риба | 2 r3, 2 r5 | 5 |
| t09 | Вечір страшних історій | 2 r4, 2 r5 | 5 |
| t10 | Нове вітрило | 2 r1, 2 r2 | 5 |
| t19 | Постіль для гостей | 2 r2, 1 r3, 1 r5 | 5 |
| t11 | Велика риболовля | 3 r1, 2 r3 | 7 |
| t12 | Навіс від дощу | 3 r2, 2 r1 | 7 |
| t13 | Вечеря з довгими промовами | 3 r3, 2 r4 | 7 |
| t14 | Велике вогнище | 3 r5, 1 r3, 1 r4 | 7 |
| t20 | Нічна переправа | 2 r1, 2 r5, 1 r4 | 7 |
| t15 | Свято до ранку | 2 r3, 2 r4, 2 r5 | 10 |
| t16 | Великий човен під вітрилом | 3 r1, 3 r2 | 10 |

A game uses 10 to 16 of the 20. People asked for over all jobs: r1 19, r2 16, r3 17, r4 13, r5 16, in step with how many of each exist.

## 4. Screens and flows

Portrait only, 360x640 minimum, designed so that the game screen fits in 360x560 (Chrome with the address bar). No page scroll on the game screen; `100dvh`. No horizontal scroll anywhere. Every tappable thing is at least 44x44 px. Routing is by state: no session → Title; seated alone → Lobby; `view.phase === 'play'` → Game; `'done'` → Result.

### 4.1 Title (`data-testid="title-screen"`)
```
+----------------------------------+
|   (two fires on two banks, 10.7) |
|          ДВА ВОГНИЩА             |
|     Одна стежка, два вогнища     |
|  Над річкою живе плем'я, де…     |
|  Твоє ім'я                       |
|  [ Оля_________________ ]        |
|  [    Нова гра на двох      ]    |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає   > ] |
|  Код гри [ 1111 ] [Приєднатися]  |
|  Гра з ботом                     |
|  [ Бере, Що Ближче · Хапає…  ]   |
|  [ Бачить Наперед · Рахує…   ]   |
|  [ Удвох на одному телефоні  ]   |
|  [Як грати]                      |
+----------------------------------+
```
Exactly as seance's / pysanky's Title: the socket opens when the screen mounts; open rooms come from `rooms` frames; without a hub the online part shows `UK.offline` and the local buttons still work. A saved online session (`tribe.session`) is rejoined automatically; a saved local game (`tribe.local`) shows `btnResume`. Name: max 16 characters, `tribe.name`, default `UK.defaultName`. `?room=1111` prefills the code. The how-to opens by itself once per device (`tribe.howto`). Under the title art a row of three person cards at 72 px wide, slightly fanned: `p50`, `p28`, `p01`.

### 4.2 Lobby (`lobby-screen`)
Seated, the second seat empty: the code in big digits, `UK.lobbyWaiting`, `btnLeave`. When the second player sits down the hub creates the game and both phones go straight to the Game screen (no ready step).

### 4.3 Game (`game-screen`)
```
+------------------------------------+ y
| ТВІЙ ХІД        Оля  12 : 9  Андрій|   0  top bar 32: turn chip; the score (one button)
| ▲▲ ▲      ☀            ▲ ▲▲  · 23  |  36  sun bar 22: pines, the sun going down, cards left
|------------------------------------|
| Андрій   ⛵2  ◆0  ◡1  ☾1  ▲3   ✦2 >|  62  opponent strip 44: five craft cells with counts,
|------------------------------------|      jobs done; one button, opens the sheet
| [Юшка на всіх][Нове вітрило][Свято]| 110  jobs 62: three cards 112 wide: name,
| [ ◡◡▲     ✦3 ][⛵⛵◆◆  ✦5 ][◡◡☾☾▲▲✦10]|      crew pips (hollow = I miss it), points
|------------------------------------|
| [face] [face] [face] [face]        | 176  the path: 8 fixed places, 4 x 2,
| [name] [name] [name] [name]        |      cards 83 x cardH (116 at 360x560),
| [face] [face] [face] [ ·  ]        |      oldest top-left, newest last;
| [name] [name] [name] [вільно]      |      an empty place is a dashed outline
|------------------------------------|
|  ⛵ 1     ◆ 2     ◡ 0    ☾ 0    ▲ 1  | 416  my fire 60: five craft cells: icon, my count
|  до 3    до 4    до 2   до 2   до 3 |      (big), «до N» (how many I may call now);
|                                4/10 |      seats taken, small, in the panel's corner
|------------------------------------|
| Торкнися людини на стежці, щоб…    | 480  hint line 20 (or the hint bubble, 3.2)
| [ Хто ще йде? ]            [≡] [?] | 504  action bar 52
+------------------------------------+ 556
```
(The glyphs stand for the craft icons: ⛵ boat, ◆ weave, ◡ bowl, ☾ moon, ▲ flame; ✦ is the points spark. The UI uses the SVG icons of 10.3, never emoji or font glyphs.)

Vertical budget: top bar 32, sun bar 22, opponent strip 44, jobs 62, my fire 60, hint line 20, action bar 52 = 292; eight gaps of 4; the path is `2 x cardH + 4`. `cardH = clamp(104, floor((H - 328) / 2), 150)` where `H` is the visual viewport height: 116 at 360x560, 150 at 360x640 and on a Pixel 7 (the spare height goes into the gaps around the path). Horizontal: side padding 8, three gaps of 4, card width `floor((W - 16 - 12) / 4)` = 83 at 360, 95 on a Pixel 7 (412).

- **Top bar** (`top-bar`): the chip `turnYours` / `turnTheirs` / `turnBot`; when `lastRound`, the chip is replaced by `lastRoundChip` in ember for the player to move. Right: the score button (`btn-score`): both names (max 8 letters, ellipsis) and both numbers, the leader's bold, a spark between; opens the score sheet.
- **Sun bar** (`sun-bar`): the evening clock, drawn as in 10.6: a strip of sky with pine silhouettes, the sun at `x = 12 + (W - 24 - 40) * (1 - deckLeft / deckTotal)`, sinking as it goes; on the right the number `deckLeft` (aria `sunAria`). With `lastRound`: no sun, an afterglow, and the text `sunLast` / `sunLastYou`. Not a button.
- **Opponent strip** (`opp-strip`, one button): name, five craft cells in order (icon on the craft's colour, 22 px, with the count beside it, 15 px bold; a count of 0 is dimmed), then a spark with the number of jobs done. Opens the opponent sheet.
- **Jobs** (`tasks`; cards `task-<id>`; an empty slot `task-empty-<i>` reads `taskSlotEmpty`): three job cards (10.5). The crew is a row of craft pips; a pip I already cover with a person at my fire is solid, a missing one is hollow. A job whose whole crew I hold pulses softly (ember outline); a job the opponent could do right now carries a small dot in the opponent's corner (`taskTheirsReady` in the sheet). Tap opens the job sheet.
- **The path** (`row`; places `row-slot-<i>`, `i` = 0..7; a card inside is `card-<id>`): eight fixed places filled in order of arrival; after any change the cards close ranks (slide, 200 ms). Person card: 10.4. Lure card: 10.5. When the path holds 8, the card in place 0 carries a small tag `rowOldest`. A card that arrived since my last turn carries a ribbon `cardNew` (see 5.4).
- **My fire** (`my-home`; cells `home-<role>`): five craft cells, each a button 64x60: the craft icon on its colour with the ornament under it, my count (20 px, bold), and `capShort` («до 3») under it. A cell whose craft is on the path has a brighter outline; tapping it is the same as tapping a person of that craft on the path. In the panel's top right corner `mySeats` («4/10», aria `mySeatsAria`), in `--ember` from 8 up. Long-press (or the «?» in the action bar) opens the craft sheet.
- **Hint line** (`hint-line`): one line of 13 px text: `pickHint` on my turn, `waitTheirTurn` on theirs, the «what changed» sentence for 6 s after the opponent's turn (5.4), `passText` when only a pass is legal. A hint bubble (3.2) covers it and may be two lines high (it then overlaps my fire's lower edge; that is fine).
- **Action bar** (`action-bar`): on my turn with nothing picked: `btn-flip` (`btnFlip`, 150x44, with the eye icon; disabled with `flipNone` / `flipDeckEmpty` as its label when `flipsLeft === 0`), and on the right `btn-log` (≡) and `btn-help` (?), 44x44 each. With a pick: section 5.1. On the opponent's turn: only `btn-log` and `btn-help`. When only a pass is legal: `btn-pass` (`btnPass`, or `btnPassTask` when a job can be done; then the job picker of 5.1 is shown).

## 10. Look

**An evening by the river.** Deep blue-green dusk, black pines, two fires, and cards like pieces of a woven blanket: undyed wool with one bold band of colour. Flat shapes, no gradients on cards, no thin lines: every stroke is at least 1.5 px at card size, most shapes are filled. SVG and CSS only, no image files, no CDN.

What it must **not** look like: a cream page with zigzag bands and thin line icons; feather headdresses, tipis, totem poles, war paint, or any costume that points at a real people. The tribe is invented: woven shawls, round caps, straw hats, braids, beads. Its ornaments are the five of 10.2 and nothing else.

Fonts through `@fontsource`: **Rubik** only (it has the Ukrainian letters): 900 for display (title, big numbers), 700 for nicknames and buttons, 500 for text. Import only the `cyrillic`, `cyrillic-ext` and `latin` subsets of 500, 700, 900.

### 10.1 Tokens (`src/styles/tokens.css`; step 0 writes it from `PALETTE` and `ROLE_LOOK` in `look.ts`, which stay the source)
```css
:root {
  --night-0: #0E1B22; --night-1: #15262E; --night-2: #1F3640;    /* the evening: deep, base, raised panel */
  --pine: #0B1418;                                               /* silhouettes; the outline of every card and icon */
  --hide: #F3E7CF; --hide-2: #E4D3B0; --hide-line: #C9B48A;      /* card face (undyed wool), its shade, its weave line */
  --ink: #1B1A17; --ink-soft: #5E5546;                           /* text on a card: 14.6:1 and 6.1:1 on --hide */
  --text: #F6EBD3; --text-soft: #B9C4BE;                         /* text on the night: 13.1:1 and 8.6:1 on --night-1 */
  --ember: #FFB347;                                              /* confirm, «new», the sun, points; ink on it is --ink */
  --ok: #7FD6A8; --bad: #FF8166;
  --r1: #2F7FC1; --r1-dark: #1D5A8E; --r1-on: #F6EBD3;           /* boat people: river blue */
  --r2: #2E9E78; --r2-dark: #1D7558; --r2-on: #F6EBD3;           /* weavers: spruce green */
  --r3: #F0C13C; --r3-dark: #C4962A; --r3-on: #1B1A17;           /* cooks: maize yellow */
  --r4: #2A2733; --r4-dark: #121016; --r4-on: #F3E7CF;           /* storytellers: night, with cream stars */
  --r5: #E2552F; --r5-dark: #AE3A1C; --r5-on: #F6EBD3;           /* fire keepers: ember red */
  --lure: #D98E32; --lure-dark: #A8661C;
  --font: 'Rubik', sans-serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
Five craft colours that differ in lightness as well as hue (yellow lightest, then green, blue, red, night darkest), so they hold in every kind of colour blindness; and each always travels with its ornament and icon. `--r4` is nearly as dark as the screen: wherever it sits directly on the night (chips, pips) it carries a 1.5 px `--hide` rim.

### 10.2 The five ornaments (`src/art/theme/Ornament.tsx`)
`<Ornament id role />` fills a band with an SVG `<pattern>`: tile **12 x 10**, drawn in the craft's `on` colour on the craft's `dark` colour. Shapes (tile coordinates):

| Craft | Ornament | Tile |
|---|---|---|
| r1 | **waves** | one stroke, width 2.2, round caps, no fill: `M0 6 Q3 1.5 6 6 T12 6` |
| r2 | **diamonds** | a filled rhombus `M6 1 L11 5 L6 9 L1 5 Z` with a hole: a rhombus `M6 3.6 L7.8 5 L6 6.4 L4.2 5 Z` in the band colour |
| r3 | **kernels** | five filled dots, r 1.4, in two offset rows: (2, 3) (6, 3) (10, 3) and (4, 7) (8, 7) |
| r4 | **stars** | a four-point star `M6 1 L7.1 3.9 L10 5 L7.1 6.1 L6 9 L4.9 6.1 L2 5 L4.9 3.9 Z`, and a dot r 0.8 at (0, 5) (it repeats at 12) |
| r5 | **steps** | a filled stepped hill `M0 9 V6.5 H3 V4 H5 V1.5 H7 V4 H9 V6.5 H12 V9 Z` |

The **blanket border** (top edge of the screen, of every sheet and of the title): a band 14 px high: a 2 px `--pine` line, then three stripes of 4 px in the order `--r1` waves, `--r3` kernels, `--r5` steps, each a miniature of its ornament at tile height 4. It is the only place where several ornaments meet.

### 10.3 Icons (`src/art/theme/Icons.tsx`)
All in `viewBox="0 0 24 24"`, **filled**, one colour (`currentColor`), no outline. A craft icon is always shown inside its craft's colour: a rounded square (radius 28%) or a circle filled with the craft colour, the icon in the craft's `on` colour.

| Icon | Shape |
|---|---|
| **boat** (r1) | a hull: `M2 12 H22 C20.5 17.5 16 19.5 12 19.5 C8 19.5 3.5 17.5 2 12 Z`; a paddle across it: a bar from (7, 4) to (15, 12), width 2.4, round caps, with a blade: an ellipse rx 2.6 ry 4.2 at (6.2, 3.6) turned -45° |
| **weave** (r2) | a rhombus `M12 2 L22 12 L12 22 L2 12 Z` with a rhombus hole `M12 7 L17 12 L12 17 L7 12 Z` and a filled dot r 2 at the centre |
| **bowl** (r3) | a half disc `M3 11 H21 A9 9 0 0 1 3 11 Z`, a foot `M9 19.5 H15 V21.5 H9 Z`, two steam strokes (width 2, round): `M9 8 C7.5 6.5 10.5 5 9 3` and `M14.5 8 C13 6.5 16 5 14.5 3` |
| **moon** (r4) | a crescent `M15 3 A9 9 0 1 0 21 14.5 A7.5 7.5 0 0 1 15 3 Z` and a four-point star of radius 2.6 at (17.5, 6.5) |
| **flame** (r5) | `M12 2 C13 6 18 8.5 18 14.5 A6 6 0 0 1 6 14.5 C6 11.5 8 10 8.5 7 C10 8 11.5 6.5 12 2 Z` with a drop-shaped hole `M12 12 C13.5 14 14.5 15 14.5 16.5 A2.5 2.5 0 0 1 9.5 16.5 C9.5 15 10.5 14 12 12 Z` |
| **cake** (lure) | a disc r 9 at (12, 12) with a bite: a circle r 4 at (19, 6) cut out; three dots r 1.1 cut out at (8, 10), (12, 14), (9, 16) |
| **spark** (points) | a four-point star `M12 2 L14.2 9.8 L22 12 L14.2 14.2 L12 22 L9.8 14.2 L2 12 L9.8 9.8 Z` |
| others | log (three bars), question mark, cross, tick, undo arrow, eye (flip): simple filled shapes of the same weight |

No emoji in the UI.

### 10.4 A person card (`src/art/theme/PersonCard.tsx`, `Portrait.tsx`, `parts.ts`)
`<PersonCard id width height state? />`. Designed in a box **80 x 112** and scaled; when the card is taller (up to 150) the extra height goes to the portrait field. Layers, bottom to top:

1. **Card:** a rounded rectangle, radius 8, fill `--hide`, outline 1.5 px `--pine`. A soft shadow `0 2px 0 rgba(0,0,0,.35)` (flat, no blur).
2. **Portrait field:** x 3, y 3, 74 x 60, radius 6, filled with the **craft colour**. The portrait (below) is clipped to it.
3. **Ornament band:** x 3, y 63, 74 x 10, the craft's ornament (10.2). Its top edge is a 1.5 px `--pine` line.
4. **Craft badge:** a circle r 9 at (13, 13), fill `--hide`, outline 1.5 px `--pine`, the craft icon inside at 12 px in the craft colour (`--r4` for the storytellers).
5. **Nickname:** centred in x 4..76, y 76..110: Rubik 700, 11.5 px, line height 11.5, `--ink`, at most three lines, wrapped at spaces only (every nickname fits: the theme test checks 11 letters a line). A one-line nickname is centred vertically.

**The portrait** is a pure function of the card id and its hints (`PEOPLE_UK[id].look`, `.mood`): `portraitOf(id): PortraitSpec` in `parts.ts`, with `h = fnv1a(id)`; no randomness at render time. Coordinates in the 80-wide card box; the bust is centred on x = 37 (the tool stands on the right).

| Part | Choice | Shapes |
|---|---|---|
| **skin** | `PALETTE.skin[h % 4]` | flat; the neck and the ears are the same colour darkened by 12% |
| **body** | always | shoulders `M11 63 C11 50 23 44 37 44 C51 44 63 50 63 63 Z` in the cloth colour; neck: a rounded bar x 32..42, y 34..47 |
| **cloth** | `(h >> 2) % 5` of: `--hide-2`, clay `#B9603A`, slate `#4B5F6B`, moss `#55703F`, soot `#2B2A28`; never the craft's own colour (take the next) | plus a trim `(h >> 5) % 4`: none; a V-neck (two 2 px `--hide` lines from the shoulders to (37, 56)); a chest band (y 52..57) carrying the craft's ornament; a bead necklace (five dots r 1.5 on an arc under the neck, `--ember`) |
| **head** | `(h >> 7) % 3` | round: ellipse rx 13.5 ry 14 at (37, 26); long: rx 12 ry 15.5; broad: a rounded rectangle 27 x 28, radius 10, centred at (37, 26) |
| **ears** | always | circles r 3 at (23.5, 27) and (50.5, 27); an earring (dot r 1.5, `--ember`) when `(h >> 9) % 4 === 0` |
| **hair** | colour `PALETTE.hair[(h >> 11) % 4]`; style `(h >> 13) % 6`, limited by `look` | 0 **short cap**: the top half of the head shape, cut at y 21; 1 **bald with side tufts**: two half circles r 5 at the ears; 2 **long**: a shape behind the head from the crown down to y 50 on both sides; 3 **two braids**: style 0 plus two bars 5 px wide from (25, 30) and (49, 30) down to y 56, each with three cross cuts; 4 **top knot**: style 0 plus a circle r 5 at (37, 9); 5 **curls**: seven circles r 4.5 along the crown. `look: 'm'` uses 0, 1, 4, 5; `look: 'f'` uses 2, 3, 4, 5 |
| **headwear** | `(h >> 16) % 5` | 0-1 none; 2 **headband**: a bar y 16..19 across the head in the craft's `dark`, with one `--ember` bead at (37, 17.5); 3 **straw hat**: an ellipse rx 20 ry 5 at (37, 15) in `#D9B45A` with a dome `M27 15 C27 6 47 6 47 15 Z` and a 2 px `--pine` band; 4 **round woven cap**: the top third of the head shape in the craft's `dark` with a row of three `on`-coloured dots. Never feathers |
| **facial hair** | `(h >> 19) % 4`, only when `look` is not `'f'` | 0-1 none; 2 moustache: two drops meeting under the nose, 8 px wide, hair colour; 3 chin beard: a rounded triangle from y 34 to y 42 |
| **nose** | `(h >> 21) % 3` | a 2 px stroke in the darkened skin: a short «L» (36, 25)→(36, 30)→(39, 30); a «C» curve; a dot r 1.6 at (37, 29) |
| **face** | from `mood` (default `calm`) | see below |
| **cheeks** | when `(h >> 23) % 3 === 0` | two discs r 3 at (28, 31) and (46, 31), `--r5` at 30% |
| **tool** | from the craft (`ROLE_LOOK.tool`) | **paddle** (r1): a 3 px bar from (67, 62) to (67, 16) in wood `#8A5A33`, a blade: ellipse rx 5 ry 9 at (67, 13). **shawl** (r2): a wide collar over the shoulders `M9 63 C12 48 24 46 37 52 C50 46 62 48 65 63 Z` in `--hide` with the diamond ornament along its edge, and a ball of yarn: a circle r 6 at (67, 55) in `--r5-dark` with two arcs. **ladle** (r3): a 3 px bar from (67, 62) to (67, 22) in wood, a bowl: a circle r 6 at (67, 17) in `#5A3A22` with a `--hide` half-moon highlight. **swirl** (r4): a speech swirl in `--hide`, width 2.5, round caps, to the right of the mouth: `M56 34 C62 34 64 28 60 25 C56 22 52 27 56 29 C58 30 59 28 58 27`, and two small stars above it. **torch** (r5): a 3 px bar from (67, 62) to (67, 30) in wood, a flame (the icon's outer shape, 14 px high) at (67, 20) in `--ember` with a `#FFE08A` core |

**Faces by mood** (eyes at (31, 25) and (43, 25); brows 5 px above; mouth around (37, 34); all in `--pine`, strokes 2 px with round caps):

| Mood | Eyes | Brows | Mouth | Extra |
|---|---|---|---|---|
| `calm` | dots r 1.8 | none | a gentle smile: arc 8 px wide, 2 px deep | |
| `sleepy` | closed: arcs opening upward, 5 px wide | none | a short flat line, 4 px | three small «z» strokes rising from (50, 12) in the craft's `on` colour |
| `smug` | half-closed: dots r 1.8 with the upper half covered by a skin-coloured lid and a lid line | the left one raised by 2 px | a smirk: a line rising to the right, 7 px | |
| `grin` | happy arcs opening downward, 5 px wide | none | a big grin: a filled half-disc 10 x 5 with a `--hide` teeth line | cheeks always |
| `oops` | wide: `--hide` discs r 3 with pupils r 1.3 | both raised, short | a small «o»: an ellipse rx 1.8 ry 2.2, filled | a sweat drop at (49, 16) in `--r1` |
| `talk` | dots r 1.8 | both raised, arched | open: a filled half-ellipse 7 x 4.5 | |
| `grumpy` | dots r 1.8 | slanted inward (\ /), 5 px | a downturned arc, 7 px wide | |

51 of the 60 people have a mood chosen to fit the nickname («Спить До Обіду» sleeps, «Сама Знаю» is smug, «Риба Була Отака» grins, «Знову Забув Весло» is startled). The parts give 3 x 6 x 5 x 4 x 4 x 5 x 4 x 3 combinations before colour, so no two cards look alike; `parts.test.ts` checks that all 60 portraits render to different strings.

**Sizes.** Width ≥ 72 (the path, sheets): everything. 40 ≤ width < 72 (mini cards in the opponent and home sheets, name chips): the card without the nickname and without the badge: portrait field and ornament band only; no cheeks, no trim. Below 40 (never used for people): the craft icon chip instead.

**States** (`state` prop): `coming` (lifted 6 px, a 2.5 px `--ember` ring, an order number in an ember disc at the top right); `staying` (opacity 0.6); `dim` (opacity 0.85); `new` (a ribbon `cardNew` across the top right corner: `--ember`, 9 px Rubik 700, `--ink`; the ring pulses twice); `oldest` (a tag `rowOldest` at the bottom edge, `--night-2` with `--text`); `pushed` (the tag in `--bad`).

### 10.5 The cake card and the job card
- **Lure card** (`LureCard.tsx`, same box as a person): card as in 10.4; the field (3, 3, 74 x 70, no ornament band) filled `--lure` with a pattern of small `--lure-dark` rhombi (tile 10, a 3 px rhombus); in the middle the cake icon at 40 px in `--hide` with a `--pine` drop shadow offset 2 px; name `LURE_UK.name` where a nickname would be.
- **Job card** (`TaskCard.tsx`), box **112 x 62**: a rounded rectangle radius 8, fill `--hide-2`, outline 1.5 px `--pine`, and inside it a 1 px `--hide-line` frame inset 3 px (the «woven edge»). Top left, x 7..80, y 6..30: the name, Rubik 700 11 px, `--ink`, at most two lines. Top right: the points: the spark icon 26 px in `--ember` with a 1.5 px `--pine` outline and the number in it, Rubik 900 13 px, `--ink`. Bottom, x 7..105, y 38..56: the crew as **pips**, one per person, grouped by craft in craft order, 2 px apart, 6 px between crafts: a pip is a rounded square 16 x 16 (radius 4) in the craft colour with the craft icon at 11 px in the craft's `on` colour. **Solid** when I hold that person; **hollow** when I miss one: the square filled `--hide-2` with a 1.5 px outline in the craft colour (for r4: `--ink`) and the icon in that colour. Six pips fit (6 x 16 + 3 x 2 + 2 x 6 = 114 → for crews of six the pips are 14 px). At double size (job sheet) the same drawing.
- **Empty job slot:** a dashed 1.5 px `--text-soft` outline, `taskSlotEmpty` in the middle.

### 10.6 The game screen's surfaces
- **Background:** `--night-1`, flat. Along the bottom edge behind the action bar, 40 px of `--night-0`.
- **Sun bar** (22 px): a strip of sky: a horizontal gradient from `#2B5566` to `#3D3A4E` (the one gradient in the game, and the only violet-grey: the afterglow), a horizon: the lower 5 px in `--pine` with **pine silhouettes** rising from it: five pines at fixed x (10, 26, 300, 322, 344 at 360 wide), each a stack of three triangles (base 12, 10, 8; total height 16), `--pine`. The **sun**: a disc r 7 in `--ember` at `y = 7 + 9 * progress` (so it is half below the horizon at the end), behind the horizon strip, with a flat halo: a disc r 11 in `--ember` at 25%. The number of cards left: Rubik 700 12 px, `--text`, right-aligned at x = W - 46, on a `--night-0` pill at 60%. With `lastRound`: no disc; the sky is `#4A3440`.
- **Panels** (opponent strip, my fire, preview panel): `--night-2`, radius 10, no outline.
- **Craft cell** (my fire, 64 x 60): a rounded rectangle radius 8 in the craft colour; the ornament band along its bottom (8 px); the icon 20 px at the top left in the craft's `on`; my count, Rubik 900 20 px, in the craft's `on`, at the top right; «до N» on the ornament band, Rubik 700 10 px. With a count of 0 the cell is drawn at 55% opacity (icon and «до 2» still readable).
- **Opponent cell** (strip): a circle 22 px in the craft colour with the icon, the count beside it in `--text`.
- **Buttons:** primary (confirm): `--ember` fill, `--ink` text, Rubik 700 15 px, radius 12, 44 px high, a 2 px `--pine` bottom edge (flat «pressed» look: the edge disappears and the button moves down 2 px on press). Secondary: `--night-2` fill, `--text`, 1.5 px `--text-soft` outline.
- **Hint bubble:** `--hide` fill, `--ink` text 13 px, radius 10, a 4 px `--ember` left edge, a small flame icon.
- **Empty place on the path:** a dashed 1.5 px outline in `--night-2` lightened 15%, radius 8, `rowSlotEmpty` at 10 px `--text-soft`.

### 10.7 Title art and the result
- **Title art** (`TitleArt.tsx`, 328 x 150): night sky `--night-0`; a moon: a `--hide` disc r 14 at (270, 30); a river: a band `--r1-dark` curving from the bottom centre to the horizon (`M120 150 C150 110 190 100 200 78 L212 78 C214 104 230 116 250 150 Z`) with three short `--r1` wave strokes; two banks in `--pine` with pine stacks of three sizes; on each bank a **fire**: the flame icon 34 px in `--r5` with an `--ember` core and a flat halo (a disc r 30 in `--ember` at 18%); between the fires, on the near bank line, a dotted path (`--hide-line` dots r 1.5, 8 px apart) crossing a small plank bridge over the river. Three tiny seated figures (circles and trapezoids in `--pine` with a rim of `--ember`) at the left fire, two at the right one.
- **Result:** the winner's column sits under a fire with a big halo, the loser's under a small one.
- **Favicon / icon:** two flames (`--r5` and `--ember`) side by side on `--night-1`, a `--hide` dot between them.

### 10.8 Motion
A called card flies to my fire in 300 ms and the craft cell bumps (scale 1.15 → 1); a returning crew walks to the end of the path one by one (80 ms apart, 250 ms each) with a two-step «waddle» (rotate ±3°); a pushed card slides left and fades (250 ms); a new arrival slides in from the sun bar (250 ms); a job done flips (rotateY, 300 ms) and shrinks towards the score, a new job flips in; sheets 200 ms; the «new» ring pulses twice (2 x 600 ms). Everything is off under `prefers-reduced-motion` except state changes. Viewport guards, wake lock and haptics: copy `src/platform/` from pysanky.

### 10.9 Gallery
`?debug&gallery` (not part of the app): all 60 person cards in craft order, 5 per row at 83 px, then at 150 px tall; the lure card; the 20 job cards; the five ornaments as bands; the icons at 24 and 48; the craft cells; the sun bar at 0%, 50%, 100% and `lastRound`. A screenshot goes to `docs/screens/gallery.png`. This page is what the owner looks at first.
