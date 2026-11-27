# ASHEN VEIL — Iteration 2 plan: "The Wanderer's Kit"

Planned by Claude Fable 5.2; executed by Claude Sonnet 5.5 / Haiku 5.5 workstreams.
Baseline confirmed before fan-out: 68 unit tests + 2 skipped diagnostics passing, 14 e2e passing.

## Summary

After 2-3 runs a real player hits four gaps: no clutch tools against the Warden wall, nothing to chase after a first win, no explanation of the rules, and no record of past runs. This iteration closes those gaps and makes combat easier to read, especially on phones.

Priorities, in order of player value:
1. **Vials (consumables)**: a 3-slot belt of one-shot draughts. They create "save it or spend it" decisions and soften the Wardens without touching enemy numbers.
2. **Dread levels 0-5**: opt-in difficulty unlocked per hero by winning. Baseline gets gentler via Vials; mastery gets a ladder.
3. **Onboarding**: one-time contextual tips plus a "How to Play" codex generated from engine data.
4. **Chronicle**: run-history screen, richer end screen, in-run "Run Info" panel.
5. **Combat readability and mobile hand**: incoming-damage chip, lethal warning, larger phone cards.

Deliberately out of scope: new heroes/cards/enemies, painterly art, audio rework, baseline enemy retuning. Bundle splitting is an optional chore in the final step.

Structure: **WS0 Foundation** runs first and alone. It lands all shared types, the save migration, engine seams, store actions and UI slots. **WS1-WS6** then run in parallel on disjoint files. **WS7** integrates and verifies.

---

## Common rules for every executor

- Git root is `/home/user/YearPercentageBot` (your worktree mirrors it); the game is in `ashen-veil/`. Touch nothing outside `ashen-veil/`. Run `npm ci` in your worktree's `ashen-veil/`.
- Branches: `av/ws0-foundation`, then `av/ws1-vials-engine`, `av/ws2-vials-ui`, `av/ws3-dread`, `av/ws4-chronicle`, `av/ws5-onboarding`, `av/ws6-combat-ux`, each branched from merged WS0. Commit locally on your branch; do not push.
- **File ownership is strict.** Modify only files listed under "Owns". If you need a change elsewhere, do not make it; write it under "Requests for WS7" in your handoff.
- These files are frozen after WS0 for everyone: `src/engine/types.ts`, `src/engine/run.ts`, `src/state/*`, `src/App.tsx`, `src/main.tsx`, `src/ui/screens/MenuScreens.tsx`, `src/ui/screens/RunScreen.tsx`, `e2e/helpers.ts`, `e2e/game.spec.ts`, and `src/styles/{tokens,base,components,screens,map}.css`. Put new styles in your own CSS file; it is imported last, so overrides win.
- Architecture: rules live in `src/engine` (pure, no React/DOM). Content is data in `src/content`. UI calls store actions and engine queries only, never computes rules.
- Everything stays static and offline: no network, no new runtime dependencies.
- No Slay the Spire names, text or art. Match the existing tone (ash, veil, ruin).
- Reuse `Modal`, `Button`, `Tip`, `UiIcon`, `RelicIcon`, `Portrait` from `src/ui/components/common.tsx` and tokens from `src/styles/tokens.css`. Mobile breakpoint is `max-width: 760px`.
- Parallel e2e runs collide on port 4179. WS0 makes the port configurable; run with `E2E_PORT=418N npm run test:e2e`, N = your workstream number.
- Done means `npm run build`, `npm run test`, and `npm run test:e2e` pass in your worktree. Handoff: what changed, test results, requests for WS7.
- Shared `data-testid` contract: `vial-belt`, `vial-slot-{i}`, `vial-use`, `vial-discard`, `vial-target-{enemyIndex}`, `reward-vial`, `shop-vial-{i}`, `dread-picker`, `dread-level-{n}`, `dread-badge`, `run-info`, `menu-chronicle`, `chronicle-screen`, `history-row`, `menu-codex`, `codex-screen`, `hint-card`, `hint-dismiss`, `incoming-chip`.

---

## WS0 — Foundation: contracts, seams, vial core (sequential, first)

**Executor: Sonnet.** It touches every layer and must be exactly right, but it is mostly mechanical.

**Goal:** after WS0 the game plays as before, plus a working minimal vial core (2 vials, usable via debug API). Every later workstream has a compiled contract and a stub file to fill.

**Owns:** everything listed below. After merge, the frozen list applies.

### 1. `src/engine/types.ts`
```ts
export type VialRarity = 'common' | 'uncommon' | 'rare';
export type VialShape = 'round' | 'tall' | 'flask' | 'jar';
export interface VialDef {
  id: string; name: string; rarity: VialRarity;
  art: { shape: VialShape; palette: PaletteId };
  description: string; flavor: string;
  target: 'enemy' | 'none';
  effects: Effect[];            // combat use; resolved with origin 'trigger'
  outOfCombat?: RunEffect[];    // if set, also usable outside combat
}
export interface ShopItemVial { vial: string; price: number; sold: boolean }
```
- `RunEffect` gains `| { kind: 'vial'; vial?: string; rarity?: VialRarity }`.
- `RewardState` gains `vial: string | null; vialClaimed: boolean`.
- `ShopState` gains `vials: ShopItemVial[]`.
- `RunStats` gains `vialsUsed: number`.
- `RunState` gains `dread: number; vials: string[]; vialSlots: number; vialPity: number`.
- `RunSummary` gains optional `dread?: number; durationMs?: number; relics?: string[]; deck?: string[]; stats?: RunStats`. `deck` entries are card ids, with a `+` suffix when upgraded.
- `Profile` gains `maxDread: Partial<Record<HeroId, number>>; seenHints: string[]`.

### 2. `src/engine/balance.ts`
Add two blocks:
- `vials: { slots: 3, starter: 'mending_tincture', dropChance: { normal: 30, elite: 50, boss: 100 }, pityStep: 10, rarity: { common: 65, uncommon: 27, rare: 8 }, price: { common: [36, 46], uncommon: [58, 70], rare: [88, 104] }, shopCount: 2 }`
- `dread: { max: 5 }`

### 3. `src/content/vials.ts` (new)
Export `ALL_VIALS`, `VIAL_DEFS`, `getVialDef(id)`, `hasVialDef(id)`, mirroring `relics.ts`. Define two vials:
- `mending_tincture`: common, target none, `[{ kind: 'heal', amount: 14, target: 'self' }]`, `outOfCombat: [{ kind: 'heal', amount: 14 }]`.
- `firebrand_flask`: common, target enemy, `[{ kind: 'damage', amount: 18, target: 'target' }]`.

### 4. `src/engine/dread.ts` (new; identity for now)
```ts
export const MAX_DREAD = 5;
export interface DreadMods {
  enemyHpScale: Record<CombatKind, number>;
  enemyStart: Partial<Record<CombatKind, StatusMap>>;
  goldScale: number; restHealPercent: number; wardenHealPercent: number;
  startMaxHpDelta: number; startCurse: string | null; vialSlotDelta: number;
}
export interface DreadLevelDef { level: number; name: string; text: string }
export const DREAD_LEVELS: DreadLevelDef[];   // WS0: only level 0 ("The Known Road", "No additional hardships.")
export function clampDread(n: unknown): number;       // integer 0..MAX_DREAD
export function dreadMods(level: number): DreadMods;  // WS0: identity, using BALANCE.rest.healPercent and BALANCE.rewards.wardenHealPercent
```

### 5. `src/engine/vials.ts` (new; generation helpers; must not import `run.ts`)
- `gainVial(run, id): boolean` mutates a draft; returns false if the belt is full.
- `randomVial(run, rarity?): string` uses run RNG via `weightedPick` / `nextFloat` over `ALL_VIALS`, falling back to any rarity.
- `rollVialReward(run, source: 'normal' | 'elite' | 'boss'): string | null` — WS0 stub returns `null`.
- `generateShopVials(run): ShopItemVial[]` — WS0 stub returns `[]`.

### 6. `src/engine/combat/api.ts`
- `CombatSetup` gains `enemyStart?: StatusMap`. In `createCombat`, after enemies are created and before `chooseIntent`, add those stacks to every non-minion enemy.
- New function:
```ts
export function useItem(s: CombatState, item: { name: string; target: 'enemy' | 'none'; effects: Effect[] }, targetUid: string | null = null): ActionResult
```
  - Errors: not player phase ("It is not your turn."), pending choice, or no living-enemy target for a targeted item. Auto-target when exactly one enemy lives, as `playCard` does.
  - Inside `produce`: `log(d, 'You use ${name}.', 'player')`, `resolveEffects(d, effects, { ...triggerCtx(d), targetUid })`, `checkCombatEnd(d)`.
  - Origin `'trigger'` is deliberate. Vial damage and block are flat: they ignore Might/Weak/Vulnerable/Resolve/Brittle and trigger neither Riposte nor Bloodthirst. Statuses still get relic bonuses and are stopped by Ward.

### 7. `src/engine/run.ts` (then frozen)
- `RUN_VERSION = 2`.
- `createRun(heroId, seed, unlocks = [], opts: { dread?: number } = {})`:
  - `dread = clampDread(opts.dread)`, `mods = dreadMods(dread)`.
  - `vials: [BALANCE.vials.starter]`, `vialSlots: Math.max(1, BALANCE.vials.slots + mods.vialSlotDelta)`, `vialPity: 0`, `stats.vialsUsed: 0`.
  - Apply `startMaxHpDelta` to hp and maxHp (min 1). Push `startCurse` to the deck if set.
- `startCombat`: `hpScale: (enc.hpScale ?? 1) * mods.enemyHpScale[kind]`, `enemyStart: mods.enemyStart[kind]`.
- `resolveVictory`:
  - Scale combat gold by `Math.round(gold * mods.goldScale)` before adding `goldBonus`.
  - Use `mods.wardenHealPercent` for the Warden heal.
  - Set `vial: rollVialReward(run, source === 'event' ? 'elite' : source)` and `vialClaimed: false`.
- `restHealAmount`: use `dreadMods(run.dread).restHealPercent`.
- `generateShop`: `vials: generateShopVials(run)`.
- `applyRunEffects` case `'vial'`: gain `e.vial ?? randomVial(run, e.rarity)`. Note "Obtained X." or "Your belt is full. X is left behind."
- New exported actions, fully working:
  - `canUseVial(run, slot)`: ok in combat when `combat.phase === 'player'` and nothing is pending; ok outside combat only if the def has `outOfCombat`, the room is not victory/defeat, and there is no `deckAction`. Reasons: "Your belt slot is empty.", "It is not your turn.", "This vial can only be used in combat."
  - `vialNeedsTarget(run, slot)`: true only in combat for `target === 'enemy'`.
  - `useVial(run, slot, targetUid?)` returns `RunActionResult & { combat?: CombatState; notes?: string[] }`. In combat: call `useItem`; on success remove the vial, `stats.vialsUsed++`, return `updateCombat(next, combat)` plus the combat snapshot. Outside combat: `applyRunEffects` and return notes.
  - `discardVial(run, slot)`: not during the enemy phase.
  - `claimRewardVial(run)`: fails with "Your belt is full. Use or discard a vial first." `leaveReward` must not auto-claim the vial.
  - `buyShopVial(run, index)`: checks gold and belt space; uses `gainGold(run, -price)`.

### 8. `src/state/persistence.ts`
- `SAVE_VERSION = 2`.
- `RUN_MIGRATIONS[1]`: set `version: 2, dread: 0, vials: [], vialSlots: 3, vialPity: 0, stats.vialsUsed: 0`; `reward.vial = null` and `vialClaimed = false` if a reward exists; `shop.vials = []` if a shop exists.
- `validateRun`: `vials` is an array of known ids; `dread` is a number.
- Update `persistence.test.ts`: a hand-built v1 envelope loads and plays; an unknown vial id is rejected.

### 9. `src/state/profile.ts`, `settings.ts`
- `defaultProfile` / `sanitizeProfile`: `maxDread` (numbers clamped 0..5, known heroes only) and `seenHints` (strings).
- History cap 20 → 30.
- `recordRunEnd`:
  - Write the enriched `RunSummary`: `dread`, `durationMs = Date.now() - run.startedAt`, `relics`, `deck`, `stats`.
  - On victory, if `run.dread >= (p.maxDread[hero] ?? 0)` and `run.dread < MAX_DREAD`, set `maxDread[hero] = run.dread + 1` and add the note `Dread ${n} unlocked for ${heroName}`.
- `Settings.hints: boolean`, default true, sanitized.

### 10. `src/state/store.ts`
- `Screen` gains `'chronicle' | 'codex'`.
- `newRun(heroId, seed?, dread = 0)`: clamp to `profile.maxDread[heroId] ?? 0`.
- Actions:
  - `useVial(slot, targetUid?) : boolean`: toast on error; `audio.play('buff')`; set `endedCombat` when the returned combat is victory/defeat, as `commitCombat` does; toast notes as 'good'; `commitRun`.
  - `discardVial(slot)`, `claimVial()`, `buyVial(index)`.
  - `markHintSeen(id)` and `resetHints()`: both persist the profile.
- Debug API: `giveVial(id)`, `patchProfile(patch: Partial<Profile>)` (set and save), `unlockDread(heroId, level)`.

### 11. UI slots and stub files
Each stub renders `null` or a titled placeholder with its testid.
- `src/ui/components/VialBelt.tsx` → `VialBelt()`
- `src/ui/components/DreadPicker.tsx` → `DreadPicker({ heroId, value, onChange })`, `DreadBadge()`
- `src/ui/components/RunInfo.tsx` → `RunInfoButton()`
- `src/ui/components/Hints.tsx` → `HintLayer()`
- `src/ui/screens/ChronicleScreen.tsx` → `ChronicleScreen()` with a Back button
- `src/ui/screens/CodexScreen.tsx` → `CodexScreen()`, `CodexContent()`
- `src/ui/screens/EndScreen.tsx`: move `EndScreen` out of `Rooms.tsx` unchanged; update the import in `RunScreen.tsx`.

Wiring:
- `App.tsx`: routes for chronicle and codex; `<HintLayer />` after `<Toasts />`.
- `TopBar.tsx`: `<DreadBadge />` after the floor stat, `<VialBelt />` after relics, `<RunInfoButton />` first in actions.
- `MenuScreens.tsx`:
  - MainMenu: buttons "Chronicle" (`menu-chronicle`) and "How to Play" (`menu-codex`).
  - HeroSelect: `dread` state, `<DreadPicker>` above the Begin button, reset to `min(dread, maxDread[hero] ?? 0)` on hero change, `g.newRun(chosen, seed, dread)`.
  - SettingsScreen: "Gameplay tips" toggle, "Show tips again" button, and a "How to Play" button opening `<Modal wide><CodexContent /></Modal>`.
- Empty `src/styles/{vials,dread,chronicle,hints}.css`, imported in `main.tsx` after `screens.css`.

### 12. Test infrastructure
- `playwright.config.ts`: `PORT = Number(process.env.E2E_PORT ?? 4179)`.
- `e2e/helpers.ts`: `freshStart` writes `ashenveil.settings` = `{ saveVersion: 2, savedAt: 0, data: { hints: false } }` after clearing storage and before reload. Add `freshStartWithHints`.
- Fix `createRun` and `RewardState` fixtures in existing unit tests.
- Add `src/engine/vials.test.ts` covering:
  - `useVial` in combat: heals, damages, and can end the combat into the reward room.
  - Targeted vial with two enemies and no target errors.
  - Out-of-combat heal works; a combat-only vial is refused outside combat.
  - Full-belt claim fails.
  - `discardVial`.
  - A v1 save migrates.

**Acceptance:** build passes; all pre-existing unit, sim and e2e tests pass; a new run starts with one Mending Tincture in state; `__ashen.giveVial('firebrand_flask')` then `store.getState().useVial(1, uid)` damages an enemy; a v1 save continues.

---

## WS1 — Vials: content, drops, shop, bot

**Executor: Sonnet.** Rules, content balance and sim interpretation.

**Player outcome:** vials drop from fights, appear in shops and some events, and offer 15 distinct effects.

**Owns:** `src/engine/vials.ts`, `src/content/vials.ts`, `src/engine/vials.test.ts`, `src/content/events.ts`, `src/sim/bot.ts`, `src/sim/sim.test.ts`, `src/sim/fights.test.ts`, the `vials` block of `balance.ts`. Stretch only: `src/content/relics.ts`, `src/content/artIds.ts` (`RELIC_ICON_IDS`), `src/ui/art/icons/relicIcons.tsx`. Also `combat/api.ts` and `combat/core.ts`, only if a vial effect exposes a real bug.

**Vials.** Before finalising, read `resolveOne` in `combat/core.ts` to confirm `maxHp`, `cleanse` and `stripBlock` behave as described. Descriptions are hand-written and must match the effects.

| id | Name | Rarity | Target | Effect | Art (shape/palette) |
|---|---|---|---|---|---|
| mending_tincture | Mending Tincture | common | none | Heal 14 HP. Usable outside combat. | round/blood |
| firebrand_flask | Firebrand Flask | common | enemy | Deal 18 damage. | flask/ember |
| ironbark_draught | Ironbark Draught | common | none | Gain 14 Block. | jar/iron |
| quickening_phial | Quickening Phial | common | none | Gain 2 Energy. | tall/gold |
| seers_drops | Seer's Drops | common | none | Draw 3 cards. | tall/veil |
| withering_dust | Withering Dust | common | enemy | Apply 3 Weak. | jar/bone |
| flaying_salt | Flaying Salt | common | enemy | Apply 3 Vulnerable. | jar/blood |
| cinderburst_jar | Cinderburst Jar | uncommon | none | Deal 8 damage and apply 4 Burn to ALL enemies. | jar/ember |
| blightcap_extract | Blightcap Extract | uncommon | enemy | Apply 6 Poison. | flask/rot |
| warcry_tonic | Warcry Tonic | uncommon | none | Gain 2 Might. | round/ember |
| thornskin_oil | Thornskin Oil | uncommon | none | Gain 4 Riposte. | flask/iron |
| purging_salts | Purging Salts | uncommon | none | Remove all your debuffs. Gain 1 Ward. | round/bone |
| heartwood_elixir | Heartwood Elixir | rare | none | Gain 5 Max HP. Usable outside combat (`maxHp: 5`). | round/gold |
| stormglass_dram | Stormglass Dram | rare | none | Gain 2 Energy, draw 2 cards, gain 1 Charged. | tall/void |
| kingsbane_draught | Kingsbane Draught | rare | enemy | Remove the enemy's Block, then deal 28 damage. | flask/void |

**Steps**
1. `rollVialReward(run, source)`: chance = `dropChance[source] + run.vialPity`. On a drop, reset pity to 0 and return `randomVial`; otherwise `vialPity += pityStep` and return null. Use run RNG only (`chance`, `weightedPick`), so results stay seed-deterministic.
2. `generateShopVials`: `shopCount` distinct vials, rarity by `BALANCE.vials.rarity`, price by `randInt` over `BALANCE.vials.price[rarity]`.
3. Events: add a vial reward (`{ kind: 'vial' }`) to two existing choices where it fits the fiction. Add one event, "The Alchemist's Cart" (both acts), reusing existing motif/palette/scene ids:
   - Pay 40 Gold → rare vial.
   - Trade 6 HP → uncommon vial.
   - Leave.
4. Bot (`bot.ts`), using only public APIs (`canUseVial`, `useVial`, `claimRewardVial`, `buyShopVial`). Before `botPlayTurn` each player turn:
   - Heal vial if HP < 45% and missing HP ≥ the heal.
   - Block vial if incoming − block ≥ 12.
   - Offensive, debuff or buff vials on turns 1-2 of elite/boss fights, or whenever the incoming hit would be lethal.
   - Claim reward vials when there is space; if full and in a boss/elite fight, use one first.
   - Buy a shop vial when `gold ≥ price + 60` and a slot is free.
5. Stretch, only if everything else is green: relic "Tincture Bandolier" (uncommon, "+1 vial slot"). It needs a `vialSlots` RunEffect, which lives in frozen files. Do not build it unless WS7 agrees.

**Tests** (extend `vials.test.ts`)
- Every def: unique id, non-empty description, no `choose` effect, targeted vials contain a `target` selector.
- Each vial resolves without error in a scripted combat.
- Vial damage ignores Might and Vulnerable.
- The same seed gives the same drops.
- Pity guarantees a drop within 8 normal fights.
- Shop vials are distinct and priced in range.
- 120 sim runs still finish.

**Acceptance**
- All 15 vials work.
- Report sim before/after: wins, past-Warden count, and average vials used, per hero. Target at Dread 0: each hero's win rate rises by 3-15 points.
- If Knight exceeds ~60%, lower `dropChance.normal` toward 22 and say so.

---

## WS2 — Vials: belt, targeting, reward and shop UI

**Executor: Sonnet.** Interaction design across desktop and phone.

**Player outcome:** a visible belt in the top bar. Tap a vial to see what it does, then Use or Discard. Targeted vials are thrown at a highlighted enemy. Vials appear as reward items and shop wares.

**Owns:** `src/ui/components/VialBelt.tsx`, `src/ui/components/TopBar.tsx` (keep the `DreadBadge` and `RunInfoButton` slots), `src/ui/screens/Rooms.tsx`, `src/ui/art/icons/vialIcons.tsx` (new), `src/styles/vials.css`, `e2e/vials.spec.ts`.

**Design**
- **`VialIcon({ shape, palette, size })`**: one parametric SVG. Four silhouettes (round, tall, flask, jar); liquid gradient from the palette. Follow `iconBase.tsx` conventions (`IconSvg`, `INK`, `useDefs`); read `cardArt/palettes.ts` for colours.
- **Belt**: `run.vialSlots` sockets (`vial-slot-{i}`), empty ones as dim outlines. Desktop: inline in the top bar after relics. At ≤760px: a compact row under the top bar, positioned from `vials.css`. Sockets ≥ 40px, no overlap with enemies or the hand at 390×844.
- **Popover** on click/tap: icon, name, rarity, description, flavor.
  - **Use** (`vial-use`): disabled with the `canUseVial(run, i)` reason shown.
  - **Discard** (`vial-discard`): two-step confirm inside the popover.
  - Closes on outside click or Esc. Desktop hover shows a `Tip` with name and description.
- **Targeting**, without touching `CombatScreen.tsx`. When Use is pressed and `vialNeedsTarget` is true:
  - With exactly one living enemy, use immediately.
  - Otherwise render a fixed full-screen overlay (z-index above the hand, below toasts) with a "Choose a target for {name}" banner and Cancel.
  - Place one highlight button per living enemy over its `[data-enemy-uid] .combatant__figure` rect (`getBoundingClientRect`, recomputed on resize). Testid `vial-target-{index}`, index in `combat.enemies`.
  - Click calls `useVial(slot, uid)`. Esc or backdrop click cancels.
- Disable belt interaction while `enemyPhaseRunning` or `combat.pending`.
- **Reward screen**: a `reward-item` row (`reward-vial`) with icon, name and a description `Tip`, calling `g.claimVial()`. If the belt is full, show the sub-label "Belt full" (the store toasts the error). Unclaimed vials are left behind on Continue.
- **Shop**: a "Vials" section after relics, same card style as relic wares (`shop-vial-{i}`), with price, sold state and unaffordable state, calling `g.buyVial(i)`.
- Bump animation on the socket when a vial is gained. Respect the `.no-anim` and `.reduced-motion` app classes.

**Tests** (`e2e/vials.spec.ts`, using `freshStart`, `startRun`, `enterFirstCombat` from helpers)
1. A new run shows a belt with one filled slot. In combat, set player HP to 30 with `__ashen.setPlayer`, use Mending Tincture, and the HP readout rises by 14. `@mobile`.
2. `giveVial('firebrand_flask')` in a two-enemy fight (loop seeds, or `goToNodeType`, until two enemies): the target overlay appears and clicking target 0 reduces that enemy's HP by 18.
3. Discard empties the slot.
4. With a full belt on a reward that has a vial, claiming shows the error toast and the item remains. If WS1 is not merged, inject via `store.setState` on `run.reward.vial`.
5. With injected `run.shop.vials`, buying deducts gold and fills a slot.

**Acceptance:** all above at 1440×900 and 390×844; top bar never wraps or overlaps with 8 relics and 3 vials; no rules logic in components.

---

## WS3 — Dread levels

**Executor: Sonnet.** Small engine table plus one polished UI control and tests.

**Player outcome:** after winning with a hero, hero select offers Dread 1; each win at the highest level unlocks the next, up to 5. Each level states its hardship. The run shows a Dread badge.

**Owns:** `src/engine/dread.ts`, `src/engine/dread.test.ts`, `src/sim/dread.test.ts`, `src/ui/components/DreadPicker.tsx`, `src/styles/dread.css`, `e2e/dread.spec.ts`, the `dread` block of `balance.ts`.

**Design** (cumulative; `dreadMods(n)` folds levels 1..n over the identity)

| Level | Name | Text and mods |
|---|---|---|
| 0 | The Known Road | No additional hardships. |
| 1 | Sharpened Fangs | Elites have 15% more HP and start with 1 Might. (`enemyHpScale.elite 1.15`, `enemyStart.elite { might: 1 }`) |
| 2 | Lean Roads | Common enemies have 10% more HP. Combat gold is reduced by 20%. (`enemyHpScale.normal 1.10`, `goldScale 0.8`) |
| 3 | Cold Hearths | Resting heals 22% instead of 30%. Start each run with Doubt. (`restHealPercent 22`, `startCurse 'c_doubt'`; confirm the id in `content/cards/neutral.ts`) |
| 4 | Wardens' Wrath | Bosses have 12% more HP and start with 1 Might. A Warden's fall restores only 25% of missing HP. (`enemyHpScale.boss 1.12`, `enemyStart.boss { might: 1 }`, `wardenHealPercent 25`) |
| 5 | The Veil Entire | Start with 8 less Max HP. Your belt holds one fewer vial. (`startMaxHpDelta -8`, `vialSlotDelta -1`) |

All hooks already exist in `run.ts` from WS0. If a hook misbehaves, report it rather than editing `run.ts`.

**UI**
- `DreadPicker({ heroId, value, onChange })`: reads `profile.maxDread[heroId] ?? 0`.
  - If max is 0, show the locked line "Win a run with this wanderer to unlock Dread."
  - Otherwise a 0..5 stepper or pips (`dread-level-{n}`; levels above max locked with a lock icon) and a list of all active hardship lines for the selected level.
  - Compact at 390px; must not push "Begin the Journey" off-screen at 1440×900.
- `DreadBadge()`: renders nothing at dread 0. Otherwise a small sigil with the number (`dread-badge`) and a `Tip` listing active hardships.

**Tests**
- Unit: mods are cumulative and identity at 0; `clampDread`.
- Unit, `createRun(..., { dread: 5 })`: `maxHp = hero − 8`, deck contains `c_doubt`, `vialSlots === 2`.
- Unit, elite combat at dread 1: enemy HP scaled, Might 1 present.
- Unit: combat gold at dread 2 is ≤ 0.8 × the top of the range; `restHealAmount` at dread 3.
- Unit, `recordRunEnd`: a win at max unlocks the next level; a win below max does not; capped at 5.
- `src/sim/dread.test.ts`: 10 bot runs per hero at dread 5 finish without errors; log win rates.
- e2e: on a fresh profile the picker is locked; after `__ashen.unlockDread('knight', 2)`, select level 2 and begin; the badge shows 2 and `state().run.dread === 2`. `@mobile` for the picker layout.

**Acceptance:** above pass; Dread 0 sim results identical to WS0 baseline; text in the picker comes only from `DREAD_LEVELS`.

---

## WS4 — Chronicle: run history, richer end screen, in-run Run Info

**Executor: Sonnet.** Three related read-only UIs with layout judgement.

**Player outcome:** a Chronicle screen with lifetime stats and past runs; an end screen that tells the run's story and offers a quick retry; a Run Info panel readable on a phone mid-run.

**Owns:** `src/ui/screens/ChronicleScreen.tsx`, `src/ui/screens/EndScreen.tsx`, `src/ui/components/RunInfo.tsx`, `src/styles/chronicle.css`, `e2e/chronicle.spec.ts`.

**Design**
- **ChronicleScreen** (`chronicle-screen`), header pattern as in `Collection` (`screen-head` + Back).
  - Lifetime panel: runs, victories, win rate, deepest floor, Wardens slain; per-hero wins and highest Dread unlocked; boss kill counts with names via `getEncounter(id).name`.
  - Run list from `profile.history` (`history-row`): hero portrait, "Victory" or "Fell on floor N to X", Dread badge if > 0, date (`toLocaleDateString`), duration, seed with a Copy button. Guard `navigator.clipboard`; on failure, select the text.
  - A row expands to relic icons with `RelicTip`, deck chips (parse the `+` suffix), and stats.
  - Old entries lack the optional fields; render gracefully. Skip relic/card ids missing from `RELIC_DEFS` / `hasCardDef`.
  - Empty state: "No journeys recorded yet. The ash is patient."
- **EndScreen**: keep the existing content and testids (`victory-screen`, `defeat-screen`, `end-menu`). Add:
  - Dread level line.
  - "Journey" strip: one `NODE_ICONS` icon per `run.visited` node, with the boss or killer marked.
  - Relic icon row with tips.
  - "Vials used" stat.
  - Seed with Copy.
  - A secondary "Venture Again" button: `g.returnToMenu()` then `g.newRun(run.heroId, undefined, run.dread)`. Capture heroId and dread before calling returnToMenu.
- **RunInfoButton** (`run-info`): icon button using the existing `flag` or `star` UiIcon. Opens a `Modal` with:
  - Hero, seed, floor and act, Dread hardships (from `DREAD_LEVELS`).
  - All relics with full descriptions, since tooltips are awkward on touch.
  - Belt contents with descriptions via `getVialDef`.
  - Live `run.stats`: turns, damage dealt/taken, biggest hit, kills, gold earned/spent, cards added/removed/upgraded.

**Tests** (`e2e/chronicle.spec.ts`)
- Empty state on a fresh profile. `@mobile`.
- After `__ashen.patchProfile({ history: [one full entry, one legacy entry without optional fields] })`, two rows render and the full one expands to show relic icons.
- Start a run, open Run Info, see the seed and starting relic name. `@mobile`.
- Defeat flow (as in the existing "shows the defeat screen" test), then "Venture Again" lands on the map with the same hero.

**Acceptance:** no horizontal scroll at 390px; the end screen fits or scrolls inside its panel at both viewports; no new store or engine code.

---

## WS5 — Onboarding: first-run tips and Codex

**Executor: Sonnet.** Trigger logic must be unobtrusive and bug-free; copy quality matters.

**Player outcome:** a new player gets a short, dismissible tip the first time each concept appears, never twice, and can switch tips off. "How to Play" explains turn flow, every keyword, map nodes, Vials and Dread, and stays correct because it is generated from game data.

**Owns:** `src/ui/components/Hints.tsx`, `src/content/hints.ts` (new), `src/ui/screens/CodexScreen.tsx`, `src/styles/hints.css`, `e2e/onboarding.spec.ts`.

**Design**
- `content/hints.ts`: `HintDef { id; title; text; anchor?: string; when(ctx: { screen; run: RunState | null; profile: Profile }): boolean }`, an ordered list. Predicates only read state.
- `HintLayer`:
  - Active only when `settings.hints` is on.
  - Picks the first hint whose `when` is true and whose id is not in `profile.seenHints`.
  - Never shows during `enemyPhaseRunning`, `combat.pending`, or while a `.modal-backdrop` exists.
  - Appears after a 600 ms delay; one at a time.
  - Renders a non-modal `hint-card` panel: bottom-centre above the hand on desktop, top under the top bar on mobile. Only the card takes pointer events.
  - "Got it" (`hint-dismiss`) calls `markHintSeen(id)`. A small "Turn off tips" link calls `updateSettings({ hints: false })`.
  - If `anchor` matches an element, draw a pulsing ring around its rect (pointer-events none); skip silently if absent.
  - Use an effect cleanup so React StrictMode's double effects do not double-mark.
- Tips, in priority order (one or two sentences each, in the game's voice):
  1. `map_first` — choose a path; icons show what waits; plan toward campfires before the Warden.
  2. `combat_energy` — cards cost Energy, which refills each turn; unplayed cards are discarded.
  3. `combat_intent` (turn 1, after tip 2) — the icon above an enemy shows its next action and damage.
  4. `combat_block` (turn 2) — Block absorbs damage and fades at the start of your next turn.
  5. `vial_belt` (first combat, turn ≥ 2, belt non-empty; anchor `[data-testid=vial-belt]`) — vials cost no Energy and are consumed on use.
  6. `reward_first` — adding a card is optional; a lean deck draws its best cards more often.
  7. `status_first` (player has any debuff) — tap or hover a status icon to read it.
  8. `rest_first` — rest to heal, or temper a card permanently.
  9. `shop_first` — removal thins the deck; its price rises each time.
  10. `elite_reachable` (an elite node is reachable) — elites hit hard but always yield a relic.
  11. `event_first` — choices are permanent; read the consequence line.
  12. `warden_near` (current row ≥ `wardenRow − 2`) — the Warden guards the act; save a vial, arrive healed.
  13. `dread_unlocked` (heroSelect and any `maxDread > 0`; anchor `[data-testid=dread-picker]`).
- **Codex**: `CodexContent` renders tabs or anchored sections. `CodexScreen` wraps it with `screen-head`, Back and `codex-screen`.
  - **Basics**: six short paragraphs — goal, turn flow, Energy, Block, intents, deck piles.
  - **Keywords**: generated from `KEYWORDS` in `engine/describe.ts` and `STATUSES` in `engine/statuses.ts`, with `STATUS_ICONS`.
  - **The Road**: node types with `NODE_ICONS` and one line each.
  - **Vials**: rules (flat effects unaffected by Might/Weak/Resolve/Brittle; belt size from `BALANCE.vials.slots`) plus the list from `ALL_VIALS`.
  - **Dread**: from `DREAD_LEVELS`.
  - **Controls**: mouse, keyboard (1-0, Enter, E, Esc) and touch.
  - No hard-coded numbers that exist in data.

**Tests** (`e2e/onboarding.spec.ts`, using `freshStartWithHints`)
- First map shows `map_first`; dismiss; reload; it does not return.
- Entering combat shows the Energy tip; playing a card still works while the tip is visible. `@mobile`.
- "Turn off tips" stops further tips; the Settings toggle reflects it.
- The Codex opens from the menu, lists "Vulnerable" and a vial name, and opens from Settings during a run.
- With default `freshStart` (tips off), no `hint-card` ever appears.

**Acceptance:** above pass; the hint card never covers the End Turn button or the hand's centre at 390×844; all existing e2e stays green.

---

## WS6 — Combat readability and mobile hand

**Executor: Sonnet.** Careful work in the largest, most fragile UI file.

**Player outcome:** you can see at a glance how much damage is coming and whether your Block covers it, with a clear warning when ending the turn would kill you. Phone cards are larger and legible.

**Owns:** `src/ui/screens/combat/CombatScreen.tsx`, `Combatants.tsx`, `useCombatFx.ts`, `src/ui/components/Card.tsx`, `src/styles/combat.css`, `src/styles/cards.css`, `src/engine/describe.ts`, `e2e/combat-ux.spec.ts`. Add a new `src/engine/describe.test.ts`; do not edit the existing `combat.test.ts`.

**Design**
1. **Engine query** in `describe.ts`: `incomingDamage(s: CombatState): { total: number; afterBlock: number; lethal: boolean }`.
   - Sum `describeIntent(s, e).damage * max(1, hits)` over living enemies that are not `justSpawned`.
   - `afterBlock = max(0, total − player.block)`; `lethal = afterBlock >= player.hp`.
   - This is a readability estimate; it ignores Riposte kills and Poison ticks. Say so in the doc comment.
2. **Incoming chip** (`incoming-chip`) beside the hero's HP bar in `HeroView`, during the player phase when `total > 0`.
   - Shows "Incoming {total}"; when Block is present, add "→ {afterBlock}".
   - Turns green with a shield tick when `afterBlock === 0`; red and pulsing when lethal.
   - `Tip`: "Total attack damage enemies intend this turn, and what gets past your Block."
3. **Lethal warning**: when lethal, the End Turn button gets `end-turn--lethal` (red rim, skull UiIcon) and the label "End Turn — Lethal". No confirm dialog.
4. **Unspent nudge**: when the turn is interactive with Energy > 0 and playable cards > 0, show the sub-label "{n} playable" under End Turn. The existing `end-turn--ready` pulse for 0 playable stays.
5. **Mobile hand** (in `Hand` and the 760px block of `combat.css`):
   - Card width `cw = clamp(96, min(vp.w * 0.30, vp.h * 0.155), 132)`: about 117px at 390×844, about 99px at 360×640.
   - Raise `--hud-h` to fit `cw * 1.42` plus the HUD row. All enemies, including a 5-enemy fight, must stay fully visible.
   - Compact face: when the hand card's body text would render below 9px, add a `card--compact` variant on `CardView` (new optional `compact` prop) that hides body text and enlarges art, cost gem and name. The full card stays available via the existing tap-to-preview `SelectedCardPanel`.
   - With 8-10 cards, each card keeps a visible tap strip ≥ 30px.
   - Hand cards need `touch-action: none` so swipe-up plays non-targeted cards via the existing drag path.
   - Desktop layout must be pixel-identical apart from the chip and End Turn labels.
6. Keep every existing testid and data attribute: `hand-card-{i}`, `data-card`, `data-hand-uid`, `data-enemy-uid`, `end-turn`, `energy`, `selected-panel`, `play-selected`, `pile-*`. Other workstreams and helpers depend on them.

**Tests**
- Unit (`describe.test.ts`): `incomingDamage` for a single attacker, multi-hit, block partially covering, lethal, and a non-attacking intent (= 0).
- e2e (`combat-ux.spec.ts`):
  - The chip shows a number matching the first enemy's intent; after playing a block card the "→" value drops.
  - `__ashen.setPlayer({ hp: 1 })` against an attacking enemy adds `end-turn--lethal`.
  - `@mobile`: the first hand card's bounding box width is ≥ 96 at the Pixel 7 viewport; tap card → preview → Play still works; the turn can be ended.

**Acceptance:** above pass; existing mobile and drag e2e stay green; no layout shift when the chip appears or disappears (reserve its space).

---

## WS7 — Integration and verification (sequential, last)

**Executor: Sonnet** for merge, cross-feature fixes and balance. **Haiku** for the listed chores.

**Owns:** everything, but only for integration fixes.

1. **Merge order onto WS0:** WS1 → WS2 → WS3 → WS6 → WS4 → WS5. Engine goes first; the workstreams that read others' data go last. Run build and unit tests after each merge.
2. **Process "Requests for WS7"** from each handoff.
3. **Cross-feature checks:**
   - Belt shrinks to 2 at Dread 5, and the belt UI handles it.
   - The Codex Vials and Dread sections show the real lists.
   - The `vial_belt` and `dread_unlocked` hint anchors resolve.
   - The end screen and Chronicle show Dread and vials used.
   - Run Info lists the belt.
   - A targeted vial that kills the last enemy lands on the reward screen with the victory linger.
   - A v1 save from the pre-iteration build continues correctly.
4. **Balance gate:**
   - Run `SIM_RUNS=200 npm run sim` and `SIM_FIGHTS=1 npx vitest run src/sim/fights.test.ts`.
   - Targets at Dread 0 (bot): Knight 42-58%, Witch 18-35%, Gravebound 10-28%.
   - Adjust only `BALANCE.vials.dropChance`, `pityStep` and vial prices. Do not retune enemies this iteration.
   - Record the final numbers in the README.
5. **Full verification:** `npm run build`, `npm run test`, `npm run test:e2e` on both projects.
6. **Visual pass** with a throwaway Playwright script against `vite preview`, screenshots at 1440×900 and 390×844 of: menu, hero select (Dread unlocked), map with a tip showing; combat (belt, chip, 5 and 10 card hands), vial target overlay; reward with a vial, shop, Run Info, end screen, Chronicle, Codex. Fix overlaps, clipped text and top-bar wrapping.
7. **Haiku chores:** README (new features, the `E2E_PORT` note, updated counts); `package.json` version 1.1.0; credits line if appropriate; remove dead stubs.
8. **Optional, only if everything is green:** in `vite.config.ts`, add `manualChunks` splitting `react`/`react-dom`/`zustand`/`immer` into `vendor` and `src/ui/art/**` into `art`. Verify that the built `dist/index.html` works from a nested path with `base: './'`, and rerun e2e. Skip at any sign of trouble; 200 KB gzip is acceptable.

**Acceptance:** all suites green; screenshots reviewed at both sizes; sim numbers in range and recorded; old save loads; `dist/` runs offline from a subdirectory.

---

## Sequencing and risks

**Order:** WS0 alone → WS1-WS6 in parallel from WS0's commit → WS7.

- **WS0 is the single point of failure.** Review its diff against section "WS0" before fanning out, especially the `run.ts` hooks and the migration. A missing hook later means editing a frozen file; route such fixes through one small follow-up commit on the WS0 branch that everyone rebases onto.
- **WS2 depends on WS1 only for content.** WS0's two vials and `giveVial` are enough to build and test all UI. Drop and shop generation return nothing until WS1 merges, so WS2's reward and shop tests inject state.
- **Tips versus e2e.** Tips are off in `freshStart`; only `onboarding.spec.ts` turns them on. If a tip still intercepts a click, fix its positioning or pointer-events; do not loosen the tests.
- **Top-bar crowding at 390px** from belt, Dread badge and Run Info. WS2 owns the layout; WS7 screenshots are the gate.
- **Vials may over-soften Dread 0.** The WS7 balance gate handles it with drop-rate knobs only. Flat (non-attack) vial effects keep them from scaling with Might builds.
- **Bot blind spots remain.** Sim numbers are a regression guard, not truth; Dread gives human players the headroom.
- **`CombatScreen.tsx` has a single owner (WS6).** The vial targeting overlay is deliberately a separate DOM-rect overlay so WS2 never touches it. It relies on `[data-enemy-uid] .combatant__figure`, which WS6 must preserve.
- **Save compatibility.** `SAVE_VERSION` and `RUN_VERSION` go 1 → 2 with a migration. The profile and settings are extended through their sanitizers, with no version bump. `RunSummary` additions are optional, so old history renders.
