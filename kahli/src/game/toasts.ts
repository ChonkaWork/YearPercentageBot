// Toasts of docs/PLAN.md 9.3: WS-C writes the pure `toastsFor(prev, next, names)` here (with its tests) and installs it in `installToasts`.
// Step 0 only toasts rejected intents (in sessionHost.ts), so do not repeat that one here.
// import { snapshotHooks } from './sessionHost';

export function installToasts(): void {
  // WS-C: snapshotHooks.push((prev, next) => { for (const t of toastsFor(prev, next)) useApp.getState().pushToast(t.text); });
}
