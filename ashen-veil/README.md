# Ashen Veil

An original dark fantasy roguelike deckbuilder for the browser. Pick a wanderer, cross a
branching map of the Ashen Marches and the Shrouded Reach, build a deck out of what the
dying world gives you, and face the Pale Sovereign at the heart of the Veil.

Everything is self-contained: the illustrations are hand-built SVG, the sound effects and
music are synthesized live with the Web Audio API, fonts are bundled locally, and progress
is stored in `localStorage`. No backend, no network calls during play.

## Run it

```bash
cd ashen-veil
npm install
npm run dev        # http://localhost:5173
```

Production build and preview:

```bash
npm run build
npm run preview    # http://localhost:4173
```

## Tests

```bash
npm run test       # unit tests + 120 simulated full runs (Vitest)
npm run test:e2e   # browser tests, desktop and phone viewports (Playwright)
```

`npm run test:e2e` builds the game and serves it on port 4179. It needs a Chromium that
matches `@playwright/test` (`npx playwright install chromium` if you don't have one).

Extra diagnostics: `SIM_RUNS=200 npm run sim` runs a larger balance simulation;
`SIM_FIGHTS=1 npx vitest run src/sim/fights.test.ts` prints per-encounter win rates.

## What's in the game

- **3 heroes** with their own decks, starting relics and mechanics: the Ashen Knight
  (Block, Riposte, armour scaling), the Veilwitch (Burn, Poison, Exhaust) and the
  Gravebound (self-damage, Fervor, life-steal, death triggers; unlocked by defeating a
  Warden or finishing 3 runs).
- **98 cards** (92 playable + curses and status cards), all upgradable except curses.
  Card text is generated from the effect data, so it always matches what the card does,
  and numbers preview live against Might, Weak, Vulnerable, Resolve and Brittle.
- **29 relics**, including boss relics with drawbacks and two unlockable relics.
- **20 enemy types** with distinct AI, 4 elites, and **3 bosses**: the Cinder Colossus
  (Heat builds to an Eruption), the Murk Mother (feeds on her brood), and the Pale Sovereign
  (damage cap per turn, a telegraphed Total Eclipse, and a second phase).
- **12 events** whose choices actually change your run, plus shops (cards, relics,
  card removal), campfires (rest, upgrade or purge) and treasure.
- A 15-floor run on a branching map: Act I, a Warden boss, Act II, the final boss.
- Seeded runs (enter a custom seed on hero select), versioned saves with validation,
  Continue after refresh (even mid-combat), collection, settings, statistics.

Controls: click or drag cards; targeted cards are dropped on (or followed by a click on)
an enemy. Keys: `1`–`0` select a card, `Enter` plays it, `E` ends the turn, `Esc` cancels.
On phones, tap a card to see it large, then tap a target or *Play*.

## Project layout

```
src/
  engine/        pure rules, no React: types, seeded RNG, combat core and effect resolver,
                 turns, card text generation, map generation, rewards, run state machine
  content/       data: cards, heroes, enemies + AI, encounters, relics, events, art ids
  state/         Zustand store (orchestration, enemy-turn pacing), persistence, profile, settings
  audio/         procedural sound effects and music
  ui/            React components and screens; ui/art holds all SVG artwork
  styles/        CSS (tokens, cards, combat, map, screens)
  sim/           heuristic bot used for balance and robustness simulations
e2e/             Playwright browser tests
```

A debug console is available with `?debug` in the URL (`window.__ashen`), used by the
browser tests to set up boss fights quickly.
