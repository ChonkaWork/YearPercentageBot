/**
 * Application store. Thin orchestration layer over the pure engine:
 * it routes UI intents to engine actions, persists results, keeps the profile
 * in sync and paces the enemy phase so animations can play.
 */
import { create } from 'zustand';
import { audio } from '../audio/audio';
import { getEncounter } from '../content/enemies';
import { HEROES } from '../content/heroes';
import * as combatApi from '../engine/combat/api';
import { clampDread } from '../engine/dread';
import { randomSeedString } from '../engine/rng';
import * as runApi from '../engine/run';
import type { CombatState, HeroId, Profile, RunState } from '../engine/types';
import { createPersistence, type Persistence } from './persistence';
import { mergeDiscoveries, recordBossKill, recordRunEnd, unlockMilestones, applyUnlocks } from './profile';
import type { Settings } from './settings';

export type Screen = 'menu' | 'heroSelect' | 'run' | 'collection' | 'settings' | 'credits' | 'chronicle' | 'codex';

export interface Toast {
  id: number;
  text: string;
  tone: 'info' | 'error' | 'good';
}

export interface GameStore {
  screen: Screen;
  returnTo: Screen;
  run: RunState | null;
  profile: Profile;
  settings: Settings;
  toasts: Toast[];
  hasSave: boolean;
  enemyPhaseRunning: boolean;
  unlockNotes: string[];
  /** Final combat snapshot kept briefly so death animations can play after victory/defeat. */
  endedCombat: CombatState | null;
  clearEndedCombat(): void;

  go(screen: Screen): void;
  openSettings(): void;
  closeSettings(): void;
  newRun(heroId: HeroId, seed?: string, dread?: number): void;
  continueRun(): void;
  abandonRun(): void;
  returnToMenu(): void;

  selectNode(nodeId: string): void;
  playCard(uid: string, targetUid?: string | null): boolean;
  endTurn(): void;
  resolveChoice(uids: string[]): void;

  claimGold(): void;
  chooseRewardCard(index: number): void;
  skipRewardCard(): void;
  claimRelic(): void;
  chooseBossRelic(index: number): void;
  leaveReward(): void;

  openTreasure(): void;
  leaveRoom(): void;
  restHeal(): void;
  restUpgrade(): void;
  restPurge(): void;
  buyCard(index: number): void;
  buyRelic(index: number): void;
  buyRemoval(): void;
  chooseEvent(index: number): void;
  chooseEventCard(index: number | null): void;
  startEventCombat(): void;
  resolveDeckAction(uids: string[]): void;
  cancelDeckAction(): void;

  useVial(slot: number, targetUid?: string | null): boolean;
  discardVial(slot: number): void;
  claimVial(): void;
  buyVial(index: number): void;
  markHintSeen(id: string): void;
  resetHints(): void;

  updateSettings(patch: Partial<Settings>): void;
  resetProgress(): void;
  toast(text: string, tone?: Toast['tone']): void;
  dismissToast(id: number): void;
}

let persistence: Persistence = createPersistence();
let toastSeq = 0;
let enemyToken = 0;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function enemyStepDelay(settings: Settings): number {
  if (!settings.animations) return 30;
  if (settings.fastCombat) return 260;
  return 560;
}

export const useGame = create<GameStore>((set, get) => {
  const initialProfile = persistence.loadProfile();
  const initialSettings = persistence.loadSettings();
  audio.setVolumes(initialSettings.sfxVolume, initialSettings.musicVolume, initialSettings.muted);

  const toast = (text: string, tone: Toast['tone'] = 'info') => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }));
    setTimeout(() => get().dismissToast(id), tone === 'error' ? 2200 : 3200);
  };

  /** Commit a new run state: profile sync, end-of-run bookkeeping and saving. */
  const commitRun = (prev: RunState | null, next: RunState) => {
    let profile = mergeDiscoveries(get().profile, next);
    const notes: string[] = [...get().unlockNotes];

    const newBosses = next.bossesDefeated.slice(prev?.bossesDefeated.length ?? next.bossesDefeated.length);
    for (const id of newBosses) {
      const isWarden = getEncounter(id).pool === 'warden';
      const res = recordBossKill(profile, id, isWarden);
      profile = res.profile;
      for (const n of res.notes) {
        notes.push(n);
        toast(n, 'good');
      }
    }
    const ended = (next.room === 'victory' || next.room === 'defeat') && prev?.room !== next.room;
    if (ended) {
      const res = recordRunEnd(profile, next);
      profile = res.profile;
      notes.push(...res.notes);
      audio.play(next.room === 'victory' ? 'victory' : 'defeat');
    }
    if (profile !== get().profile) persistence.saveProfile(profile);
    persistence.saveRun(next);
    set({ run: next, profile, unlockNotes: notes, hasSave: next.room !== 'victory' && next.room !== 'defeat' });
  };

  const runAction = (fn: (run: RunState) => runApi.RunActionResult, sound?: Parameters<typeof audio.play>[0]): boolean => {
    const run = get().run;
    if (!run) return false;
    const res = fn(run);
    if (res.error) {
      toast(res.error, 'error');
      audio.play('error');
      return false;
    }
    if (sound) audio.play(sound);
    commitRun(run, res.state);
    if (res.state.room === 'combat' && run.room !== 'combat') void driveEnemyPhase();
    return true;
  };

  const commitCombat = (combat: CombatState) => {
    const run = get().run;
    if (!run) return;
    if (combat.phase === 'victory' || combat.phase === 'defeat') set({ endedCombat: combat });
    commitRun(run, runApi.updateCombat(run, combat));
  };

  const driveEnemyPhase = async () => {
    const token = ++enemyToken;
    const first = get().run?.combat;
    if (!first || first.phase !== 'enemy') return;
    set({ enemyPhaseRunning: true });
    try {
      await sleep(Math.min(350, enemyStepDelay(get().settings)));
      for (let guard = 0; guard < 80; guard++) {
        if (token !== enemyToken) return;
        const run = get().run;
        const combat = run?.combat;
        if (!run || run.room !== 'combat' || !combat || combat.phase !== 'enemy') break;
        commitCombat(combatApi.stepEnemies(combat));
        const after = get().run?.combat;
        if (!after || after.phase !== 'enemy') break;
        await sleep(enemyStepDelay(get().settings));
      }
    } finally {
      if (token === enemyToken) set({ enemyPhaseRunning: false });
    }
  };

  const cancelEnemyPhase = () => {
    enemyToken++;
    set({ enemyPhaseRunning: false });
  };

  return {
    screen: 'menu',
    returnTo: 'menu',
    run: null,
    profile: initialProfile,
    settings: initialSettings,
    toasts: [],
    hasSave: persistence.hasRun(),
    enemyPhaseRunning: false,
    unlockNotes: [],
    endedCombat: null,
    clearEndedCombat() {
      set({ endedCombat: null });
    },

    go(screen) {
      set({ screen });
    },
    openSettings() {
      set((s) => ({ returnTo: s.screen === 'settings' ? s.returnTo : s.screen, screen: 'settings' }));
    },
    closeSettings() {
      set((s) => ({ screen: s.returnTo }));
    },

    newRun(heroId, seed, dread = 0) {
      const profile = get().profile;
      if (!profile.unlockedHeroes.includes(heroId)) {
        toast(`${HEROES[heroId].name} is locked.`, 'error');
        return;
      }
      cancelEnemyPhase();
      const level = Math.min(clampDread(dread), profile.maxDread[heroId] ?? 0);
      const run = runApi.createRun(heroId, seed?.trim() || randomSeedString(), unlockMilestones(profile), { dread: level });
      persistence.saveRun(run);
      set({ run, screen: 'run', hasSave: true, unlockNotes: [] });
      commitRun(null, run);
    },
    continueRun() {
      const run = persistence.loadRun();
      if (!run) {
        set({ hasSave: false });
        toast('No valid saved run was found.', 'error');
        return;
      }
      cancelEnemyPhase();
      set({ run, screen: 'run', unlockNotes: [] });
      if (run.combat?.phase === 'enemy') void driveEnemyPhase();
    },
    abandonRun() {
      const run = get().run;
      if (!run) return;
      cancelEnemyPhase();
      commitRun(run, runApi.abandonRun(run));
    },
    returnToMenu() {
      cancelEnemyPhase();
      const run = get().run;
      if (run && (run.room === 'victory' || run.room === 'defeat')) {
        persistence.clearRun();
        set({ run: null, hasSave: false, unlockNotes: [] });
      }
      set({ screen: 'menu', hasSave: persistence.hasRun() });
    },

    selectNode(nodeId) {
      runAction((r) => runApi.enterNode(r, nodeId), 'map');
    },
    playCard(uid, targetUid = null) {
      const run = get().run;
      const combat = run?.combat;
      if (!run || !combat) return false;
      const res = combatApi.playCard(combat, uid, targetUid);
      if (res.error) {
        toast(res.error, 'error');
        audio.play('error');
        return false;
      }
      commitCombat(res.state);
      return true;
    },
    endTurn() {
      const combat = get().run?.combat;
      if (!combat) return;
      const res = combatApi.endTurn(combat);
      if (res.error) {
        toast(res.error, 'error');
        return;
      }
      audio.play('enemyTurn');
      commitCombat(res.state);
      void driveEnemyPhase();
    },
    resolveChoice(uids) {
      const combat = get().run?.combat;
      if (!combat) return;
      const res = combatApi.resolveChoice(combat, uids);
      if (res.error) {
        toast(res.error, 'error');
        return;
      }
      commitCombat(res.state);
    },

    claimGold() {
      runAction(runApi.claimRewardGold, 'gold');
    },
    chooseRewardCard(index) {
      runAction((r) => runApi.chooseRewardCard(r, index), 'cardPlay');
    },
    skipRewardCard() {
      runAction(runApi.skipRewardCard, 'click');
    },
    claimRelic() {
      runAction(runApi.claimRewardRelic, 'relic');
    },
    chooseBossRelic(index) {
      runAction((r) => runApi.chooseBossRelic(r, index), 'relic');
    },
    leaveReward() {
      runAction(runApi.leaveReward, 'click');
    },
    openTreasure() {
      runAction(runApi.openTreasure, 'relic');
    },
    leaveRoom() {
      runAction(runApi.leaveRoom, 'click');
    },
    restHeal() {
      runAction(runApi.restHeal, 'heal');
    },
    restUpgrade() {
      runAction(runApi.restUpgrade, 'click');
    },
    restPurge() {
      runAction(runApi.restPurge, 'click');
    },
    buyCard(index) {
      runAction((r) => runApi.buyShopCard(r, index), 'gold');
    },
    buyRelic(index) {
      runAction((r) => runApi.buyShopRelic(r, index), 'relic');
    },
    buyRemoval() {
      runAction(runApi.buyRemoval, 'click');
    },
    chooseEvent(index) {
      runAction((r) => runApi.chooseEventOption(r, index), 'click');
    },
    chooseEventCard(index) {
      runAction((r) => runApi.chooseEventCard(r, index), index === null ? 'click' : 'cardPlay');
    },
    startEventCombat() {
      runAction(runApi.startEventCombat, 'boss');
    },
    resolveDeckAction(uids) {
      const action = get().run?.deckAction?.action;
      runAction((r) => runApi.resolveDeckAction(r, uids), action === 'upgrade' ? 'upgrade' : 'click');
    },
    cancelDeckAction() {
      runAction(runApi.cancelDeckAction, 'click');
    },

    useVial(slot, targetUid = null) {
      const run = get().run;
      if (!run) return false;
      const res = runApi.useVial(run, slot, targetUid);
      if (res.error) {
        toast(res.error, 'error');
        audio.play('error');
        return false;
      }
      audio.play('buff');
      if (res.combat && (res.combat.phase === 'victory' || res.combat.phase === 'defeat')) set({ endedCombat: res.combat });
      for (const n of res.notes ?? []) toast(n, 'good');
      commitRun(run, res.state);
      return true;
    },
    discardVial(slot) {
      runAction((r) => runApi.discardVial(r, slot), 'click');
    },
    claimVial() {
      runAction(runApi.claimRewardVial, 'relic');
    },
    buyVial(index) {
      runAction((r) => runApi.buyShopVial(r, index), 'gold');
    },
    markHintSeen(id) {
      const profile = get().profile;
      if (profile.seenHints.includes(id)) return;
      const next = { ...profile, seenHints: [...profile.seenHints, id] };
      persistence.saveProfile(next);
      set({ profile: next });
    },
    resetHints() {
      const next = { ...get().profile, seenHints: [] };
      persistence.saveProfile(next);
      set({ profile: next });
    },

    updateSettings(patch) {
      const settings = { ...get().settings, ...patch };
      persistence.saveSettings(settings);
      audio.setVolumes(settings.sfxVolume, settings.musicVolume, settings.muted);
      set({ settings });
    },
    resetProgress() {
      cancelEnemyPhase();
      persistence.resetAll();
      const profile = applyUnlocks(persistence.loadProfile()).profile;
      set({ profile, run: null, hasSave: false, unlockNotes: [] });
      toast('All progress has been reset.', 'info');
    },
    toast,
    dismissToast(id) {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },
  };
});

/** Replace the persistence backend (tests). */
export function setPersistenceForTesting(p: Persistence): void {
  persistence = p;
}

// ---------------------------------------------------------------------------
// Debug / automation hooks (enabled with ?debug in the URL or in dev builds)
// ---------------------------------------------------------------------------

export function installDebugApi(): void {
  if (typeof window === 'undefined') return;
  const enabled = import.meta.env.DEV || new URLSearchParams(window.location.search).has('debug');
  if (!enabled) return;
  const api = {
    store: useGame,
    state: () => useGame.getState(),
    /** Set every living enemy's HP (useful to test victory flows quickly). */
    setEnemyHp(hp: number) {
      const run = useGame.getState().run;
      if (!run?.combat) return;
      const combat = combatApi.mutateCombat(run.combat, (d) => {
        for (const e of d.enemies) if (e.alive) e.hp = Math.min(e.maxHp, Math.max(1, hp));
      });
      useGame.setState({ run: runApi.updateCombat(run, combat) });
    },
    setPlayer(patch: { hp?: number; energy?: number }) {
      const run = useGame.getState().run;
      if (!run?.combat) return;
      const combat = combatApi.mutateCombat(run.combat, (d) => {
        if (patch.hp !== undefined) d.player.hp = patch.hp;
        if (patch.energy !== undefined) d.player.energy = patch.energy;
      });
      useGame.setState({ run: runApi.updateCombat(run, combat) });
    },
    jumpToBoss(which: 'warden' | 'final') {
      const run = useGame.getState().run;
      if (!run) return;
      useGame.setState({ run: runApi.debugJumpToBoss(run, which) });
    },
    /** Position the player right before a node of the given type (for automated testing). */
    goToNodeType(type: string) {
      const run = useGame.getState().run;
      if (!run) return false;
      const nodes = Object.values(run.map.nodes);
      const target = nodes.find((n) => n.type === type && n.row > 0 && n.row <= run.map.wardenRow) ?? nodes.find((n) => n.type === type && n.row > 0);
      if (!target) return false;
      const parent = nodes.find((n) => n.next.includes(target.id))!;
      useGame.setState({ run: { ...run, currentNodeId: parent.id, visited: [...run.visited, parent.id], room: 'map', combat: null, reward: null, shop: null, event: null, treasure: null } });
      return true;
    },
    giveVial(id: string) {
      const run = useGame.getState().run;
      if (!run || run.vials.length >= run.vialSlots) return false;
      useGame.setState({ run: { ...run, vials: [...run.vials, id] } });
      return true;
    },
    patchProfile(patch: Partial<Profile>) {
      const profile = { ...useGame.getState().profile, ...patch };
      persistence.saveProfile(profile);
      useGame.setState({ profile });
    },
    unlockDread(heroId: HeroId, level: number) {
      const profile = useGame.getState().profile;
      const next = { ...profile, maxDread: { ...profile.maxDread, [heroId]: clampDread(level) } };
      persistence.saveProfile(next);
      useGame.setState({ profile: next });
    },
    addGold(amount: number) {
      const run = useGame.getState().run;
      if (!run) return;
      useGame.setState({ run: { ...run, gold: run.gold + amount } });
    },
  };
  (window as unknown as { __ashen: typeof api }).__ashen = api;
}
