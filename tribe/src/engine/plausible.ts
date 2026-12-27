// Is this object a game the engine could have produced? Used before a saved game is trusted:
// by the hub's store (server/store.ts) and by the local session (docs/PLAN.md 8, 9.1). Never throws.
import { CARDS, isCake, isTask, TASK_IDS, taskOf } from '../content/cards.ts';
import type { GameState, LogEntry, Rules } from '../shared/types.ts';
import { allCards, legalIntents } from './engine.ts';
import { other } from './rules.ts';
import { viewFor } from './view.ts';

const LOG_KINDS: readonly LogEntry['k'][] = ['start', 'arrive', 'last', 'call', 'lure', 'pass', 'task', 'back', 'leave', 'open'];

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && new Set(a).size === a.length && b.every((x) => a.includes(x));
}

export function plausibleGame(rules: Rules, g: unknown): g is GameState {
  try {
    const s = g as GameState;
    if (typeof s !== 'object' || s === null || s.v !== 1) return false;
    if (s.phase !== 'play' && s.phase !== 'done') return false;
    for (const n of [s.seed, s.rs, s.game, s.seq, s.startedAt]) if (typeof n !== 'number' || !Number.isFinite(n)) return false;
    if (!Number.isInteger(s.turnNo) || s.turnNo < 1) return false;
    const seat = (x: unknown): boolean => x === 0 || x === 1;
    if (!seat(s.opener) || !seat(s.turn)) return false;
    if (s.turn !== (s.turnNo % 2 === 1 ? s.opener : other(s.opener))) return false;
    if (!Number.isInteger(s.flipsLeft) || s.flipsLeft < 0 || s.flipsLeft > rules.flips) return false;
    // every card exactly once, nobody over a limit, no cake at a fire
    for (const a of [s.deck, s.pile, s.row, s.tasks, s.gone, s.camps, s.log, s.again]) if (!Array.isArray(a)) return false;
    if (s.camps.length !== 2 || s.again.length !== 2 || !s.again.every((x) => typeof x === 'boolean')) return false;
    for (const c of s.camps) if (!Array.isArray(c.home) || !Array.isArray(c.done)) return false;
    if (!sameSet(allCards(s), CARDS)) return false;
    if (s.row.length > rules.rowMax) return false;
    for (const c of s.camps) if (c.home.length > rules.homeMax || c.home.some(isCake)) return false;
    // every job exactly once, a slot is empty only when the pile is, the score is what the jobs were worth
    if (s.tasks.length !== rules.openTasks) return false;
    const open = s.tasks.filter((t) => t !== null);
    if (open.length < rules.openTasks && s.pile.length > 0) return false;
    const jobs = [...s.pile, ...open, ...s.camps[0].done, ...s.camps[1].done];
    if (!jobs.every(isTask) || !sameSet(jobs, TASK_IDS)) return false;
    for (const c of s.camps) if (c.score !== c.done.reduce((n, t) => n + taskOf(t).points, 0)) return false;
    // the clock
    if (s.lastRound !== (s.deck.length === 0)) return false;
    if (s.phase === 'done' && (!s.lastRound || s.turn === s.opener || typeof s.finishedAt !== 'number')) return false;
    if (s.phase === 'play' && (s.finishedAt !== null || legalIntents(rules, s, s.turn).length === 0)) return false;
    if (!s.log.every((e) => typeof e === 'object' && e !== null && LOG_KINDS.includes(e.k) && seat(e.seat) && Number.isInteger(e.seq))) return false;
    viewFor(rules, s, 0); viewFor(rules, s, 1);
    return true;
  } catch {
    return false;
  }
}
