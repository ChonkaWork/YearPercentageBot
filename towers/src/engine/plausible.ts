// Shape check of a saved game (hub store and the local save): enough to keep a damaged or foreign file from crashing anything
// (docs/PLAN.md 7, 9.1). Anything that fails is dropped by the caller, never fatal.
import { CELLS, POWER_IDS } from './core.ts';
import { legalTurns, viewFor } from './engine.ts';
import type { GameState } from '../shared/types.ts';

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const PHASES = ['pick', 'setup', 'play', 'done'];
const known = new Set<string>(POWER_IDS);

export function plausibleGame(g: unknown): g is GameState {
  if (typeof g !== 'object' || g === null || Array.isArray(g)) return false;
  const s = g as Partial<GameState>;
  if (s.v !== 1 || typeof s.phase !== 'string' || !PHASES.includes(s.phase)) return false;
  if (!isInt(s.seed) || !isInt(s.game) || !isInt(s.seq) || !isInt(s.turnNo) || !isInt(s.startedAt)) return false;
  if (s.turn !== 0 && s.turn !== 1) return false;
  if (s.first !== 0 && s.first !== 1) return false;
  if (typeof s.opts !== 'object' || s.opts === null || typeof s.opts.powers !== 'boolean') return false;
  if (!Array.isArray(s.board) || s.board.length !== CELLS || !s.board.every((b) => isInt(b) && b >= 0 && b <= 4)) return false;
  if (!Array.isArray(s.witches) || s.witches.length !== 2) return false;
  const placed: number[] = [];
  for (const pair of s.witches) {
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((c) => isInt(c) && c >= -1 && c < CELLS)) return false;
    for (const c of pair) if (c >= 0) placed.push(c);
  }
  if (new Set(placed).size !== placed.length) return false;
  if (!Array.isArray(s.powers) || s.powers.length !== 2 || !s.powers.every((p) => p === null || (typeof p === 'string' && known.has(p)))) return false;
  if (!Array.isArray(s.offer) || !s.offer.every((p) => typeof p === 'string' && known.has(p))) return false;
  for (const pair of [s.charges, s.web]) if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(isInt)) return false;
  if (!Array.isArray(s.log) || !Array.isArray(s.again) || s.again.length !== 2) return false;
  if (typeof s.nextPowers !== 'boolean') return false;
  try {
    for (const seat of [0, 1] as const) viewFor(s as GameState, seat);
    if (s.phase === 'play') legalTurns(s as GameState);
  } catch {
    return false;
  }
  return true;
}
