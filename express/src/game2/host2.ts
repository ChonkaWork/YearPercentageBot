// Client host of the night ruleset (PLAN-V2 3.4, 8.3). V2 made it work; V5 owns it afterwards.
// `game/sessionHost.ts` routes every snapshot with `rules === 'night'` here and keeps owning the session itself.
import { createLocalSession2 } from '../session/localSession2';
import type { RulesetId } from '../shared/ruleset';
import type { Session2, Session2Snapshot } from '../shared/session';
import type { Intent2 } from '../shared/types2';
import { attachSession, currentSession, leave, slotParam, urlParams } from '../game/sessionHost';
import { useUi } from '../game/uiStore';
import { browserStorage, useGame } from '../state';
import { rulesetOf, seenHowTo2Of } from '../state/settings';

/** The ruleset of this page: `settings.ruleset` (`?rules=` is applied to it at startup by `main.tsx`). */
export const activeRuleset = (): RulesetId => rulesetOf(useGame.getState().settings);

/** Storage key of the night solo save (`chuh.solo2`, with the `?slot=` suffix like the v1 keys). */
export function solo2Key(slot: string | null = slotParam()): string {
  return slot ? `chuh.solo2.${slot}` : 'chuh.solo2';
}
export function hasResumable2(): boolean {
  try { return browserStorage().getItem(solo2Key()) !== null; } catch { return false; }
}

let howToShown = false;

/** Called by `sessionHost` for every snapshot with `rules === 'night'`: stores it with `setSession2` and navigates. */
export function handleSnapshot2(snap: Session2Snapshot): void {
  const st = useGame.getState();
  st.setSession2(snap);
  const g = snap.game;
  if (snap.mode === 'online' && snap.status === 'lobby' && snap.code && st.screen === 'title') st.nav('lobby');
  if (g && (snap.status === 'playing' || snap.status === 'over')) {
    const target = g.phase === 'over' ? 'results2' : 'game2';
    if (st.screen === 'title' || st.screen === 'lobby' || st.screen === 'game2' || st.screen === 'results2' || st.screen === 'game' || st.screen === 'results') {
      if (target === 'game2' && st.screen !== 'game2' && !seenHowTo2Of(st.settings) && !howToShown) {
        howToShown = true;
        st.updateSettings({ seenHowTo2: true });
        st.nav('howto2');
      } else if (st.screen !== target) st.nav(target);
    }
  }
  if (snap.status === 'idle' && (st.screen === 'game2' || st.screen === 'results2')) st.nav('title');
}

/** Starts a solo game of the night ruleset (reads `settings.botLevel`). */
export function startSolo2(o: { seed?: number; bot?: 'greedy' | 'strong'; resume?: boolean } = {}): void {
  const p = urlParams();
  const seedParam = p.get('seed');
  const seed = o.seed ?? (seedParam !== null && /^\d+$/.test(seedParam) ? Number(seedParam) : Math.floor(Math.random() * 2 ** 31));
  const settings = useGame.getState().settings;
  const s = createLocalSession2({
    seed, name: settings.name, botLevel: o.bot ?? settings.botLevel, storage: browserStorage(),
    resume: o.resume, fast: useUi.getState().fast, slot: slotParam(),
  });
  useUi.getState().setHubError(false);
  attachSession(s as unknown as Parameters<typeof attachSession>[0]);
}

/** Sends a night intent through the current session (online: `intent2` frame; solo: the local session). */
export function send2(intent: Intent2): void {
  const s = currentSession() as unknown as (Session2 & { send2?: (i: Intent2) => void }) | null;
  if (!s) return;
  if (typeof s.send2 === 'function') s.send2(intent);
  else s.send(intent);
}

export function leave2(): void {
  leave();
}

/** Drops the night snapshot (called by `sessionHost.detach`). */
export function clearHost2(): void {
  howToShown = false;
  useGame.getState().setSession2(null);
}
