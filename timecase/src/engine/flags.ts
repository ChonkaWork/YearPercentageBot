// The world as flags (docs/PLAN.md 2.2). Conditions in the case are written over these.
import type { Cond, GameState } from '../shared/types.ts';

export function flagsOf(s: GameState): Set<string> {
  const f = new Set<string>();
  if (s.synced) f.add('sync');
  if (s.drawer.past) f.add('drawer.past');
  if (s.drawer.present) f.add('drawer.present');
  if (s.bOpen) f.add('b');
  if (s.stash) f.add(`stash:${s.stash}`);
  for (const i of s.labs) f.add(`lab:${i}`);
  for (const c of s.found) f.add(`idx:${c}`);
  for (const o of s.opened) f.add(`node:${o.id}`);
  return f;
}

/** Every `all` flag set, at least one `any` flag set (if `any` exists), no `none` flag set. A missing condition always holds. */
export function holds(cond: Cond | undefined | null, flags: Set<string>): boolean {
  if (!cond) return true;
  if (cond.all && !cond.all.every((f) => flags.has(f))) return false;
  if (cond.any && !cond.any.some((f) => flags.has(f))) return false;
  if (cond.none && cond.none.some((f) => flags.has(f))) return false;
  return true;
}
