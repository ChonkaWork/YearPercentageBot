// Shape and invariant check of a saved or received GameState (docs/PLAN.md 7). Shared by the hub store and the local session:
// a damaged file or a save from another build must be dropped, never crash anything.
import { COLORS, TOKENS, type GameState } from '../shared/types.ts';
import { viewFor } from './view.ts';
import type { Content } from './engine.ts';

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function countsOk(t: unknown): boolean {
  if (!isObj(t)) return false;
  return TOKENS.every((k) => isInt(t[k]) && (t[k] as number) >= 0);
}

export function plausibleGame(c: Content, g: unknown): g is GameState {
  if (!isObj(g)) return false;
  const s = g as Partial<GameState> & Record<string, unknown>;
  if (s.v !== 1 || (s.phase !== 'play' && s.phase !== 'done')) return false;
  if (!isInt(s.seed) || !isInt(s.game) || !isInt(s.seq) || !isInt(s.startedAt)) return false;
  if (s.turn !== 0 && s.turn !== 1) return false;
  if (s.first !== 0 && s.first !== 1) return false;
  if (!isInt(s.pending) || s.pending < 0 || s.pending > 3) return false;
  if (typeof s.lastRound !== 'boolean') return false;
  if (!Array.isArray(s.again) || s.again.length !== 2 || !Array.isArray(s.log) || !Array.isArray(s.players) || s.players.length !== 2) return false;
  if (!Array.isArray(s.decks) || s.decks.length !== 3 || !Array.isArray(s.rows) || s.rows.length !== 3 || !Array.isArray(s.patrons)) return false;
  const known = new Set(c.cards.map((x) => x.id));
  const seen = new Set<string>();
  const take = (id: unknown): boolean => {
    if (typeof id !== 'string' || !known.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  };
  for (const d of s.decks) if (!Array.isArray(d) || !d.every(take)) return false;
  for (const r of s.rows) {
    if (!Array.isArray(r) || r.length !== c.rules.rowSize) return false;
    if (!r.every((id) => id === null || take(id))) return false;
  }
  for (const p of s.players) {
    if (!isObj(p) || !countsOk(p.tokens) || !Array.isArray(p.cards) || !Array.isArray(p.reserved) || !Array.isArray(p.patrons) || !isInt(p.turns)) return false;
    if (!(p.cards as unknown[]).every(take)) return false;
    if (p.reserved.length > c.rules.reserveLimit) return false;
    if (!(p.reserved as unknown[]).every((r) => isObj(r) && typeof r.blind === 'boolean' && take(r.card))) return false;
  }
  if (seen.size !== c.cards.length) return false;
  const patronIds = new Set(c.patrons.map((p) => p.id));
  const seenP = new Set<string>();
  const allP = [...s.patrons, ...s.players[0].patrons, ...s.players[1].patrons];
  for (const id of allP) {
    if (typeof id !== 'string' || !patronIds.has(id) || seenP.has(id)) return false;
    seenP.add(id);
  }
  if (!countsOk(s.bank)) return false;
  for (const k of [...COLORS, 'wax'] as const) {
    const total = (s.bank![k] as number) + s.players[0].tokens[k] + s.players[1].tokens[k];
    if (total !== (k === 'wax' ? c.rules.wax : c.rules.bankPerColor)) return false;
  }
  try {
    for (const seat of [0, 1] as const) viewFor(c, s as GameState, seat);
  } catch {
    return false;
  }
  return true;
}
