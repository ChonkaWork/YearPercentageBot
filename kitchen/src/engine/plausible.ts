// Shape check of a saved GameState (docs/PLAN.md 9). A damaged file or a save from another build is dropped, never fatal.
import type { Content, GameState } from '../shared/types.ts';
import { viewFor } from './view.ts';

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const nonNeg = (x: unknown): x is number => isInt(x) && x >= 0;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export function plausibleGame(c: Content, g: unknown): g is GameState {
  if (!isObj(g)) return false;
  const s = g as Record<string, unknown>;
  if (s.v !== 1 || s.setId !== c.id || (s.phase !== 'play' && s.phase !== 'done')) return false;
  if (!nonNeg(s.seed) || !nonNeg(s.throws) || !nonNeg(s.seq) || !nonNeg(s.game) || !nonNeg(s.turnNo) || !isInt(s.startedAt)) return false;
  if (s.turn !== 0 && s.turn !== 1) return false;
  if (s.first !== 0 && s.first !== 1) return false;
  if (s.step !== 'roll' && s.step !== 'decide' && s.step !== 'buy') return false;
  if (typeof s.rethrown !== 'boolean' || typeof s.extra !== 'boolean' || typeof s.lastChance !== 'boolean') return false;
  if (!Array.isArray(s.dice) || !s.dice.every(isInt) || !Array.isArray(s.log)) return false;
  if (!Array.isArray(s.coins) || s.coins.length !== 2 || !s.coins.every(nonNeg)) return false;
  if (!Array.isArray(s.again) || s.again.length !== 2 || !s.again.every((x) => typeof x === 'boolean')) return false;
  if (!Array.isArray(s.stats) || s.stats.length !== 2 || !s.stats.every(isObj)) return false;
  const known = new Set(c.cards.map((d) => d.id));
  const marks = new Set<string>(c.landmarks.map((m) => m.id));
  if (!Array.isArray(s.cards) || s.cards.length !== 2 || !Array.isArray(s.marks) || s.marks.length !== 2) return false;
  for (const t of s.cards) {
    if (!isObj(t)) return false;
    for (const [k, v] of Object.entries(t)) if (!known.has(k) || !nonNeg(v)) return false;
  }
  for (const m of s.marks) if (!Array.isArray(m) || !m.every((x) => typeof x === 'string' && marks.has(x))) return false;
  if (!isObj(s.supply)) return false;
  for (const [k, v] of Object.entries(s.supply)) if (!known.has(k) || !nonNeg(v)) return false;
  try {
    for (const seat of [0, 1] as const) viewFor(c, s as unknown as GameState, seat);
  } catch {
    return false;
  }
  return true;
}
