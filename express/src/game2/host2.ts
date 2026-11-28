// Client host of the night ruleset (PLAN-V2 3.4, 8.3). V2 made it work; V5 owns it afterwards.
// `game/sessionHost.ts` routes every snapshot with `rules === 'night'` here and keeps owning the session itself.
import { createLocalSession2 } from '../session/localSession2';
import type { RulesetId } from '../shared/ruleset';
import type { Session2, Session2Snapshot } from '../shared/session';
import type { Intent2 } from '../shared/types2';
import { gameAudio } from '../game/audioHost';
import { attachSession, currentSession, leave, reducedMotion, slotParam, urlParams } from '../game/sessionHost';
import { useUi } from '../game/uiStore';
import { HAPTICS, vibrate } from '../platform';
import { browserStorage, useGame } from '../state';
import { rulesetOf, seenHowTo2Of } from '../state/settings';
import { createDevSession2 } from './devSession';
import { createLinkDirector, type LinkDirector, type LinkEvent } from './linkDirector';
import { createLinkRuntime } from './linkRuntime';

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

// ---- the link moment (PLAN-V2 6.3): one director fed with every night snapshot, one runtime with its own frame loop ----
let director: LinkDirector = createLinkDirector({ reduced: reducedMotion });
const linkSubs = new Set<(events: LinkEvent[]) => void>();

export const linkRuntime = createLinkRuntime({
  audio: gameAudio,
  finished: (id) => director.finished(id),
  reduced: reducedMotion,
  trainAfter: () => useGame.getState().settings.trainAfter,
  fast: () => useUi.getState().fast,
  haptic: () => { if (useGame.getState().settings.haptics) vibrate(HAPTICS.complete); },
});

/** The links of this game so far (debug API): which exits were joined and how each was played. */
export const linkLog = (): { slots: [number, number] | null; played: 'run' | 'highlight' | 'pop' }[] =>
  director.log.filter((l) => l.seat === (currentSnapshot()?.seat ?? 0)).map((l) => ({ slots: l.slots, played: l.played }));

/** Subscribes to the director's events (the screen shows the round-end toast and the draw-ins from them). */
export function onLinkEvents(fn: (events: LinkEvent[]) => void): () => void {
  linkSubs.add(fn);
  return () => { linkSubs.delete(fn); };
}

export const currentSnapshot = (): Session2Snapshot | null => useGame.getState().session2;

let raf = 0;
let lastT = 0;
function loop(t: number): void {
  linkRuntime.tick(lastT ? t - lastT : 16);
  lastT = t;
  raf = requestAnimationFrame(loop);
}
function ensureLoop(): void {
  if (raf || typeof requestAnimationFrame === 'undefined') return;
  lastT = 0;
  raf = requestAnimationFrame(loop);
}

/** Called by `sessionHost` for every snapshot with `rules === 'night'`: stores it with `setSession2` and navigates. */
export function handleSnapshot2(snap: Session2Snapshot): void {
  const st = useGame.getState();
  st.setSession2(snap);
  const g = snap.game;
  if (g) {
    ensureLoop();
    const events = director.feed(g, snap.seat);
    linkRuntime.handle(events);
    if (events.length) linkSubs.forEach((f) => f(events));
  }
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
  const fast = useUi.getState().fast;
  let s: Session2 & { setFast(on: boolean): void };
  try {
    s = createLocalSession2({
      seed, name: settings.name, botLevel: o.bot ?? settings.botLevel, storage: browserStorage(),
      resume: o.resume, fast, slot: slotParam(),
    });
  } catch {
    // V4's session has not landed yet: the random-opponent stand-in (V7 deletes it with this fallback)
    s = createDevSession2({ seed, name: settings.name, fast });
  }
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
  director = createLinkDirector({ reduced: reducedMotion });
  linkRuntime.clear();
  useGame.getState().setSession2(null);
}
