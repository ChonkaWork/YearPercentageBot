# ЧУХ-ЧУХ ЕКСПРЕС - implementation plan

Ukrainian title: **«Чух-Чух Експрес»**. English subtitle: *Grisha Potter and the Enchanted Railway*.
A two-player roll & write game for two phones over home Wi-Fi, plus solo against a bot.
Folder: `/home/user/YearPercentageBot/express/`. Branch: `claude/ashen-veil-deckbuilder-bplziz`. Hub port: **5191**.

This file is the single source of truth. Implementers follow it literally. Where it says "copy from racer", open the named file in `/home/user/YearPercentageBot/racer/` and adapt it; do not import across the two folders.

Private fan game for one couple; never published or monetised. Harry Potter place names and references are allowed as flavour. Limits that every workstream obeys:

- All art is drawn in code (SVG/CSS/canvas) and is original. No official logos, house crests, film stills, book covers or film fonts.
- No text copied from the books. All UI and rules text is Ukrainian and comes from section 8 of this plan.
- Characters appear only as light flavour (the conductor "Гріша Поттер" is our own parody mascot: a round-glasses boy in a conductor's cap, drawn as a 5-shape SVG).

---

## 0. Decisions at a glance

| Topic | Decision |
|---|---|
| Stack | Same as racer: React 18.3.1, TypeScript 5.6.3, Vite 5.4.11, Vitest 2.1.8, Playwright 1.63.0, zustand 4.5.5, `ws` 8.23.1, `qrcode-terminal` 0.12.0, `tsx`, Node 22. Fonts `@fontsource/caveat` 5.3.0 and `@fontsource/alegreya` 5.3.0 (both have Cyrillic). |
| Authority | The hub owns the game state. It rolls seeded dice, validates every intent with the shared engine, and sends each client the full room state after every change. |
| Solo | Client-side `LocalSession` runs the same engine and the strong bot. The UI talks to a `Session` interface and does not know which one it has. |
| Board | 7x7 cells, 7 rounds, 4 dice per round (3 track dice + 1 magic die). |
| What makes it ours | One track network per player, started from a depot; coloured station pairs that pay passengers **every round** once connected; terrain that needs magic faces; Floo fireplaces; a Whomping Willow you plant on the **other** player's map; three public orders raced by both players. No road/rail duality, no overpass, no edge exits, no longest-route or centre scoring, no one-shot special tiles. |
| Maps | A generator plus a three-stage fairness filter runs **offline** (`npm run maps`) and writes a curated set of 12 verified map pairs into the repo. The game picks a pair by seed. See 3.4 for why. |
| Signature presentation | The **completion moment** (5.4): the instant a connection is completed, a steam train audibly chuffs along the new route and passengers ride it. This is a must-have and has its own acceptance criteria. |
| Language | UI Ukrainian only. Code, comments, tests, docs in English. |
| Out of scope | claude.ai artifact build, accounts, internet play, more than 2 players, spectators. |

---

## 1. Game rules (exact)

### 1.1 Board and coordinates

- Cells are numbered `cell = y * 7 + x`, `x` and `y` in `0..6`, `(0,0)` top-left.
- Directions `Dir`: `0 = N, 1 = E, 2 = S, 3 = W`. `opposite(d) = (d + 2) % 4`. Neighbour offsets: N `(0,-1)`, E `(1,0)`, S `(0,1)`, W `(-1,0)`.
- Each cell of a map is exactly one of: `plain`, `lake` (Чорне озеро), `forest` (Заборонений ліс), `station` (one of 8), `depot` (one, always named «Платформа 9¾»).
- During play a plain cell can also get a **willow** (1.5). A willow cell behaves like forest.

### 1.2 Pieces

A piece occupies one cell and has **exits** on some of the 4 sides. Exits are split into **groups**; exits in one group are joined to each other inside the cell. Base shapes at rotation 0:

| `PieceKind` | Ukrainian name | Groups at rot 0 | May be placed on |
|---|---|---|---|
| `straight` | Пряма | `[[N,S]]` | plain |
| `curve` | Поворот | `[[N,E]]` | plain |
| `switch` | Стрілка | `[[N,E,S]]` | plain |
| `cross` | Хрестовина | `[[N,E,S,W]]` (one group: a train may turn any way) | plain |
| `dcurve` | Подвійний поворот | `[[N,E],[S,W]]` (two separate curves) | plain |
| `halt` | Полустанок | `[[N,S]]` plus a small platform | plain |
| `bridge` | Міст | `[[N,S]]` | lake, plain |
| `tunnelS` | Тунель (прямий) | `[[N,S]]` | forest, willow, plain |
| `tunnelC` | Тунель (поворот) | `[[N,E]]` | forest, willow, plain |

- Rotation `rot` is `0..3`, clockwise quarter turns: every exit `d` becomes `(d + rot) % 4`.
- **Mirroring.** With this piece set every mirrored piece equals some rotation of the same piece, so the engine stores only `rot`. The UI still has a mirror button (flip left-right) because it is a handy shortcut. `mirrorRot(kind, rot)` returns the rotation whose exit groups equal the left-right flip (swap E and W) of `exitsOf(kind, rot)`. Implement it by brute force over the 4 rotations, comparing normalised group sets; a unit test checks all 9 kinds x 4 rotations.
- Station and depot cells are **open on all four sides** and act as one group: any track exit that points into them is connected to them. Their unused sides are never loose ends. Two stations are never adjacent on a generated map; if they were, they would not be connected to each other directly.

### 1.3 Dice

Each round the hub rolls 3 track dice and 1 magic die from the game seed (2.4).

Track die (weights out of 12; shown as a normal cube, the weights are a digital detail):

| Face | `straight` | `curve` | `switch` | `halt` | `cross` | `dcurve` |
|---|---|---|---|---|---|---|
| Weight | 3 | 3 | 2 | 2 | 1 | 1 |

Magic die (1/6 each):

| `MagicFace` | Ukrainian name | Effect |
|---|---|---|
| `bridge` | Міст | Place a `bridge`. |
| `tunnel` | Тунель | Place a `tunnelS` or a `tunnelC` (your choice). |
| `wand` | Чарівна паличка | Joker: place any one of the 9 piece kinds. |
| `owl` | Сова-листоноша | Place one more copy of any of this round's three track faces. |
| `floo` | Камін (порошок Флу) | Put a fireplace on one of your stations that has none. Stations with fireplaces count as directly connected to the depot (1.6). |
| `willow` | Войовнича верба | Before placing, each player secretly picks a cell on the **other** player's map; a willow grows there (1.5). The magic die is then spent. |

### 1.4 Placing (the legality rule)

A piece of kind `k` with rotation `r` may be placed on cell `c` of your map if and only if:

1. `c` holds no piece, no station and no depot;
2. the terrain of `c` allows `k` (table in 1.2; a willow cell counts as forest);
3. **at least one exit connects**: for some exit direction `d` of the piece, the neighbour cell in direction `d` is on the board and is a station, the depot, or holds a piece that has an exit in direction `opposite(d)`.

Nothing else is checked. An exit may point at the board edge, at empty terrain, or at the blank side of a neighbour: that is legal and is simply a loose end (1.7). Pieces placed earlier in the same round count as placed.

- You **must** use every die that has at least one legal action. The engine checks this when you press Done (`must_place` error otherwise).
- A die with no legal action at the moment you press Done is **skipped with no penalty**. (Forced bad luck is already punished by the lost tempo.)
- Floo is legal on any of your stations without a fireplace. It is never legal on the depot.
- Undo is a stack: `undo` removes your most recent action of this round, `reset` removes all of them. After Done nothing can be changed.

### 1.5 The Whomping Willow phase

If the magic die shows `willow`, the round starts in phase `willow`:

- Each player picks one cell on the opponent's map. Legal targets: a `plain` cell with no piece and no willow that is **not** orthogonally adjacent to that map's depot. The pick is final when sent. The opponent sees only that you have picked, not where.
- When both have picked (or a player has no legal target, which auto-passes), both willows appear at once and the phase becomes `place` with the three track dice.
- A willow cell accepts only `tunnelS`/`tunnelC` (thematically: the secret passage under the tree).

### 1.6 Network and deliveries

Build the connection graph of a board (function `analyze`, 2.3):

- Nodes: the depot, every station, every group of every placed piece.
- Join two nodes when their cells are neighbours and each has an exit facing the other (stations and the depot have exits on all sides).
- Then join every station that has a fireplace to the depot (**Floo edges**).
- The **network** `N` is the component that contains the depot.

After each round, each player scores:

- **Deliveries:** `DELIVERY = 3` passengers for every colour whose two stations are both in `N`.
- **Halts:** `HALT = 1` passenger for every `halt` piece in `N`.
- **Orders:** see 1.8.

The same pair pays again every later round, so connecting early is rewarded.

### 1.7 End of game

After round 7 is scored:

- **Loose ends:** every exit of every piece on your board that is not connected (rule 3 of 1.4 evaluated for that exit) costs `LOOSE_END = 1` point. All pieces count, also those outside `N`.
- Final score = all round scores - loose ends. May not go below 0.
- Tie-breakers in order: more colours delivering at the end; fewer loose ends; more pieces in `N`; otherwise a shared win («Нічия - обидва машиністи молодці»).

### 1.8 Orders

Three public orders per game. They are checked for both players at the end of every round, after deliveries.

- The first round in which a player fulfils an order, that player earns `ORDER_FIRST = 8` if the opponent had not fulfilled it in an **earlier** round, else `ORDER_SECOND = 4`. Both fulfilling in the same round both get 8.
- A player scores each order at most once. A fulfilled order stays fulfilled even if the condition later breaks.

Pool of 12. "In N" for a piece means at least one of its groups is in `N`. "Track-only graph" means the graph of 1.6 without Floo edges.

| `OrderId` | Ukrainian title | Fulfilled when | Group |
|---|---|---|---|
| `twoLines` | Дві лінії | at least 2 colours are delivering | A |
| `fourColours` | Усі барви | all 4 colours are delivering | A |
| `sixStations` | Шість зупинок | at least 6 stations are in N | A |
| `directHogwarts` | Прямий рейс | Hogwarts and the depot are in one component of the track-only graph | B |
| `hogwartsLoop` | Коло пошани | in the track-only graph with the Hogwarts node removed, two pieces attached to different sides of Hogwarts are in one component (a closed loop through Hogwarts) | B |
| `twoBridges` | Мости над озером | at least 2 `bridge` pieces on lake cells are in N | - |
| `twoTunnels` | Крізь хащі | at least 2 tunnel pieces on forest or willow cells are in N | - |
| `junctions` | Вузлова станція | at least 2 pieces of kind `switch` or `cross` in N have no loose exit | - |
| `longLine` | Довга колія | at least `ORDER_LONG_N = 14` pieces are in N | - |
| `threeHalts` | Три полустанки | at least 3 `halt` pieces are in N | - |
| `tidy` | Чиста робота | at least `ORDER_TIDY_N = 10` pieces are in N and the whole board has at most 1 loose end | - |
| `square` | Вокзальна площа | some station (not the depot) has pieces in N connected on at least 3 of its sides | - |

Draw for a game: shuffle the pool with the game RNG and take orders in that order, skipping an order whose group (A or B) is already taken, until 3 are chosen.

Every order module exports `fulfilled(ctx): boolean` and `progress(ctx): number` in `[0,1]` (used by bots and by the UI progress dots; `progress` is 1 exactly when `fulfilled`).

### 1.9 Why this is not Railroad Ink (keep it that way)

One network type only. No overpass (our `cross` joins all four sides). The board edge has no exits and no scoring role. No longest-route and no centre scoring. No pool of one-shot special tiles (the magic die is rolled like any other die). Reviewers reject any change that drifts toward those five things.

---

## 2. Architecture

### 2.1 Folder layout and ownership

```
express/
  index.html  package.json  vite.config.ts  playwright.config.ts  .gitignore     WS0
  tsconfig.json  tsconfig.app.json  tsconfig.node.json                           WS0
  public/favicon.svg  public/icon.svg  public/manifest.webmanifest               WS0
  public/music/journey.mp3  lobby.mp3  CREDITS.md                                WS0 part B
  scripts/gen-maps.ts  scripts/balance.ts                                        WS2
  server/   hub.ts rooms.ts store.ts static.ts lanInfo.ts qrcode-terminal.d.ts *.test.ts   WS3 (static.ts, lanInfo.ts ported by WS0 part B)
  docs/     PLAN.md (this file)  DEVIATIONS.md  requests/*.md  BALANCE.md  balance.json     see 7.0
  README.md                                                                      WS5
  src/
    main.tsx  App.tsx  vite-env.d.ts                              WS0 creates, WS4 owns afterwards
    shared/   types.ts constants.ts rng.ts wire.ts session.ts imports.test.ts    WS0 (frozen after WS0)
    engine/   pieces.ts board.ts legal.ts graph.ts scoring.ts orders.ts game.ts
              routes.ts path.ts completions.ts serialize.ts index.ts *.test.ts   WS1
    content/  places.ts uk.ts                                     WS0 (text from section 8)
    content/  mapgen.ts fairness.ts mapPairs.json maps.ts *.test.ts              WS2 (WS0 ships a 2-pair placeholder mapPairs.json and maps.ts)
    ai/       eval.ts bot.ts weights.ts variants.ts index.ts *.test.ts           WS2
    sim/      runner.ts metrics.ts sim.test.ts                    WS2
    session/  localSession.ts localSession.test.ts                WS2
    session/  onlineSession.ts socket.ts *.test.ts                WS3
    state/    persistence.ts settings.ts store.ts index.ts *.test.ts             WS0 part B
    platform/ viewport.ts haptics.ts index.ts platform.test.ts    WS0 part B
    audio/    audioManager.ts sfx.ts chuff.ts music.ts fileMusic.ts fakeAudio.ts index.ts audio.test.ts   WS0 part B
    ui/       screens/ board/ train/ components/ index.ts         WS4
    styles/   tokens.css base.css *.css                           WS4
    game/     debugApi.ts completionDirector.ts                   WS4
  e2e/        helpers.ts *.spec.ts                                WS5
```

Dependency rules (WS0 writes `src/shared/imports.test.ts`, a Vitest test that greps import statements and fails on a violation):

- `shared` imports nothing from the project.
- `engine` imports only `shared`. `content` imports `shared` and `engine`. `ai` imports `shared`, `engine`, `content`. `sim` imports `shared`, `engine`, `content`, `ai`.
- `session/localSession.ts` may import `shared`, `engine`, `content`, `ai`, `state`. `session/onlineSession.ts` and `socket.ts` import only `shared` and `engine/serialize`.
- `server/**` imports Node built-ins, `ws`, `qrcode-terminal`, `../src/shared/**`, `../src/engine/**`, `../src/content/maps.ts`. Nothing in `src/` imports `server/`.
- `audio`, `platform`, `state` import only `shared`.
- Only `ui`, `game`, `App.tsx`, `main.tsx` import React. `ui` may import everything except `server`, `sim`, `scripts`.
- `engine`, `ai`, `content`, `sim` are pure: no DOM, no timers, no `Math.random`, no `Date`.

Unit tests live next to the code as `*.test.ts` (Vitest, node environment, no DOM).

### 2.2 Shared types (`src/shared/types.ts`) - WS0 writes exactly this

```ts
export type Dir = 0 | 1 | 2 | 3;                 // N E S W
export type Rot = 0 | 1 | 2 | 3;
export type Seat = 0 | 1;
export type Color = 'r' | 'g' | 'b' | 'y';
export type Terrain = 'plain' | 'lake' | 'forest';
export type TrackFace = 'straight' | 'curve' | 'switch' | 'halt' | 'cross' | 'dcurve';
export type PieceKind = TrackFace | 'bridge' | 'tunnelS' | 'tunnelC';
export type MagicFace = 'bridge' | 'tunnel' | 'wand' | 'owl' | 'floo' | 'willow';
export type PlaceId = 'hogwarts' | 'hogsmeade' | 'diagon' | 'burrow' | 'hagrid' | 'shack'
  | 'godric' | 'gringotts' | 'cauldron' | 'quidditch' | 'honeydukes' | 'privet';
export type OrderId = 'twoLines' | 'fourColours' | 'sixStations' | 'directHogwarts' | 'hogwartsLoop'
  | 'twoBridges' | 'twoTunnels' | 'junctions' | 'longLine' | 'threeHalts' | 'tidy' | 'square';

export interface StationDef { cell: number; color: Color; place: PlaceId }
export interface MapDef {
  id: string;                 // e.g. 'p03a'
  rows: string[];             // 7 strings of 7 chars: '.' plain, '~' lake, '^' forest, 'D' depot, 'r' 'g' 'b' 'y' station
  stations: StationDef[];     // 8 entries, 2 per colour, cells match rows; exactly one has place 'hogwarts'
  depot: number;
}
export interface MapPair { id: string; a: MapDef; b: MapDef; stats?: PairStats }
export interface PairStats { games: number; winShareA: number; meanA: number; meanB: number; sdA: number; sdB: number }

export interface PlacedPiece { cell: number; kind: PieceKind; rot: Rot; round: number }
export interface BoardState { pieces: PlacedPiece[]; floo: number[]; willows: number[] }   // floo = station cells with a fireplace

export type Action =
  | { t: 'piece'; die: 0 | 1 | 2 | 3; kind: PieceKind; cell: number; rot: Rot }   // die 3 is the magic die
  | { t: 'floo'; die: 3; cell: number };

export type Intent =
  | { t: 'willow'; cell: number }       // phase 'willow': a cell on the OPPONENT's map
  | { t: 'act'; action: Action }        // phase 'place'
  | { t: 'undo' } | { t: 'reset' } | { t: 'done' };

export type IntentError = 'wrong_phase' | 'already_done' | 'die_used' | 'bad_kind' | 'illegal_cell'
  | 'nothing_to_undo' | 'must_place' | 'bad_intent';

export interface RoundScore { round: number; deliveries: number; colours: Color[]; halts: number;
  orders: { id: OrderId; points: number }[]; total: number }
export interface PlayerState {
  board: BoardState;
  pending: Action[];                    // this round's actions, in order (for undo); their pieces are already in board
  done: boolean;
  willowPick: number | null;            // -1 in a redacted view = "picked, hidden"
  rounds: RoundScore[];
  ordersDone: Partial<Record<OrderId, number>>;   // round in which this player fulfilled it
  skipped: number;                      // dice skipped so far (statistics only)
}
export interface Dice { track: [TrackFace, TrackFace, TrackFace]; magic: MagicFace }
export interface FinalScore { rounds: number; looseEnds: number; total: number }
export interface GameState {
  v: 1;
  seed: number;
  pairId: string;
  maps: [MapDef, MapDef];               // index = seat
  orders: [OrderId, OrderId, OrderId];
  round: number;                        // 1..7; stays 7 when over
  phase: 'willow' | 'place' | 'over';
  dice: Dice;
  players: [PlayerState, PlayerState];
  final: [FinalScore, FinalScore] | null;
  winner: Seat | 'tie' | null;
}
```

`src/shared/constants.ts` (all tunables live here; see 4.4 for which may change):

```ts
export const GRID = 7, ROUNDS = 7;
export const TRACK_WEIGHTS: Record<TrackFace, number> = { straight: 3, curve: 3, switch: 2, halt: 2, cross: 1, dcurve: 1 };
export const MAGIC_FACES: MagicFace[] = ['bridge', 'tunnel', 'wand', 'owl', 'floo', 'willow'];
export const MAGIC_WEIGHTS: Record<MagicFace, number> = { bridge: 1, tunnel: 1, wand: 1, owl: 1, floo: 1, willow: 1 };
export const DELIVERY = 3, HALT = 1, ORDER_FIRST = 8, ORDER_SECOND = 4, LOOSE_END = 1;
export const ORDER_LONG_N = 14, ORDER_TIDY_N = 10;
export const MAPGEN = { lakeCells: 3, forestCells: 3, sameColourMinDist: 4, sameColourMaxDist: 9, stationDepotMinDist: 2 } as const;
export const HUB_PORT = 5191;
```

`src/shared/rng.ts`: `mulberry32(seed): () => number`, `hash32(...ints): number` (integer mix, e.g. xmur-style), `pickWeighted(rng, weights)`, `shuffle(rng, arr)` (returns a new array).

### 2.3 Engine API (`src/engine/index.ts` re-exports exactly these; WS0 creates stubs that throw, WS1 implements)

```ts
// pieces.ts
export function exitsOf(kind: PieceKind, rot: Rot): Dir[][];
export function mirrorRot(kind: PieceKind, rot: Rot): Rot;
export function distinctRots(kind: PieceKind): Rot[];          // rotations with different exit sets: straight [0,1], cross [0], dcurve [0,1], others [0,1,2,3]
// board.ts
export interface CellInfo { terrain: Terrain; station: StationDef | null; depot: boolean; willow: boolean; piece: PlacedPiece | null; floo: boolean }
export function cellInfo(map: MapDef, board: BoardState, cell: number): CellInfo;
export function neighbour(cell: number, d: Dir): number | null;   // null off the board
export function emptyBoard(): BoardState;
// legal.ts
export function canPlace(map: MapDef, board: BoardState, kind: PieceKind, cell: number, rot: Rot): boolean;
export function kindsForDie(dice: Dice, die: 0 | 1 | 2 | 3): PieceKind[];      // [] for floo and willow
export function usedDice(p: PlayerState, dice: Dice): boolean[];               // length 4; magic counts as used when face is 'willow'
export function legalActions(g: GameState, seat: Seat, die: 0 | 1 | 2 | 3): Action[];
export function hasLegalAction(g: GameState, seat: Seat, die: 0 | 1 | 2 | 3): boolean;
export function legalWillowCells(g: GameState, targetSeat: Seat): number[];
// graph.ts
export interface Analysis {
  network: boolean[];            // per cell: station, depot or some piece group of this cell is in N
  groupInN(cell: number, groupIndex: number): boolean;
  stationsInN: number[];         // station cells
  delivering: Color[];
  haltsInN: number;
  piecesInN: number;
  looseEnds: { cell: number; dir: Dir }[];
  cycles: number;                // E - V + C of the track-only graph (number of independent loops)
}
export function analyze(map: MapDef, board: BoardState, opts?: { floo?: boolean }): Analysis;   // floo defaults to true
// scoring.ts
export function scoreRound(g: GameState, seat: Seat): RoundScore;      // pure; order points use both players' ordersDone
export function finalScore(g: GameState, seat: Seat): FinalScore;
// orders.ts
export const ORDER_IDS: OrderId[];
export function orderFulfilled(id: OrderId, map: MapDef, board: BoardState): boolean;
export function orderProgress(id: OrderId, map: MapDef, board: BoardState): number;
export function drawOrders(rng: () => number): [OrderId, OrderId, OrderId];
// game.ts
export function rollRound(seed: number, round: number): Dice;          // rng = mulberry32(hash32(seed, round)); stateless
export function newGame(o: { seed: number; pair: MapPair; swap: boolean }): GameState;   // swap=false: seat 0 gets pair.a
export function applyIntent(g: GameState, seat: Seat, intent: Intent): { ok: true; state: GameState } | { ok: false; error: IntentError };
export function redactFor(g: GameState, seat: Seat): GameState;        // hides the other seat's willowPick as -1
// routes.ts, path.ts, completions.ts: see 5.4
// serialize.ts
export function encodeGame(g: GameState): string;
export function decodeGame(text: string): GameState | null;            // strict validation; null on anything malformed
```

`applyIntent` never mutates its input and never throws. Behaviour:

- `willow`: phase must be `willow`, the player must not have picked, the cell must be in `legalWillowCells(g, otherSeat)`. A player with no legal target is treated as picked. When both have picked: add each pick to the **other** player's `board.willows`, clear picks, phase `place`.
- `act`: phase `place`, not done, die not used, kind in `kindsForDie` (or a legal `floo`), `canPlace` true. Appends to `pending`, adds the piece (with `round`) or fireplace to the board.
- `undo` / `reset`: phase `place`, not done; removes the piece or fireplace again.
- `done`: every unused die must have `hasLegalAction === false`, else `must_place`. Sets `done`, adds the number of unused dice to `skipped`. If both are done, run `endRound`:
  1. for seat 0 then seat 1: compute `analyze`; compute which orders become newly fulfilled this round; 
  2. set `ordersDone[id] = round` for both players first, then compute points (so same-round fulfilment pays 8 to both);
  3. push a `RoundScore` to each player; clear `pending`, `done`;
  4. if `round === ROUNDS`: fill `final`, `winner`, phase `over`. Else `round += 1`, `dice = rollRound(seed, round)`, phase = `dice.magic === 'willow' ? 'willow' : 'place'`.
- `newGame`: `rng = mulberry32(hash32(seed, 0))`; `orders = drawOrders(rng)`; round 1 dice from `rollRound(seed, 1)`.

There is no server-side "reveal" phase. Clients notice that `round` advanced (or phase became `over`) and play the round-end presentation (5.5) from `players[*].rounds` before showing the new dice.

### 2.4 Session interface (`src/shared/session.ts`) - WS0 writes exactly this

```ts
export interface SessionSnapshot {
  status: 'idle' | 'connecting' | 'lobby' | 'playing' | 'over';
  mode: 'solo' | 'online';
  link: 'local' | 'online' | 'reconnecting' | 'offline';
  code: string | null;
  seat: Seat;
  names: [string, string];
  connected: [boolean, boolean];
  game: GameState | null;               // already redacted for `seat`
  rematch: [boolean, boolean];
  openRooms: { code: string; name: string }[];   // online only, while not in a room
  lastError: IntentError | RoomError | null;
}
export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export interface TimerLike { set(fn: () => void, ms: number): unknown; clear(h: unknown): void }
export interface Session {
  get(): SessionSnapshot;
  subscribe(fn: (s: SessionSnapshot) => void): () => void;
  send(intent: Intent): void;
  rematch(): void;
  leave(): void;
  dispose(): void;
}
```

- `createLocalSession(o: { seed: number; name: string; botLevel: 'greedy' | 'strong'; storage: StorageLike; resume?: boolean; pairId?: string; fast?: boolean; timers?: TimerLike }): Session & { setFast(on: boolean): void }` (WS2). The bot is seat 1 named «Бот Добрик». After each state change in which the bot has work, it sends its intents one at a time with a delay of 500-900 ms each (0 when `fast`), then `done`. It saves `encodeGame` to storage key `chuh.solo` after every change and resumes from it when `resume: true` is passed.
- `createOnlineSession(o: { url: string; name: string; storage: StorageLike; WebSocket?: WebSocketCtor }): Session & { create(): void; join(code: string): void; debugCut(ms: number): void }` (WS3).

### 2.5 Wire protocol (`src/shared/wire.ts`) - WS0 writes exactly this

JSON text frames on `/ws`.

```ts
export const WIRE_VERSION = 1;
export const WIRE_LIMITS = { frameBytes: 16384, nameChars: 16, rooms: 20, msgsPerSec: 20, burst: 40,
  pingMs: 5000, deadMs: 15000, roomIdleMs: 24 * 3600 * 1000 } as const;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // no I, no O
export type RoomError = 'bad_version' | 'bad_frame' | 'no_room' | 'room_full' | 'bad_token' | 'limit_reached' | 'rate_limited' | 'not_in_room';
export interface RoomView {
  code: string; rev: number;
  seats: [{ name: string; connected: boolean } | null, { name: string; connected: boolean } | null];
  game: GameState | null;        // redacted for the receiver
  rematch: [boolean, boolean];
  gamesPlayed: number;
}
export type C2S =
  | { t: 'hello'; v: 1 }
  | { t: 'create'; name: string }
  | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'intent'; intent: Intent }
  | { t: 'rematch' }
  | { t: 'leave' }
  | { t: 'pong' };
export type S2C =
  | { t: 'welcome'; app: 'chuh-hub'; v: 1 }
  | { t: 'rooms'; open: { code: string; name: string }[] }      // sent to sockets that are not in a room, on every change
  | { t: 'seated'; code: string; seat: Seat; token: string }
  | { t: 'state'; room: RoomView }                              // full state after every accepted change
  | { t: 'rejected'; error: IntentError | RoomError }
  | { t: 'ping' };
```

---

## 3. Maps

### 3.1 Map rules (`src/content/mapgen.ts`, `generateMap(rng): MapDef | null`)

A generated map satisfies all of:

1. Depot at a cell with `x` and `y` in `1..5`.
2. 8 stations, 2 per colour. No station orthogonally adjacent to another station or to the depot. Manhattan distance between the two stations of one colour is `4..9`. Every station is at Manhattan distance >= 2 from the depot.
3. Lake: 3 cells forming one orthogonally connected blob. Forest: 3 cells forming one blob. Blobs do not touch the depot orthogonally. Each blob has at least one cell whose two opposite neighbours (N and S, or E and W) are both on the board and are plain or station cells, so a straight bridge or tunnel through it is useful.
4. Terrain is never mandatory: every station is reachable from the depot by a 4-neighbour walk over plain and station cells only.
5. Every station has at least 2 plain neighbours.
6. Places: the station farthest from the depot (Manhattan; ties by lower cell index) is `hogwarts`. The other 7 get distinct places drawn with the rng from the remaining 11.

Generation is rejection sampling: place the depot, then terrain blobs (random walk growth), then stations colour by colour, check all rules, retry up to 200 times, return null if nothing fits.

Map metrics (`mapMetrics(map)`): `span` = weight of the minimum spanning tree over depot + stations where the edge weight is the plain-only BFS distance between them minus 1 (number of track cells needed); `shortcut` = `span` minus the same value when terrain cells are walkable. Both are integers.

### 3.2 Pair candidates

`generatePair(rng)`: generate two maps; accept the candidate only if `|spanA - spanB| <= 2`, `|shortcutA - shortcutB| <= 2`, and the two `rows` arrays are not equal under any of the 8 rotations and reflections of the square (the maps must really differ).

### 3.3 Fairness filter (`src/content/fairness.ts`, driven by `scripts/gen-maps.ts`)

A "paired game" plays one game with seed `s`: bot X on map A as seat 0 against bot X on map B as seat 1, **identical dice** by construction (one seed). Win share of A = (wins of A + half of ties) / games.

| Stage | Bot | Paired games | Keep the pair when |
|---|---|---|---|
| 1 | greedy | 300 | win share of A in 44-56% and abs(mean score A - mean score B) <= 2.5 |
| 2 | strong | 300 | win share in 45-55% |
| 3 | strong | 1200 | win share in **48-52%**, abs(mean A - mean B) <= 1.5, sd ratio in 0.85-1.15, abs(mean loose ends A - B) <= 1.0, abs(mean skipped A - B) <= 0.4 |

`npm run maps -- --target 12 --seed 2026` runs until 12 pairs pass stage 3 and writes `src/content/mapPairs.json` (`MapPair[]`, ids `p01`..`p12`, map ids `p01a`/`p01b`, with `stats` from stage 3). The script writes the file after every accepted pair so it can be stopped and resumed (`--resume`), and prints one progress line per candidate. Run it in the background; it may take 20-60 minutes.

`src/content/maps.ts` exports `MAP_PAIRS: MapPair[]` (the JSON), `pairForGame(seed: number, gameIndex: number): { pair: MapPair; swap: boolean }` = pair index `(hash32(seed) + floor(gameIndex / 2)) % MAP_PAIRS.length`, `swap = gameIndex % 2 === 1`. So a rematch replays the **same pair with the maps swapped**, and the game after that moves to the next pair. This is the second fairness layer for two humans of different habits.

### 3.4 Why offline curation and not runtime generation

- The 48-52% test needs about 1200 strong-bot games per pair (standard error 1.4 points). That is minutes of CPU, impossible on a phone or at room creation.
- A shipped JSON makes hub and solo deterministic and lets `npm test` re-check every shipped pair cheaply.
- The generator and the filter still exist, are tested, and can mint new pairs at any time with one command.

WS0 ships a placeholder `mapPairs.json` with 2 hand-made pairs (ids `p01`, `p02`, satisfying 3.1; not fairness-checked) so WS3 and WS4 can work before WS2 finishes. WS2 replaces the file.

---

## 4. Bots and balance

### 4.1 Evaluation (`src/ai/eval.ts`, weights in `src/ai/weights.ts`)

`evaluate(g, seat, w): number` for a board in round `r` (rounds left including this one: `L = ROUNDS - r + 1`):

- `need(station)`: 0 if in N; else the cheapest 4-neighbour walk from the station to any cell of N, where stepping onto an empty plain cell costs 1, an empty lake/forest/willow cell costs 3, a cell holding a piece that is not in N costs 0, other stations cost 0 and are passable.
- Per colour: if delivering, `w.delivery * DELIVERY * L`. Else `eta = ceil((need(s1) + need(s2)) / w.piecesPerRound)`, value `w.future * DELIVERY * max(0, L - eta)`.
- Halts: `w.halt * HALT * haltsInN * L`.
- Loose ends: `- w.loose[r] * LOOSE_END * looseEnds.length`, with `w.loose = [0, 0.1, 0.1, 0.2, 0.4, 0.6, 0.85, 1]` indexed by round (early loose ends are building sites, late ones are costs).
- Orders: for each of the 3 orders not yet done by this seat: `w.order * reward * orderProgress^2`, where `reward` is 8, or 4 if the opponent already has it.
- Mobility: `+ w.mobility * (number of empty plain cells adjacent to N)`, capped at 6.

Start weights: `delivery 1, future 0.7, piecesPerRound 2.5, halt 0.8, order 0.6, mobility 0.15`.

### 4.2 Bots (`src/ai/bot.ts`)

```ts
export type BotLevel = 'random' | 'greedy' | 'strong';
export function botRound(g: GameState, seat: Seat, level: BotLevel, w?: Weights): Intent[];   // all intents for the current phase, ending with 'done' in phase 'place'
```

- `random`: legal action chosen uniformly (seeded from `hash32(g.seed, g.round, seat)`) for each die in order. Test baseline only.
- `greedy`: for dice in order 0,1,2,3: enumerate `legalActions`, apply each, keep the one with the best `evaluate`. Floo: best station by `evaluate`.
- `strong`: beam search over the 4 dice in any order. Depth = number of unused dice. At each depth expand every beam state by every legal action of every unused die, deduplicate by a board key (sorted `cell:kind:rot` list + floo list), keep the best `BEAM = 6` by `evaluate`. Continue until no state has a legal action; return the action sequence of the best final state. Use `distinctRots` to avoid duplicate rotations.
- Willow pick, all levels except random: the legal target cell that maximises the opponent's `sum of need(station) over stations not in N` after planting; ties by smaller distance to an opponent loose end, then lower cell index. Random: uniform.
- Performance requirement: 100 complete strong-vs-strong games run in under 40 s on the build machine (test with a generous 90 s timeout). Avoid allocation in `analyze` hot paths if needed (typed arrays, union-find over 49 * 2 + 9 nodes).

`src/ai/variants.ts` exports weight sets for the degenerate-strategy checks: `noDeliveries` (`delivery 0, future 0`), `oneColour` (only colour `r` is valued), `noOrders` (`order 0`), `tidyOnly` (`loose` all 1.5, `mobility 0`), `haltLover` (`halt 3`).

### 4.3 Balance suite (`src/sim/`, `scripts/balance.ts`, `npm run sim`)

`runner.ts`: `playGame(seed, pair, swap, botA, botB): GameResult` and `runBatch(...)`. `metrics.ts` aggregates. `npm run sim` (= `tsx scripts/balance.ts --games 3000`) runs strong vs strong over all shipped pairs (games spread evenly, half swapped), the variant matches (600 games each, both seat orders), greedy vs strong (600), and writes `docs/BALANCE.md` and `docs/balance.json`.

Targets (strong vs strong unless noted). WS2 tunes until all hold, or records the miss and the reason in `docs/DEVIATIONS.md`:

| # | Metric | Target |
|---|---|---|
| B1 | Win share of map A, every shipped pair (1200 games) | 48-52% |
| B2 | Win share of seat 0 overall | 49-51% |
| B3 | Mean final score | 50-85 |
| B4 | Standard deviation of final score | 8-18 |
| B5 | Games decided by fewer than 5 points | 25-50% |
| B6 | Exact ties | under 7% |
| B7 | Strong beats greedy (win share) | at least 65% |
| B8 | Greedy beats random | at least 90% |
| B9 | Standard strong beats each of `noDeliveries`, `oneColour`, `tidyOnly`, `haltLover` | at least 65% each |
| B10 | Standard strong beats `noOrders` | 55-85% (orders matter but do not decide alone) |
| B11 | Point sources, share of positive points | deliveries 45-70%, orders 12-30%, halts 8-22% |
| B12 | Mean loose-end penalty | 2-8 |
| B13 | Skip rate per face (times the die showing that face was skipped / times rolled) | under 10% for every face; under 4% for `straight`, `curve` |
| B14 | Mean dice skipped per player per game | at most 1.5 |
| B15 | Each order: share of games (where it is in play) in which at least one player fulfils it | 25-92% |
| B16 | Each order: both fulfil in the same round, among games where it was fulfilled | under 55% |
| B17 | Mean colours delivering at game end | 2.2-3.6 |
| B18 | Mean round of first delivery | 2.0-4.0 |
| B19 | Wand usage: no single kind is more than 60% of wand placements | - |

### 4.4 What may be tuned, and how

Only WS2 (and WS5 during final tuning) changes numbers, only these, and each change is logged in `docs/DEVIATIONS.md`:

- `DELIVERY` (2-4), `HALT` (1-2), `ORDER_FIRST` (6-10), `ORDER_SECOND` (3-5), `LOOSE_END` (1-2);
- `ORDER_LONG_N` (11-17), `ORDER_TIDY_N` (8-12), and the thresholds "2" in `twoLines`, `twoBridges`, `twoTunnels`, `junctions`, "3" in `threeHalts`, "6" in `sixStations`;
- `TRACK_WEIGHTS`, `MAGIC_WEIGHTS` (integers 1-4);
- `MAPGEN.lakeCells`, `MAPGEN.forestCells` (2-5), the distance limits;
- bot weights and `BEAM`.

Not tunable without a `docs/requests/` note: grid size, rounds, dice count, the piece set, the legality rule, the willow rule, the Floo rule. An order that cannot reach B15 after tuning its threshold is removed from `ORDER_IDS` (the pool must keep at least 9) and the removal is logged.

Order of tuning: first make B13/B14 hold (weights, terrain counts), then B3/B11/B12 (point values), then B15/B16 (order thresholds), then regenerate maps (B1), then confirm B7-B10.

### 4.5 Report format (`docs/BALANCE.md`, generated; never hand-edited)

```
# Balance report
Generated: <ISO date>  commit: <short sha>  games: <n>  bot: strong (BEAM 6)
## Constants
<table: every constant of 4.4 with its final value>
## Targets
| # | Metric | Target | Result | Pass |
## Map pairs
| Pair | Games | Win share A | Mean A | Mean B | SD A | SD B | Loose A | Loose B |
## Faces
| Face | Rolled | Skipped | Skip rate | (wand rows: kind chosen, share) |
## Orders
| Order | In play | Fulfilled by >=1 | By both | Same round | Mean round of first |
## Score distribution
mean, sd, p10, p50, p90; histogram in 5-point buckets (text bars); share decided by <5; ties
## Variants
| Opponent | Games | Standard win share |
```

`docs/balance.json` holds the same numbers as one object `{ generated, commit, constants, targets: [{id, target, result, pass}], pairs, faces, orders, scores, variants }`.

---

## 5. Client: UX, rendering, the completion moment, audio

### 5.1 Screens and test ids

| Screen | Content | `data-testid`s |
|---|---|---|
| Title | Logo (hand-lettered title on a parchment ribbon, a little engine puffing sparkles), buttons | `title-screen`, `btn-together`, `btn-solo`, `btn-resume` (only when a saved solo game or seat exists), `btn-howto`, `btn-settings` |
| Lobby | Name field, "create", list of open rooms, code entry (4 boxes, `autocapitalize="characters"`, Latin letters; lower-case input is upper-cased), waiting view with the big room code | `lobby-screen`, `name-input`, `btn-create`, `room-item-<CODE>`, `code-input`, `btn-join`, `room-code`, `lobby-status` |
| Game | see 5.2 | `game-screen`, `board-own`, `board-opp-mini`, `board-opp-full`, `cell-<n>` (own board), `opp-cell-<n>` (expanded opponent board, used for the willow pick), `die-0`..`die-3`, `btn-rotate`, `btn-mirror`, `btn-confirm`, `btn-undo`, `btn-done`, `kind-<PieceKind>` (picker), `round-label`, `score-own`, `score-opp`, `done-own`, `done-opp`, `order-<OrderId>`, `score-sheet`, `net-banner`, `toast` |
| Results | Both final boards, winner ribbon, per-round table, loose-end penalty, buttons | `results-screen`, `winner`, `final-own`, `final-opp`, `btn-rematch`, `btn-home` |
| How to play | 6 swipeable cards from 8.3 with small animated SVG demos; shown automatically on first launch | `howto-screen`, `howto-next`, `howto-close` |
| Settings | name, sound, music, music source, haptics, train after the run, reduced motion, bot level, reset | `settings-screen`, `set-<key>` |

Flow: Title -> (Solo) Game; Title -> Lobby -> Game starts automatically when the second player sits down. After `over`: Results; Rematch needs both players (`rematch` flags), in solo it restarts at once.

### 5.2 Game screen layout (portrait first)

Top to bottom at 360x640 CSS px (the smallest supported size; nothing may scroll horizontally):

1. **Top bar** (56 px): opponent mini board (56x56, live, tap to expand as an overlay with `board-opp-full`), names with done indicators (a quill that wiggles while drawing with `n/4`, a wax-seal tick when done), both scores, `round-label` «Раунд 3 / 7».
2. **Orders strip** (40 px): three chips with icon, 0-3 progress dots, a tiny rosette showing who has it. Tap opens a sheet with the title, the description from 8.2 and the reward.
3. **Own board**: a square, side = `min(100vw - 16px, 100dvh - 56 - 40 - 132 - safe areas)`. SVG `viewBox="0 0 700 700"`, each cell 100 units.
4. **Tray** (132 px): four dice (56 px, used dice are dimmed and show a tick), then `btn-rotate`, `btn-mirror`, `btn-undo`, and a wide primary button that is `btn-confirm` («Намалювати») while a ghost is on the board and `btn-done` («Готово») otherwise. `btn-done` is disabled, with a hint, while a die that has a legal action is unused.

Landscape and desktop: board on the left (side = viewport height minus 16), a right column with opponent board (larger), orders and tray. Breakpoint: `(min-aspect-ratio: 1/1)`.

Interaction:

- The first unused die is auto-selected. Tapping a die selects it. For `wand`, `owl` and `tunnel` a small picker opens (`kind-*` buttons; wand: 9 kinds; owl: the distinct track faces of this round; tunnel: `tunnelS`, `tunnelC`).
- With a die and kind selected, the board marks every cell where **some** rotation is legal with a small gold dot.
- Tap a cell: a **ghost** of the piece appears there. Its rotation is the current rotation if legal there, otherwise the next legal rotation clockwise; if no rotation is legal the ghost is drawn red with a short shake and `invalid` sound. A legal ghost is drawn in gold ink.
- Tap the ghost again or `btn-rotate`: next rotation clockwise (legal or not; illegal shows red). `btn-mirror`: `mirrorRot`.
- `btn-confirm` (enabled only for a legal ghost) sends the `act` intent. The piece draws itself in ink (5.3).
- Drag: press on a die, drag over the board; the ghost follows the finger and snaps to the cell under it; releasing leaves the ghost there (confirm still needed). Dragging an existing ghost moves it.
- Floo: stations without a fireplace pulse green; tap one, confirm.
- Willow phase: the expanded opponent board opens automatically with the prompt from 8.1; legal cells have dots; tap, then confirm. Then a waiting line until the other player has picked. Both willows then sprout with a creak sound.
- `btn-undo`: short tap = `undo`; long press (600 ms) = `reset` after a confirm tooltip.
- Input is never blocked by animations.
- Errors from the session (`lastError`) show as a `toast` with the text from 8.1.

Platform (ported from racer `src/platform/viewport.ts`, `haptics.ts`): locked-zoom viewport meta, no double-tap zoom, no pull-to-refresh or overscroll bounce (`overscroll-behavior: none` and `touch-action: manipulation` on the root, `touch-action: none` on the board), no text selection or long-press callout, safe-area insets, `100dvh`. Haptics (when the setting is on): 8 ms on select, 15 ms on confirm, `[20, 40, 20]` on a completion, 30 ms on an error.

### 5.3 Visual identity

Mood: an enchanted map at dusk. The page background is a deep violet-blue night gradient with a few slow twinkling stars; the boards are sheets of warm parchment lying on it, with a deckled edge (SVG `feTurbulence` displacement on the border only) and a soft candle-light vignette. Everything on the parchment is drawn as ink.

Tokens (`src/styles/tokens.css`):

```
--night-1:#1d1733; --night-2:#33264f; --parchment:#f1e3c2; --parchment-shade:#dcc79a; --ink:#2b2140; --ink-soft:#5b4f73;
--gold:#e9b44c; --ember:#ff9d5c; --floo:#4fd08a; --lake:#7fb3c8; --forest:#557f4e;
--c-r:#c2402e; --c-g:#2f8a5f; --c-b:#3478c0; --c-y:#d8a11c;
--font-display:'Caveat', cursive; --font-body:'Alegreya', serif;
```

- Colour-blind safety: every colour always appears with its symbol: red = flame triangle ▲, green = leaf diamond ◆, blue = moon circle ●, yellow = star ★. Symbols are drawn on stations, passengers, order chips and score rows.
- Cells: faint dotted ink grid. Lake = hand-drawn wave strokes on a blue wash. Forest = three small ink fir trees on a green wash. Willow = a gnarled tree whose branches sway (2 s loop; still under reduced motion).
- Stations: little ink icons by place (castle with turrets for Hogwarts, village roofs, shop front, crooked many-storey house for the Burrow, round hut, old shack, bank columns, cauldron sign, three hoops, sweet jar, a plain house), a coloured banner with the symbol, the name in `--font-display` on tap/long-press and always on the expanded view. A connected station glows softly in its colour (platform lamps lit); a delivering pair glows stronger.
- Depot: a small brick arch with a clock and «9¾».
- Track: two ink rails with sleepers. Bridge: arches under the track. Tunnel: a stone portal at each exit, the track hidden between them. Halt: a short wooden platform with a lamp beside the track. Fireplace: a small hearth with a green flame next to the station.
- "Draws itself": a newly placed piece animates its rails with `stroke-dasharray`/`stroke-dashoffset` over 350 ms with a quill-tip sparkle, plus the `scribble` sound. Pieces of earlier rounds are slightly darker than this round's (so undoable pieces are visible).
- Loose ends get a tiny red buffer stop mark from round 5 on (a gentle warning).
- Dice: parchment-coloured cubes with ink icons of the piece (the same drawing code as the board at small scale); the magic die is midnight blue with gold ink. Roll animation: 500 ms tumble, staggered 80 ms, `dice` sound.
- Motion: 150-350 ms ease-out transitions. Reduced motion (OS setting or the game setting): no tumble, no draw-on, no sway, no sparkles; trains follow 5.4's fallback.
- Fonts are imported only from `@fontsource/caveat` (weights 500, 700; `cyrillic` and `latin` subsets) and `@fontsource/alegreya` (400, 700; `cyrillic`, `latin`).

All drawing code lives in `src/ui/board/` as pure functions from data to SVG path strings where possible (`trackPaths(kind, rot)`, `stationIcon(place)`), so the dice, the mini board and the big board share it.

### 5.4 The completion moment (must-have)

**What triggers it.** A *completion* happens the moment an action is accepted (at placement confirmation, not at round end), on either board, when comparing the board before and after:

- `pair`: a colour starts delivering (both its stations are now in N);
- `order`: one of the three orders becomes fulfilled for that player and was not fulfilled by them before;
- `loop`: `analysis.cycles` increased.

Engine (WS1), pure:

```ts
// completions.ts
export type Completion =
  | { kind: 'pair'; color: Color; from: number; to: number }     // station cells; `from` is the one nearer the depot along the network
  | { kind: 'order'; order: OrderId; from: number; to: number }  // from = depot cell, to = see below
  | { kind: 'loop'; cells: number[] };                           // the cells of the new cycle, in travel order, first = last
export function diffCompletions(map: MapDef, before: BoardState, after: BoardState, orders: OrderId[], ordersDone: Partial<Record<OrderId, number>>): Completion[];
// routes.ts
export interface RouteStep { cell: number; enter: Dir | null; exit: Dir | null; floo?: boolean }   // enter null at the start cell, exit null at the end cell; floo: this step jumps by fireplace to the next step
export function routeBetween(map: MapDef, board: BoardState, from: number, to: number): RouteStep[] | null;   // shortest path in the graph of 1.6, in cells
export function loopThrough(map: MapDef, board: BoardState, cell: number): number[] | null;
// path.ts
export interface PathSeg { kind: 'line' | 'arc' | 'jump' | 'hidden-line' | 'hidden-arc'; x0: number; y0: number; x1: number; y1: number; cx?: number; cy?: number; cw?: boolean; len: number; cell: number }
export interface TrainPath { segs: PathSeg[]; length: number; stops: { at: number; cell: number }[] }   // stops: distances of stations/halts on the path
export function buildPath(map: MapDef, board: BoardState, steps: RouteStep[]): TrainPath;
export function pointAt(path: TrainPath, dist: number): { x: number; y: number; angle: number; hidden: boolean };
```

- Order completions: `to` is Hogwarts for the two Hogwarts orders, otherwise the cell of the piece just placed (or the station that got the fireplace). If the same action also produced a `pair`, the order completion is merged into it (one run, then the order fanfare) instead of a second run.
- `routeBetween` does a breadth-first search over (cell, group) nodes and returns one step per cell. A train never reverses inside a cell. A Floo edge appears as a step with `floo: true` (the train sinks into green flames at one fireplace and rises from the other; `jump` segment, length 0, 400 ms pause).

**Path geometry (board units, cell = 100, cell origin top-left `(x*100, y*100)`).** Edge midpoints: N `(50,0)`, E `(100,50)`, S `(50,100)`, W `(0,50)`, centre `(50,50)`.

- Opposite sides (N-S or E-W): one straight `line` between the two midpoints, length 100.
- Adjacent sides: one quarter-circle `arc` of radius 50 centred on the cell corner shared by the two sides, length `25 * PI`. This is exactly how the rails are drawn, for every kind: a `switch` or `cross` traversal from one side to an adjacent side uses the same arc, so the train follows the drawn branch.
- Station or depot cell: `line` from the entry midpoint to the centre, then `line` from the centre to the exit midpoint (each 50). The centre is a stop. The first and last step use only the half they need.
- Tunnel pieces produce `hidden-line`/`hidden-arc` (the train fades out at the portal and back in at the other one). Bridges are normal segments; the UI adds a small vertical bob and a deeper rumble while on one.
- The path is **continuous**: each segment starts exactly where the previous one ended, and directions match at every cell border (always perpendicular to the border). The UI may render the whole thing as one SVG `<path>` and use the same data for motion; it must not use `getPointAtLength` for logic (so tests run in node).

**The playout (own board), in `src/ui/train/` driven by `src/game/completionDirector.ts`:**

1. *Departure* (about 600 ms): a full-size steam engine with one carriage appears at the start station; 2-4 little passengers hop on: students with trunks, an owl in a cage, a cat (three 6-shape SVG sprites, tinted with the route colour and carrying its symbol). Chuffs start slow and build up.
2. *Run*: the train moves along the path with **ease-in over the first 120 units, steady cruise, ease-out over the last 120 units**, and also eases down to 40% speed through intermediate stations and halts. Cruise speed = `clamp(path.length / 3.2 s, 180, 420)` units per second, so a run takes about 2.5-5 s whatever its length. The engine and the carriage are each positioned and rotated with `pointAt` (the carriage 55 units behind), so they bend through curves. Steam puffs and gold sparkles trail behind (pooled, at most 24 particles). The route's rails shimmer gold ahead of the train.
3. *Arrival*: a whistle, the station bell, passengers hop off with a small bounce, and a **score pop** rises from the station: «+3 щораунду» for a pair, «Замовлення! +8» (or «+4») for an order, «Коло!» for a loop. Haptic `[20, 40, 20]`.
4. *After the run* (setting `trainAfter`, default `ambient`): the big train shrinks to an **ambient train** (60% size, no carriage, 30% of cruise speed, no sound) that keeps riding back and forth over the delivering routes. With `parked` it stays standing at the destination with a wisp of steam.

Rules:

- **At most 2 ambient trains** on the own board and 1 on any mini board, however many routes exist. With `k` delivering colours: one ambient train if `k <= 2`, two if `k >= 3`. Train `i` tours the routes assigned to it (routes sorted by colour order r, g, b, y, dealt alternately) one after another: ride route end to end, pause 1.5 s, continue to the next via `routeBetween`. Ambient routes are recomputed when the board changes.
- Loop completion: the train does one lap of `cells`, starting from the piece just placed. No passengers; sparkles only.
- Completions queue (at most 3 waiting; more are dropped to their score pop only). The player can keep placing while a run plays.
- If the action that caused a completion is undone, any run in progress for it fades out in 200 ms and its ambient train is removed; sounds stop.
- Scores shown in pops are previews. Points are booked at round end as designed.
- **Opponent's board:** the same director runs for the opponent's completions. On the mini board the run is a mini train (no passengers, no particles except 4 steam puffs), with sound through the quieter `far` channel (30% gain, low-passed at 1.2 kHz, chuffs and whistle only). If the expanded opponent view is open, the full playout is shown there with the `far` sound.
- **Reduced motion:** no travel. The completed route is highlighted (gold stroke fading in and out, 900 ms), passengers appear at the destination without motion, the score pop shows, one whistle plays. No ambient train; a parked engine icon stands at the destination.

Audio coupling (see 5.6): on every animation frame the director calls `audio.chuff.setSpeed(id, v / cruise)` for the voice it started with `chuff.start()` at departure and stops with `chuff.stop(id)` 300 ms after arrival; the chuff rate follows the train's actual speed, so the build-up and slow-down are audible. The whistle is fired by the arrival event, never by a timer.

### 5.5 Round-end presentation

When the client sees `round` advance (or `over`), it plays, for both boards, in at most 2.5 s (skippable by tap):

- **Ticks, not replays.** Each ambient or parked train gives one quick "tick": a puff, a `tick` chime and a «+3» coin pop in the colour of each route it serves (staggered 220 ms). No route is travelled again for scoring.
- Each halt in N pops «+1».
- An order scored this round: the chip flips to a rosette with «+8»/«+4» and the `fanfare`.
- The passenger counter (a ticket-shaped score badge) rolls up to the new total; the opponent's does the same.
- A round summary `toast`: «Раунд 3: пасажири +6 · полустанки +2 · замовлення +8».
- Then the new dice tumble in. At game end the loose ends flash one by one with «-1» (max 1.5 s in total), then the Results screen.

`score-sheet` (tap a score): a table per round for both players with columns deliveries (with colour symbols), halts, orders, total, and at the end the loose-end line.

Other indicators: `net-banner` shows «З'єднання втрачено. Підключаємось…» while `link` is `reconnecting`, and «Суперник відключився - чекаємо» when the other seat is disconnected.

### 5.6 Audio (`src/audio/`)

Port racer's `audioManager.ts`, `sfx.ts`, `music.ts`, `fileMusic.ts`, `fakeAudio.ts` (the iOS-safe two-element A/B file player routed through WebAudio, unlock on every gesture until running, visibility suspend/resume). Remove `engineSound.ts`; add `chuff.ts`.

```ts
export type SfxName = 'click' | 'back' | 'dice' | 'scribble' | 'invalid' | 'undo' | 'done' | 'whistle' | 'bell'
  | 'chime' | 'tick' | 'fanfare' | 'floo' | 'willow' | 'coin' | 'win' | 'lose' | 'join' | 'leave';
export interface AudioManager {
  unlock(): void;
  setVolumes(v: { master: number; music: number; sfx: number; muted: boolean }): void;
  playSfx(name: SfxName, opts?: { intensity?: number; far?: boolean }): void;   // far = opponent channel: gain 0.3, low-pass 1200 Hz
  chuff: { start(o?: { far?: boolean }): number; setSpeed(id: number, speedFrac: number): void; stop(id: number): void };   // at most 2 voices; a third start steals the oldest
  playMusic(key: 'lobby' | 'journey'): void;
  setMusicSource(src: 'files' | 'box'): void;
  stopMusic(fadeMs?: number): void;
  suspend(): void; resume(): void;
}
```

Synthesis recipes (WebAudio; exact envelopes may be adjusted by ear, structure may not):

| Sound | Recipe |
|---|---|
| chuff | White-noise burst, band-pass 220-520 Hz (Q 1.2), attack 5 ms, decay 90 ms. Scheduled by a look-ahead scheduler at `rate = 1.5 + 6.5 * speedFrac` chuffs per second; every 4th chuff is 30% louder and 15% lower (the classic four-beat). Below `speedFrac 0.03` no chuffs. Gain 0.5 near, 0.15 far. |
| whistle | Two detuned square-ish tones (triangle + 3rd harmonic) at 740 and 932 Hz through a band-pass, pitch scooping up 4% over 80 ms, 650 ms, with a little noise breath; long-short pattern (450 ms, gap 80 ms, 180 ms). |
| bell | Station bell: sines at 1320, 1980, 2640 Hz with 700 ms exponential decay, struck twice 180 ms apart. |
| scribble | 3 short band-passed noise scratches (2-4 kHz) 60 ms apart, random pitch each. |
| dice | 4-5 low-passed noise clicks at random 40-90 ms spacing plus a soft wood thump. |
| chime / tick | Delivery chime: sine arpeggio C6-E6-G6, 70 ms apart. `tick`: the single top note, 60 ms. |
| fanfare | Order fanfare: triangle brass-like, notes G4 C5 E5 G5 (100 ms each) then a held C6 400 ms, with the `chime` on top. |
| floo | Downward filtered-noise whoosh 500 ms plus a soft sine sweep 600 to 200 Hz. |
| willow | Wood creak: sawtooth 70-110 Hz with slow wobble through a low-pass, 400 ms, and a thud. |
| coin, click, back, undo, done, invalid, win, lose, join, leave | Short tonal blips in the style of racer's `SFX_RECIPES` (reuse its helper functions). |

Music: copy `racer/public/music/pinewake.mp3` to `express/public/music/journey.mp3` (game) and `racer/public/music/menu.mp3` to `express/public/music/lobby.mp3` (title, lobby, results). Write `express/public/music/CREDITS.md` with the header paragraph of racer's `CREDITS.md` and these two rows (new file names, "Used for" updated): Long Road by oglsdl, https://opengameart.org/content/long-road ; Eyeless (Retrowave) by Never Sleep (multi-licensed; used under its CC0 option), https://opengameart.org/content/eyeless-retrowave . Default music volume 0.3.

Procedural fallback and the `box` source («Чарівна скринька»): adapt racer's `music.ts` generator to two keys (`lobby`, `journey`): tempo 84 bpm, 3/4 feel, sine + triangle "celesta" lead with a short decay, soft bass on beat 1, no drums, minor key with a raised 6th. It plays when a file fails to load (same rule as racer) or when the setting chooses it. Music ducks by 6 dB while a near chuff voice is running.

### 5.7 State and persistence (`src/state/`)

Port racer's `persistence.ts` pattern (versioned envelope, validation, `MemoryStorage`, `browserStorage()`, `parseSlot`, `?slot=`); use `StorageLike` from `shared/session.ts`. Keys: `chuh.settings`, `chuh.profile`, `chuh.solo`, `chuh.seat` (each with the optional `.slot` suffix).

```ts
export interface Settings { name: string; master: number; music: number; sfx: number; muted: boolean; musicSource: 'files' | 'box';
  haptics: boolean; trainAfter: 'ambient' | 'parked'; reducedMotion: 'auto' | 'on' | 'off'; botLevel: 'greedy' | 'strong'; seenHowTo: boolean }
// defaults: name 'Машиніст', master 0.8, music 0.3, sfx 0.8, muted false, musicSource 'files', haptics true, trainAfter 'ambient', reducedMotion 'auto', botLevel 'strong', seenHowTo false
export interface Profile { games: number; wins: number; best: number; lastSeed: number }
```

`store.ts`: one zustand store with `settings`, `profile`, `screen`, and the current `Session` snapshot.

### 5.8 Debug API (`?debug`, `window.__chuh`, `src/game/debugApi.ts`)

```ts
interface DebugApi {
  state(): SessionSnapshot;
  startSolo(o?: { seed?: number; bot?: 'greedy' | 'strong' }): void;
  fast(on: boolean): void;                 // no bot delays, animations finish instantly, completion runs resolve in one frame
  legal(die: 0 | 1 | 2 | 3): Action[];      // legal actions of my seat for that die right now
  playRound(): Promise<void>;              // the strong bot plays my current phase (willow pick or all dice) and presses Done; resolves when the intents are accepted
  playToEnd(): Promise<void>;              // solo only
  completions(): { seat: Seat; kind: string; played: 'run' | 'highlight' | 'pop' }[];   // log of completion moments since page load
  trains(): { board: 'own' | 'opp'; mode: 'run' | 'ambient' | 'parked'; x: number; y: number }[];
  audioLog(): { name: string; t: number; far: boolean }[];   // sfx and chuff start/stop events, for tests
  net: { cut(ms: number): void };
}
```

URL flags: `?debug`, `?seed=<int>`, `?slot=<a-z0-9>`, `?pair=<id>` (force a map pair in solo), `?room=<CODE>` (prefill the join code).

---

## 6. Hub and online play

### 6.1 Server (`express/server/`)

Port from racer: `static.ts` (unchanged behaviour including HTTP Range for audio on iOS, content types, traversal and symlink checks, 503 hint when `dist` is missing), `lanInfo.ts` (`lanUrls`, `bannerLines`), `qrcode-terminal.d.ts`, and the structure of `hub.ts` (`startHub(opts)`, `parseArgs`, CLI entry guard, `/healthz` returning `ok`, upgrade only on `/ws`, `MAX_BUFFERED` cut-off, SIGINT/SIGTERM, `uncaughtException` log).

- `hub.ts` options: `--port <n>` (default 5191, env `PORT`, `0` = random), `--host <addr>` (default `0.0.0.0`), `--no-static`, `--no-qr`, `--dist <dir>`, `--data <dir>` (default `express/.rooms`), `--no-save`. `startHub` returns `{ port, urls, stats(): { rooms: number; sockets: number }, close(): Promise<void> }`. `WebSocketServer({ noServer: true, maxPayload: WIRE_LIMITS.frameBytes })`.
- Banner (Ukrainian, with the QR of the first URL): title «ЧУХ-ЧУХ ЕКСПРЕС», the URLs, then «Обидва телефони мають бути в цій самій мережі Wi-Fi.», «Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).», «Не закривайте це вікно, поки граєте.»
- `rooms.ts`: `class Rooms` with **no socket code** (unit-testable; `hub.ts` only adapts sockets):

```ts
export interface Conn { receive(data: unknown): void; close(): void }
export class Rooms {
  constructor(o: { store: RoomStore | null; now?: () => number; random?: () => number; pairs?: MapPair[] });
  connect(send: (frame: string) => void, kill: () => void): Conn;
  tick(): void;                 // ping / dead-socket / idle-room sweep; hub calls it every second
  stats(): { rooms: number; sockets: number };
  dispose(): void;
}
```

Room rules:

- `create`: makes a room with a fresh 4-letter code (from `ROOM_CODE_ALPHABET`, not in use), seats the sender at seat 0, replies `seated` (with a 24-hex-char token from `crypto.randomBytes`) and `state`. At most 20 rooms (`limit_reached`).
- `join`: code is upper-cased; unknown -> `no_room`; both seats taken -> `room_full`. Seats the sender at seat 1. When the second seat is first filled the hub starts the game: `seed = random 31-bit int`, `{ pair, swap } = pairForGame(seed, 0)`, `newGame`.
- `rejoin`: the token must match a seat of that room (`bad_token` otherwise). The new socket replaces the old one for that seat (the old one is closed). Reply `seated` + `state`.
- `intent`: only from a seated socket (`not_in_room`); `applyIntent` with the socket's seat; on error reply `rejected`; on success `rev += 1`, broadcast `state` (each receiver gets `redactFor` its seat), schedule a save.
- `rematch`: only in phase `over`; sets the sender's flag; when both are set: `gamesPlayed += 1`, new seed, `pairForGame(firstSeed, gamesPlayed)`, `newGame`, flags cleared.
- `leave` or socket close: the seat stays reserved (`connected: false`); the game simply waits. A room is deleted when it has been idle for 24 h, or when the game is `over` (or never started) and both seats are disconnected for 10 minutes.
- Names: trimmed, control characters removed, cut to 16 characters; empty -> «Машиніст».
- Validation: every frame is parsed defensively (object, known `t`, field types, integer ranges for `cell` 0..48, `die` 0..3, `rot` 0..3, known `kind`). Anything else -> `rejected bad_frame`. A wrong `v` -> `rejected bad_version` and close. Rate limit: token bucket 20/s, burst 40, excess -> `rejected rate_limited` at most once per second. No frame may throw.
- Liveness: `ping` every 5 s; a socket silent for 15 s is terminated.
- Sockets not in a room receive `rooms` (rooms with a free seat 1 and a connected seat 0) on connect and on every change.
- `store.ts`: `class RoomStore { constructor(dir); load(): SavedRoom[]; save(room: SavedRoom): void; remove(code): void }`. One file `<CODE>.json` per room holding `{ v: 1, code, seats: [{ name, token }...], game: encodeGame text or null, rematch, gamesPlayed, firstSeed, savedAt }`. Writes are atomic (write `<CODE>.json.tmp`, then `rename`) and debounced 200 ms per room, flushed on `close()`. On start the hub loads every file, drops rooms older than 24 h or failing `decodeGame`, and restores the rest with both seats disconnected. So after a laptop restart both phones reconnect, `rejoin` with their tokens, and the game continues at the same round. `.rooms/` is in `.gitignore`.

### 6.2 Client net (`src/session/socket.ts`, `onlineSession.ts`)

- `socket.ts`: a small reconnecting WebSocket wrapper following racer's `lanAdapter.ts` patterns: injectable `WebSocket` constructor and timers for tests; URL `ws(s)://<location.host>/ws`; backoff 250, 500, 1000, 2000, then every 3000 ms with up to 20% jitter; a watchdog treats 8 s without any frame as a dead link; replies `pong` to `ping`; `pagehide` closes with code 1000; `debugCut(ms)` drops the link for tests.
- `onlineSession.ts`: on every (re)open send `hello`; if storage has `chuh.seat = { code, token }` send `rejoin` (on `no_room`/`bad_token` clear it and go to `idle`). `link` is `reconnecting` while the socket is down (debounced: shown after 1.5 s). Intents sent while the link is down are dropped and the UI controls are disabled (the banner explains). On `seated` store `chuh.seat`. On `state` replace the snapshot. No optimistic updates: on a LAN the round trip is a few milliseconds, and the hub is the truth.
- Solo needs no hub: `createLocalSession`. The Title screen shows the "together" button always; if the hub is unreachable the lobby shows the hint from 8.1.

Development with Vite: `vite.config.ts` as racer's, with dev port 5193, preview 4193, proxy `/ws` to `ws://localhost:5191`. `npm run hub` = `tsx server/hub.ts --no-static`; `npm run lan` = `npm run build && tsx server/hub.ts`.

The LAN page is plain http, so not a secure context: no service worker, no `crypto.randomUUID` (use `crypto.getRandomValues`), no Wake Lock. WebAudio, WebSocket, localStorage and vibration work.

---

## 7. Workstreams

Effort guide: the whole project is about half of racer. Six workstreams, WS0 to WS5.

### 7.0 Rules for every workstream

- Order: WS0 part A alone. Then WS1 and WS0 part B in parallel. Then WS2, WS3, WS4 in parallel. Then WS5.
- Touch only files your workstream owns (2.1). Never edit `src/shared/**` after WS0. If a shared type or another module's API must change, write `docs/requests/<ws>-<topic>.md`, work around it inside your own folder, and WS5 reconciles. Every deliberate departure from this plan goes into `docs/DEVIATIONS.md` (what, why).
- Keep the signatures of 2.2-2.5 and 5.4, 5.6, 5.8 exactly. Extra exports inside your folder are fine.
- Commands from `express/`: `npm install` (WS0 only; later `npm ci` only if `node_modules` is missing), `npm run typecheck`, `npm test`, `npm run build`. Never run `playwright install`. A workstream is done when typecheck passes, its own tests pass and the whole unit suite is green.
- Several agents share one working tree: while iterating run only your tests (`npx vitest run src/<folder>`); commit only your paths (`git add express/<paths>`); do not reformat files you do not own; do not push unless told.
- TypeScript strict, no `any` in public signatures, no default exports, no dependencies beyond 7.1.
- UI text only from `src/content/uk.ts`. If a string is missing, add it to your own file in the same tone and list it in `docs/requests/` for WS5 to move.
- No emoji in code or UI. `npm test` (all unit tests) must stay under 120 s.

### 7.1 WS0 - Foundation (part A: Sonnet; part B: Haiku)

**Part A (Sonnet, first and alone).** Owns the config files, `src/shared/**`, `src/content/places.ts`, `src/content/uk.ts`, the placeholder `mapPairs.json` + `maps.ts`, `main.tsx`, `App.tsx` (a placeholder that renders the title text), stubs for every `index.ts` in 2.3/2.4/5.6 that throw `new Error('not implemented')`.

- `package.json`: name `chuh-chuh-express`, `"type": "module"`, scripts `dev`, `build` (`tsc -b && vite build`), `preview`, `typecheck`, `test` (`vitest run`), `test:e2e` (`playwright test`), `sim` (`tsx scripts/balance.ts --games 3000`), `maps` (`tsx scripts/gen-maps.ts`), `hub`, `lan`. Dependencies: `@fontsource/caveat` 5.3.0, `@fontsource/alegreya` 5.3.0, `qrcode-terminal` 0.12.0, `react` 18.3.1, `react-dom` 18.3.1, `ws` 8.23.1, `zustand` 4.5.5. Dev dependencies exactly as racer's `package.json`.
- `vite.config.ts`: copy racer's; ports as in 6.2; `test.include` = `['src/**/*.test.ts', 'server/**/*.test.ts']`, `testTimeout: 120000`.
- `playwright.config.ts`: copy racer's; `E2E_PORT` default 4191; web server command `npx vite build && npx tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr --data .rooms-e2e`; projects: `desktop` (1280x800, `grepInvert: /@portrait/`), `portrait` (Pixel 7, chromium, `grep: /@portrait/`), `small` (viewport 360x640, `isMobile`, `hasTouch`, `grep: /@small/`); `workers: 2`.
- `tsconfig*.json`: copy racer's; add `scripts` to the node config's `include`.
- `index.html`: `lang="uk"`, the viewport meta from racer, theme colour `#1d1733`, title «Чух-Чух Експрес», manifest and icons. `favicon.svg`/`icon.svg`: an original little steam engine in gold on night blue.
- `.gitignore`: `node_modules`, `dist`, `.rooms`, `.rooms-e2e`, `test-results`.
- `src/content/uk.ts`: every string of section 8 as a typed constant object `UK`. `places.ts`: `PLACES: Record<PlaceId, { name: string; icon: IconId }>` and `DEPOT_NAME`.
- `src/shared/imports.test.ts` (2.1) and `rng.test.ts` (determinism: fixed seeds give fixed first values; `rollRound`-style weighted picks match the weights within 1% over 120000 draws).

Acceptance: `npm install`, `npm run typecheck`, `npm test`, `npm run build` all succeed; the placeholder page shows the title in Caveat with Cyrillic glyphs.

**Part B (Haiku, in parallel with WS1): mechanical ports.** Owns `src/state/**`, `src/platform/**`, `src/audio/**`, `public/music/**`, `server/static.ts`, `server/lanInfo.ts`, `server/qrcode-terminal.d.ts` and their tests.

- Copy the racer files named in 5.6, 5.7, 5.2 (platform) and 6.1 together with their tests; rename `afterglow` keys to `chuh`; replace the banner text (6.1); replace `Settings`/`Profile` with 5.7 (sanitisers clamp numbers to 0..1 and reject unknown enum values); replace the SFX table and music keys with 5.6; implement `chuff.ts` from its recipe with the look-ahead scheduler pattern used in racer's `music.ts`.
- Tests (adapt racer's, using `fakeAudio.ts`): every `SfxName` schedules at least one node and never throws; `far` routes through the low-pass and the 0.3 gain; chuff: at `setSpeed 0.5` the scheduler emits 4.75 +/- 0.3 chuffs per simulated second, at speed 0 none, every 4th is accented, `stop` silences within 150 ms, a third voice steals the oldest; file music falls back to procedural on load failure; persistence round trip, corrupted JSON falls back to defaults, slot keys; `static.ts` Range tests (`206`, `416`, suffix ranges); `lanInfo` tests.

Acceptance: typecheck and those tests pass; the music files exist with `CREDITS.md`.

### 7.2 WS1 - Engine (Sonnet)

Owns `src/engine/**`. Implements 1.x, 2.3 and the engine part of 5.4.

Required tests (each bullet is at least one `describe`):

- **Pieces:** `exitsOf` for all 9 kinds x 4 rotations against a hand-written table; `mirrorRot` equals the left-right flip for all 36 cases; `distinctRots`.
- **Legality:** each terrain x kind combination; the connection rule against a station, the depot, a piece exit, a blank piece side (not a connection), the board edge; pieces of the same round count; occupied cells.
- **Every die face:** for each track face and each magic face a scripted round: `kindsForDie`, a legal `act`, the `die_used`, `bad_kind`, `illegal_cell` errors; owl with duplicate track faces; wand with all 9 kinds; tunnel on forest, willow and plain; bridge on lake and plain; Floo on a station, on a station that has one (illegal), on the depot (illegal).
- **Willow phase:** legal targets, depot-adjacent cells excluded, hidden pick in `redactFor`, both applied at once, auto-pass with no legal target, the magic die counts as used afterwards.
- **Undo/reset/done:** stack order; `must_place` when a die still has a legal action; skip with no penalty when none; `already_done`.
- **Graph and deliveries:** hand-built boards for: a pair connected by track; through another station; through `cross`; **not** through the two separate groups of a `dcurve`; via Floo; a pair connected to each other but not to the depot (does not deliver); halts in and out of N; loose ends at an edge, at empty terrain, at a blank side; `cycles` 0, 1 and 2.
- **Every order detector:** for each of the 12 a board that just fulfils it and one that just fails; `progress` is monotone on a scripted build and is 1 exactly when fulfilled; `drawOrders` never returns two orders of one group and is deterministic.
- **Order rewards:** first alone 8; second in a later round 4; both in the same round 8 and 8; never twice.
- **End of game:** final score, loose-end penalty, floor at 0, each tie-breaker, the shared win.
- **Serialisation:** `decodeGame(encodeGame(g))` deep-equals `g` for states in every phase; malformed inputs (truncated, wrong types, out-of-range cells, 9 stations) return null.
- **Determinism and fuzz:** the same seed and intents give byte-identical states; 300 random-bot games finish in phase `over` with no thrown error and with `applyIntent` never mutating its input (deep-freeze the input in the test); 5000 random garbage intents never throw.
- **Routes and paths (5.4):**
  - for every kind, every rotation **and its mirror** (`mirrorRot`), and every ordered pair of exits within one group: `buildPath` for a 3-cell route through that piece yields segments where each starts where the previous ended (distance < 0.001), the heading at each cell border is perpendicular to the border, and the length is 100 (opposite) or `25 * PI` (adjacent);
  - `pointAt` is continuous: sampling a path every 2 units never moves more than 2.01 units between samples (except across a `jump`);
  - station cells produce a stop at the centre; tunnels produce hidden segments; a Floo route contains exactly one `jump` between the two fireplaces;
  - `routeBetween` returns the shortest route, never passes between the two groups of a `dcurve`, and returns null when not connected;
  - `diffCompletions`: a pair, an order, a loop, pair + order merged, nothing on an ordinary placement, and the inverse (undo) yields nothing.

Acceptance: all of the above green; `npx vitest run src/engine` under 30 s; no import outside `shared`.

### 7.3 WS2 - Maps, bots, balance, solo session (Sonnet)

Owns `src/content/mapgen.ts`, `fairness.ts`, `mapPairs.json`, `maps.ts`, `src/ai/**`, `src/sim/**`, `src/session/localSession.ts`, `scripts/**`, `docs/BALANCE.md`, `docs/balance.json`.

Steps: (1) bots and `evaluate`; (2) generator and metrics; (3) the sim runner and metrics; (4) first `npm run sim` on placeholder maps and tuning by 4.4; (5) `npm run maps` to produce the 12 pairs; (6) final `npm run sim`, commit the report; (7) `localSession.ts`.

Tests:

- Generator: 200 seeds each give a map that satisfies every rule of 3.1 (one assertion per rule); determinism; `generatePair` maps differ under all 8 symmetries; metrics on two hand-made maps.
- Fairness filter: a pair made of one map twice has win share 50% +/- 4 over 300 greedy games; an obviously unfair pair (one map with every same-colour pair 4 apart and near the depot, the other at 9 and far) is rejected at stage 1; identical dice on both seats (assert on `rollRound`).
- Shipped pairs (fast check inside `npm test`): every pair in `mapPairs.json` passes 3.1, has `stats` with `winShareA` in 0.48-0.52 and `games >= 1200`, and a 100-game greedy re-run gives a win share in 0.38-0.62.
- Bots: every intent list from `botRound` is accepted by `applyIntent` over 100 games per level; the strong bot never leaves a die unused that has a legal action; performance bound of 4.2; strong beats greedy at least 60% over 200 games; greedy beats random at least 85% over 200.
- `sim.test.ts` (smoke, 200 games): metrics object has every field of 4.5; scores are within 0-200.
- Local session: a full solo game with `fast` reaches `over`; the bot's intents arrive one by one through `subscribe`; save and resume mid-round restores the same state; the bot plays the willow phase.

Acceptance: tests green; `mapPairs.json` holds 12 stage-3 pairs; `docs/BALANCE.md` exists in the format of 4.5 with every target either passing or explained in `docs/DEVIATIONS.md`.

### 7.4 WS3 - Hub and online session (Sonnet)

Owns `server/hub.ts`, `rooms.ts`, `store.ts`, their tests, `src/session/onlineSession.ts`, `socket.ts` and tests.

Tests:

- `rooms.test.ts` (no sockets): create/join/auto-start; `no_room`, `room_full`, `limit_reached`; each client receives a state redacted for its own seat; intents from the wrong phase or seat are rejected and change nothing; a full scripted game with two bot-driven fake clients reaches `over` with identical final states on both sides; rematch needs both flags and swaps the maps; rejoin with a good and a bad token; the old socket is replaced; idle sweep with a fake clock; rate limit.
- **Fuzz:** 20000 random frames (random JSON, wrong types, huge strings, valid frames in random order, binary data) against one `Rooms` instance: no throw, no room state that fails `decodeGame(encodeGame(game))`, memory of rooms stays bounded.
- `store.test.ts`: save/load round trip in a temp dir; atomic write leaves no `.tmp`; a corrupted file is skipped; rooms older than 24 h are dropped.
- **Autosave and restore:** start `startHub` on port 0 with a temp `--data`, play 3 rounds through real `ws` clients, `close()`, start a new hub on the same dir, `rejoin` both seats, check the round and boards are intact, finish the game.
- `hub.test.ts`: `/healthz`, static serving and 503 without `dist`, upgrade only on `/ws`, oversize frame closes the socket, `parseArgs` (default port 5191).
- `socket.test.ts` / `onlineSession.test.ts` with a fake WebSocket: backoff sequence, watchdog, `pong`, rejoin after reconnect, cleared seat on `bad_token`, `link` transitions, intents dropped while down.

Acceptance: tests green; `npm run lan` prints the banner with a URL on port 5191 and `/healthz` answers `ok`.

### 7.5 WS4 - UI, rendering, completion moment (Sonnet; the largest workstream)

Owns `src/ui/**`, `src/styles/**`, `src/game/**`, `App.tsx`, `main.tsx`. Implements 5.1-5.5 and 5.8 against the `Session` interface (start with `createLocalSession`; the online session plugs in unchanged).

Logic that must be unit-tested without a DOM (plain functions in `src/ui/train/motion.ts`, `src/game/completionDirector.ts`, `src/ui/board/ghost.ts`):

- `speedAt(dist, path, cruise)`: ease-in over the first 120 units, ease-out over the last 120, 40% dip at intermediate stops, never 0 between the ends, total run time within 2.2-5.5 s for path lengths 150-2500.
- The director, fed a sequence of snapshots: emits one run per completion at the moment the action appears (not at round end); merges pair + order; queues at most 3; cancels on undo; assigns at most 2 ambient trains on the own board and 1 on the mini board for 1, 2, 3 and 4 delivering colours; produces only `highlight` plays under reduced motion; marks opponent plays as `far`; at round end emits ticks and no runs.
- Chuff coupling: with a fake audio manager, `setSpeed` is called every frame with `v / cruise`, `whistle` is played exactly once per run and only on the arrival event.
- Ghost logic: first-legal-rotation rule, rotate, mirror, legal dots.

Acceptance (checked by WS5's e2e and by a manual pass with screenshots at 360x640, 412x915 and 1280x800 saved to `docs/screens/`):

- A1. No horizontal scroll and no clipped control at 360x640; the board side is at least 328 px there.
- A2. Placing a piece: select, tap, rotate, mirror, confirm, undo all work by tap and by drag.
- A3. **Completion moment:** connecting a same-colour pair makes the train run along the new route immediately (before Done), following the rails through curves, switches, bridges and tunnels, with passengers boarding and alighting, a chuff that builds up, a whistle on arrival and a score pop. Fulfilling an order and closing a loop trigger their variants.
- A4. After a run the train becomes a slow, silent ambient train by default, or stays parked with the other setting; never more than 2 ambient trains on the own board.
- A5. Round end shows ticks and counters within 2.5 s and never replays whole routes.
- A6. The opponent's completions show a mini run on the mini board with the quieter `far` sound.
- A7. Reduced motion: route highlight instead of travel; no draw-on, no sparkles.
- A8. All text is Ukrainian from `uk.ts`; every colour is accompanied by its symbol.
- A9. How-to appears on first launch only; settings persist.
- A10. 60 fps is not required, but a run on a mid-range phone must not allocate per frame (particle pool) and must use `transform` updates only.

### 7.6 WS5 - Integration, e2e, final balance, delivery (Sonnet; the README step may be given to Haiku)

Owns `e2e/**`, `README.md`, `docs/DEVIATIONS.md`, and may edit any file to reconcile `docs/requests/*`.

1. Reconcile requests; wire the online session into the UI; make typecheck, unit tests and build green together.
2. e2e specs (use `?debug`, `fast(true)` where noted; two **browser contexts** for hub specs, as racer's co-op specs do):
   - `solo.spec.ts`: start solo with `?seed=7`, play round 1 by real taps on `die-*`, `cell-*`, `btn-confirm`, `btn-done` (use `__chuh.state()` and the engine's legal actions exposed through the debug API to choose cells), then `playToEnd()`; results screen shows a winner and totals equal to `state().game.final`.
   - `completion.spec.ts`: with a fixed seed and `?pair=`, bot-play until `completions()` has a `pair` entry (not `fast`); assert a `run` was played, `trains()` shows a train whose position changes between two samples, then `mode: 'ambient'` afterwards; `audioLog()` contains a chuff start, a `whistle` after it and a chuff stop; with the `parked` setting the train is `parked`; with reduced motion (`page.emulateMedia({ reducedMotion: 'reduce' })`) the play is `highlight` and no train moves.
   - `hub-game.spec.ts`: page A creates a room, page B joins via the list (second variant: by typing the code); each sees the other's name; A places one piece and B's `board-opp-mini` shows it before A presses Done (assert through the DOM: a piece element inside `board-opp-mini`); then both `playRound()` for 7 rounds, including any willow phase; both reach Results with the same scores; rematch by both starts a new game with swapped maps.
   - `reconnect.spec.ts`: mid-game `net.cut(4000)` on A: `net-banner` appears and disappears, the state is intact, play continues; reload page B: it rejoins the same seat automatically.
   - `layout.spec.ts` `@portrait` and `@small`: title, lobby, game, how-to, settings and results have `scrollWidth <= clientWidth`, the board and all tray buttons are inside the viewport, the pinch-zoom guard meta is present.
3. Final balance: run `npm run sim`; if a target fails, tune by 4.4 (and re-run `npm run maps` if constants that affect maps changed); commit `docs/BALANCE.md` and `docs/balance.json`.
4. Play-length check: one scripted hub game with realistic bot delays must fit the 15-20 minute design (7 rounds x about 2 minutes); report the measured presentation overhead per round (must be under 12 s).
5. Delivery:
   - `express/README.md` in the structure of `racer/README.md`: what the game is (in Ukrainian first, then a short English section for development); **«Гра вдвох на двох телефонах (домашній Wi-Fi)»** with the exact commands `git clone https://github.com/ChonkaWork/YearPercentageBot.git`, `cd YearPercentageBot`, `git checkout claude/ashen-veil-deckbuilder-bplziz`, `cd express`, `npm ci`, `npm run lan`; the printed address `http://192.168.x.y:5191/` and the QR code; steps (name, create, tap the room or type the code); iPhone "Add to Home Screen"; troubleshooting in racer's order (same network, firewall, AP isolation or a phone hotspot, `npm run lan -- --port 5192`, keep the laptop awake; after a laptop restart just run `npm run lan` again and the game resumes); solo; the rules in short (from 8.3); development commands (`npm run dev` + `npm run hub`, `typecheck`, `test`, `sim`, `maps`, `npx playwright test --trace off`); URL flags; credits (code-drawn original art; fan project note: a private, non-commercial fan game, not affiliated with or endorsed by the rights holders; fonts Caveat and Alegreya under the SIL Open Font License; music rows from `public/music/CREDITS.md`).
   - Verify by running `npm run lan -- --port 5191 --no-qr` and loading `http://127.0.0.1:5191/` in Playwright (title visible, `/healthz` ok, `/music/journey.mp3` answers a Range request with 206).
   - Commit everything under `express/` on the branch (push only if the coordinator asks).

Acceptance: typecheck, `npm test`, `npm run build`, `npx playwright test --trace off` all green; the README exists; `docs/BALANCE.md` is final.

---

## 8. Ukrainian text (`src/content/uk.ts`)

### 8.1 Interface strings

| Key | Text |
|---|---|
| title | Чух-Чух Експрес |
| subtitle | Grisha Potter and the Enchanted Railway |
| tagline | Малюй колію, вези чарівників, обжени кохану людину на один вагон. |
| btnTogether | Грати вдвох |
| btnSolo | Сам проти бота |
| btnResume | Продовжити подорож |
| btnHowTo | Як грати |
| btnSettings | Налаштування |
| lobbyName | Як тебе звати, машиністе? |
| lobbyCreate | Створити гру |
| lobbyOpen | Відкриті ігри |
| lobbyNone | Поки що нікого. Створи гру або попроси код. |
| lobbyCode | Маю код |
| lobbyJoin | Приєднатися |
| lobbyWaiting | Чекаємо другого машиніста… Код гри: |
| lobbyNoHub | Не бачу хаба. Запусти на ноутбуці `npm run lan` і відкрий адресу з термінала. |
| roundLabel | Раунд {n} / 7 |
| confirm | Намалювати |
| done | Готово |
| doneHint | Спершу використай усі кубики, які можна поставити |
| rotate | Обернути |
| mirror | Віддзеркалити |
| undo | Стерти останнє |
| resetAsk | Стерти весь раунд? |
| drawing | малює… {n}/4 |
| isDone | готово |
| waitingOpp | Чекаємо, поки {name} домалює |
| willowPrompt | Войовнича верба! Обери клітинку на мапі суперника |
| willowWait | Вербу посаджено. Чекаємо на суперника… |
| willowGrew | На обох мапах виросла верба. Проїхати можна лише тунелем. |
| skipNote | Цей кубик нікуди поставити - пропускаємо без штрафу |
| popPair | +{n} щораунду |
| popOrder | Замовлення! +{n} |
| popLoop | Коло! |
| roundToast | Раунд {n}: пасажири +{d} · полустанки +{h} · замовлення +{o} |
| sheetTitle | Квиткова відомість |
| sheetDeliveries | Пасажири |
| sheetHalts | Полустанки |
| sheetOrders | Замовлення |
| sheetLoose | Колії в нікуди |
| sheetTotal | Разом |
| netLost | З'єднання втрачено. Підключаємось… |
| oppLost | Суперник відключився - чекаємо |
| resultsWin | Перемога! Гріша Поттер знімає кашкета |
| resultsLose | Цього разу швидший {name}. Реванш? |
| resultsTie | Нічия - обидва машиністи молодці |
| rematch | Реванш (міняємось мапами) |
| rematchWait | Чекаємо згоди суперника… |
| home | На головну |
| botName | Бот Добрик |
| defaultName | Машиніст |
| depot | Платформа 9¾ |
| colours | r: Червоні (полум'я), g: Зелені (листок), b: Сині (місяць), y: Жовті (зірка) |
| err.must_place | Ще є кубик, який можна поставити |
| err.illegal_cell | Сюди не можна: колія має до чогось приєднатися |
| err.die_used | Цей кубик уже використано |
| err.room_full | У цій грі вже двоє |
| err.no_room | Гри з таким кодом немає |
| err.generic | Щось пішло не так. Спробуй ще раз |
| set.name / sound / music / musicSource / haptics / trainAfter / reducedMotion / botLevel / reset | Ім'я / Звуки / Музика / Джерело музики (Записи · Чарівна скринька) / Вібрація / Потяг після рейсу (Тихо катається · Стоїть на станції) / Менше анімацій (Як у системі · Так · Ні) / Бот (Простий · Сильний) / Скинути все |

Piece and face names: as in the tables of 1.2 and 1.3. Face hints (shown in the picker and on long-press of a die): bridge «Пряма колія. Єдине, що можна класти на озеро»; tunnel «Пряма або поворот. Єдине, що проходить крізь ліс і під вербою»; wand «Будь-який шматок колії на твій вибір»; owl «Повтори один із трьох кубиків колії цього раунду»; floo «Постав камін на станції - вона одразу з'єднана з Платформою 9¾»; willow «Посади вербу на мапі суперника».

Places: hogwarts «Гоґвортс», hogsmeade «Гоґсмід», diagon «Алея Діаґон», burrow «Барліг», hagrid «Хатина Геґріда», shack «Верескли́ва Халупа», godric «Ґодрикова Долина», gringotts «Ґрінґотс», cauldron «Дірявий Казан», quidditch «Квідичне поле», honeydukes «Медові руці», privet «Тисова вулиця, 4».

### 8.2 Order descriptions

| Order | Description |
|---|---|
| twoLines | Перевозь пасажирів двох кольорів одночасно. |
| fourColours | З'єднай пари станцій усіх чотирьох кольорів. |
| sixStations | Доїдь від Платформи 9¾ до шести станцій. |
| directHogwarts | Проклади колію від Платформи 9¾ до Гоґвортсу. Камін не рахується! |
| hogwartsLoop | Збудуй коло, яке виїжджає з Гоґвортсу й повертається до нього з іншого боку. |
| twoBridges | Два мости над Чорним озером у твоїй мережі. |
| twoTunnels | Два тунелі крізь Заборонений ліс (або під вербою) у твоїй мережі. |
| junctions | Дві стрілки чи хрестовини, у яких жоден кінець не висить у повітрі. |
| longLine | Чотирнадцять шматків колії в одній мережі з Платформою 9¾. |
| threeHalts | Три полустанки у твоїй мережі. |
| tidy | Десять шматків колії в мережі й не більше однієї колії в нікуди на всій мапі. |
| square | Станція, до якої колії підходять із трьох боків. |

Reward line under every order: «Перший машиніст отримує 8, другий - 4. Упоралися в одному раунді - обоє по 8.» (Numbers in the descriptions and here are rendered from the constants, so tuning keeps the text true.)

### 8.3 How to play (six cards)

1. **Усі на борт!** «Ви - двоє машиністів чарівної залізниці. У кожного своя мапа 7×7 і сім раундів, щоб розвезти чарівників. Мапи різні, але чесні: їх перевірили тисячі ботів.»
2. **Кубики.** «Щораунду падають чотири кубики: три колійні й один чарівний. Вони однакові для обох. Намалюй усі чотири на своїй мапі: обери кубик, тицьни клітинку, оберни, якщо треба, і натисни "Намалювати". Помилився - стирай, поки не натиснув "Готово".»
3. **Куди можна.** «Новий шматок має хоч одним кінцем торкатися твоєї колії, станції або Платформи 9¾. На озеро лягає тільки міст, крізь ліс і під вербою проходить тільки тунель. Якщо кубик нікуди не стає, він пропадає без штрафу.»
4. **Пасажири.** «Потяг виїжджає з Платформи 9¾. Щойно він може доїхати до обох станцій одного кольору, ця пара щораунду дає 3 пасажири. Що раніше з'єднаєш, то більше раундів вона працює. Кожен полустанок у мережі дає ще 1 пасажира за раунд.»
5. **Чари.** «Камін з'єднує станцію з платформою без жодної колії. Паличка малює що завгодно. Сова повторює колійний кубик. А Войовничу вербу ти садиш на мапі суперника - вибач, кохання, це залізниця.»
6. **Замовлення й фінал.** «У кожній грі три замовлення. Хто виконає першим, отримує 8, другий - 4. Наприкінці кожна колія в нікуди забирає 1 бал. У кого більше пасажирів, того Гріша Поттер і підвезе до самого Гоґвортсу.»

---

## 9. Risks and defaults

| # | Risk or question | Default we go with |
|---|---|---|
| 1 | The board gets too full late (about 26 pieces on 34 plain cells) and dice are skipped often. | Skips cost nothing; targets B13/B14 watch it; first lever is `MAPGEN.lakeCells`/`forestCells` down to 2, second is `TRACK_WEIGHTS` toward straights and curves. Rounds and dice count stay. |
| 2 | Floo is too strong or the willow feels mean. | Both players always get the same face in the same round, so neither is unfair. If sims show that games with an early Floo (rounds 1-2) score more than 12 points above the mean, make Floo rarer by raising the other five `MAGIC_WEIGHTS` to 2 (logged). The willow is passable by tunnel and cannot touch the depot's neighbours. Removing the willow needs a `docs/requests/` note. |
| 3 | Bot-measured fairness is only a proxy for two humans. | Rematch swaps the maps of the same pair; 12 pairs rotate; stage 3 also compares loose ends and skips, not only wins. |
| 4 | The map filter is slow. | Three stages with cheap ones first, resumable script, run in the background. If 12 pairs are not found in 90 minutes, ship at least 8 and log it. |
| 5 | The 1200-game window lets a truly 47% or 53% pair through sometimes. | Accepted; the standard error (1.4 points) is stated in `BALANCE.md`. |
| 6 | Completion animations interrupt play or get noisy with many events. | Input is never blocked; queue of 3; at most 2 ambient trains; ambient trains are silent; opponent sound is 30% and low-passed; music ducks. |
| 7 | Completion shown at placement can be undone. | The run is cancelled and its train removed; pops are labelled as previews («щораунду»); points are booked only at round end. |
| 8 | SVG animation performance on older phones. | Transform-only updates, pooled particles, no filters on moving elements (the parchment turbulence filter is applied once to a static layer). Reduced-motion mode is also the low-power mode. |
| 9 | iOS audio: silent switch, autoplay rules, Range requests. | Racer's proven manager and static server are ported unchanged in behaviour; the game is fully playable silent. |
| 10 | The synthwave CC0 tracks may not match the cosy mood. | Music volume defaults to 0.3 and the settings offer «Чарівна скринька», the procedural celesta. Swapping in other CC0 files later needs only the two mp3s and `CREDITS.md`. |
| 11 | Typing a Latin room code on a Ukrainian keyboard is awkward. | Joining by tapping the room in the list is the primary path; the code is the fallback; `?room=` works too. |
| 12 | Laptop sleeps or restarts mid-game. | Rooms autosave to `.rooms/`; after `npm run lan` both phones rejoin by token automatically. If the laptop's address changed, the phones open the new address; seat tokens are stored per origin, so automatic rejoin is lost there. Default: accept it and start a new game (the README says to keep the laptop on the same address, e.g. do not switch networks). |
| 13 | Anyone on the home Wi-Fi can reach the hub. | It serves only `dist`, validates and rate-limits every frame, keeps at most 20 rooms. Fine for a home LAN; never expose it to the internet. |
| 14 | Plain http: no secure-context APIs. | None are needed (6.2). |
| 15 | Fan content. | Private use only, stated in the README; original code-drawn art; no logos, crests, stills, film fonts or book text. Names of places only. |
| 16 | Drift toward Railroad Ink during implementation. | Section 1.9 is a review checklist; the piece set, legality rule and scoring are frozen outside 4.4. |
| 17 | Cheaper models improvise UI text. | All text is in section 8; additions go through `docs/requests/`. |
| 18 | Two Playwright pages get throttled in the background. | Same launch flags as racer; two contexts; the hub specs drive both pages through `playRound()` which does not depend on animation frames. |
