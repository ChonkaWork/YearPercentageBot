// Shape and invariant check of a saved or received GameState (docs/PLAN.md 7). Shared by the hub store and the local session:
// a damaged file or a save from another build must be dropped, never crash anything.
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS } from '../content/features.ts';
import type { GameState, Rules } from '../shared/types.ts';
import { isArtId, validArtVision } from './art.ts';
import { parseMemory, parseVision } from './ids.ts';
import { viewFor } from './view.ts';

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isSeat = (x: unknown): boolean => x === 0 || x === 1;
const distinct = (a: readonly unknown[]): boolean => new Set(a).size === a.length;

function rowOk(row: unknown, allowed: readonly string[], max: number): boolean {
  return Array.isArray(row) && row.length <= max && distinct(row) && row.every((x) => typeof x === 'string' && allowed.includes(x));
}

export function plausibleGame(rules: Rules, g: unknown): g is GameState {
  if (!isObj(g)) return false;
  const s = g as Record<string, any>;
  if (s.v !== 1 || (s.phase !== 'dream' && s.phase !== 'guess' && s.phase !== 'done')) return false;
  if (!isInt(s.seed) || !isInt(s.game) || s.game < 0 || !isInt(s.seq) || !isInt(s.draws) || !isInt(s.startedAt)) return false;
  if (!isSeat(s.ghost)) return false;
  if (s.deck !== undefined && s.deck !== 'art') return false;
  const art = s.deck === 'art';
  if (!Array.isArray(s.again) || s.again.length !== 2 || s.again.some((x: unknown) => typeof x !== 'boolean')) return false;
  if (!Array.isArray(s.events) || !Array.isArray(s.rounds)) return false;
  if (s.rounds.length < 1 || s.rounds.length > rules.memories) return false;
  if ((s.outcome !== null) !== (s.phase === 'done')) return false;
  if (s.outcome !== null && s.outcome !== 'won' && s.outcome !== 'lost') return false;
  if (s.finishedAt !== null && !isInt(s.finishedAt)) return false;
  let visions = 0;
  for (let i = 0; i < s.rounds.length; i++) {
    const r = s.rounds[i];
    if (!isObj(r) || !Array.isArray(r.cards) || r.cards.length !== rules.spread || !distinct(r.cards)) return false;
    if (!r.cards.every((c: unknown) => typeof c === 'string' && parseMemory(c) !== null)) return false;
    if (!isInt(r.target) || r.target < 0 || r.target >= rules.spread) return false;
    if (!Array.isArray(r.out) || !distinct(r.out) || r.out.some((o: unknown) => !isInt(o) || o < 0 || o >= rules.spread || o === r.target)) return false;
    if (!Array.isArray(r.visions) || !r.visions.every((v: unknown) => typeof v === 'string' && (art ? validArtVision(v) : parseVision(v) !== null))) return false;
    if (typeof r.found !== 'boolean') return false;
    if (i < s.rounds.length - 1 && !r.found) return false;
    visions += r.visions.length;
  }
  const last = s.rounds[s.rounds.length - 1];
  if (!isInt(s.candle) || s.candle !== rules.candle - visions) return false;
  if (!isInt(s.drafts) || s.drafts < 0 || s.drafts > rules.drafts) return false;
  const h = s.hand;
  if (!isObj(h) || !rowOk(h.motifs, MOTIF_IDS, art ? 0 : rules.handMotifs) || !rowOk(h.palettes, PALETTE_IDS, rules.handPalettes) || !rowOk(h.manners, MANNER_IDS, art ? 0 : rules.handManners)) return false;
  if (art ? !(Array.isArray(h.art) && h.art.length <= rules.handArt && distinct(h.art) && h.art.every(isArtId)) : h.art !== undefined) return false;
  if (s.eye !== null && (!isInt(s.eye) || s.eye < 0 || s.eye >= rules.spread || last.out.includes(s.eye))) return false;
  if (s.phase === 'guess' && last.visions.length < 1) return false;
  try {
    viewFor(rules, s as GameState, 0);
    viewFor(rules, s as GameState, 1);
  } catch {
    return false;
  }
  return true;
}
