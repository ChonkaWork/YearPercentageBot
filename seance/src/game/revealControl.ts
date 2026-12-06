// Runs the reveal of docs/PLAN.md 4.4 over time and keeps the OLD round on screen until it ends (`useGameUi.reveal`).
import { useGameUi } from './gameUi.ts';
import { hasUnseenPick, planReveal, stepsFor, type RevealPlan } from './reveal.ts';
import type { GameView } from '../shared/types.ts';

type Timer = { set: (fn: () => void, ms: number) => unknown; clear: (t: unknown) => void };
const realTimer: Timer = { set: (fn, ms) => setTimeout(fn, ms), clear: (t) => clearTimeout(t as ReturnType<typeof setTimeout>) };

let timers: unknown[] = [];
let timer: Timer = realTimer;
let onVerdict: ((plan: RevealPlan) => void) | null = null;

function clearTimers(): void { for (const t of timers) timer.clear(t); timers = []; }

export const revealControl = {
  /** Test seam. */
  useTimer(t: Timer | null): void { timer = t ?? realTimer; },
  /** Called once per reveal when the verdict shows (vibration lives there). */
  onVerdict(fn: ((plan: RevealPlan) => void) | null): void { onVerdict = fn; },

  /** Starts the reveal of `plan`: input locked, the old round stays, the stages follow on a timer. */
  start(plan: RevealPlan, reduced: boolean): void {
    clearTimers();
    const ui = useGameUi.getState();
    const first = stepsFor(plan, reduced);
    useGameUi.setState({ reveal: { plan, stage: first[0].stage, startedAt: Date.now() }, selected: null, zoom: null, confirm: null });
    for (const step of first) {
      const run = (): void => {
        if (step.stage === 'done') { useGameUi.setState({ reveal: null }); timers = []; return; }
        const cur = useGameUi.getState().reveal;
        if (cur && cur.plan.seq === plan.seq) useGameUi.setState({ reveal: { ...cur, stage: step.stage } });
        if (step.stage === 'verdict') onVerdict?.(plan);
      };
      if (step.at === 0) run(); else timers.push(timer.set(run, step.at));
    }
    void ui;
  },

  /** A tap anywhere, `__seance.reveal.skip()`: straight to the end state. */
  skip(): void {
    const cur = useGameUi.getState().reveal;
    if (!cur) return;
    clearTimers();
    useGameUi.setState({ reveal: null });
  },

  /**
   * One call per new view: plays the last unseen pick, or only marks events as seen (first view of a game, a rematch).
   * Returns the plan that started, if any.
   */
  observe(view: GameView, reduced: boolean): RevealPlan | null {
    const s = useGameUi.getState();
    if (!s.seen || s.seen.game !== view.game) {
      useGameUi.setState({ seen: { game: view.game, seq: view.seq }, arrived: { game: view.game, seq: view.seq } });
      return null;
    }
    const plan = planReveal(view, s.seen.seq);
    useGameUi.setState({ seen: { game: view.game, seq: Math.max(s.seen.seq, view.seq) } });
    if (!plan) return null;
    this.start(plan, reduced);
    return plan;
  },

  stop(): void { clearTimers(); useGameUi.setState({ reveal: null }); },
};

/** True from the first render in which a pick is unseen until the reveal has ended: the app keeps the game screen up (and the Finale waits). */
export function revealBusy(view: GameView | null): boolean {
  if (!view) return false;
  const s = useGameUi.getState();
  if (s.reveal) return true;
  return !!s.seen && s.seen.game === view.game && hasUnseenPick(view, s.seen.seq);
}

/** Hook form of `revealBusy`: re-renders with the store. */
export function useRevealBusy(view: GameView | null): boolean {
  const reveal = useGameUi((s) => s.reveal);
  const seen = useGameUi((s) => s.seen);
  if (!view) return false;
  if (reveal) return true;
  return !!seen && seen.game === view.game && hasUnseenPick(view, seen.seq);
}
