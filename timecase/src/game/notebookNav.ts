// A tiny hand-off between the header's hint button and the Notebook tab: «open the notebook at the hints».
let pending = false;
const listeners = new Set<() => void>();

/** Asks the Notebook to scroll to its hints: now if it is mounted, or when it mounts. */
export function requestHintScroll(): void {
  pending = true;
  listeners.forEach((fn) => fn());
}
/** Returns true once after a request. */
export function takeHintScroll(): boolean {
  const was = pending;
  pending = false;
  return was;
}
export function onHintScroll(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
