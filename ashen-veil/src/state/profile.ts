/**
 * Persistent meta-progression: unlocks, discoveries and lifetime statistics.
 */
import { HEROES } from '../content/heroes';
import { MAX_DREAD } from '../engine/dread';
import type { HeroId, Profile, RunState, UnlockReq } from '../engine/types';

export const PROFILE_VERSION = 1;
export const RUNS_FOR_GRAVEBOUND = 3;

export const HISTORY_CAP = 30;

function sanitizeMaxDread(raw: unknown): Partial<Record<HeroId, number>> {
  const out: Partial<Record<HeroId, number>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!(k in HEROES) || typeof v !== 'number' || !Number.isFinite(v)) continue;
    out[k as HeroId] = Math.min(MAX_DREAD, Math.max(0, Math.floor(v)));
  }
  return out;
}

export function defaultProfile(): Profile {
  return {
    version: PROFILE_VERSION,
    unlockedHeroes: ['knight', 'witch'],
    discoveredCards: [],
    discoveredRelics: [],
    runs: 0,
    wins: 0,
    losses: 0,
    bestFloor: 0,
    wardenKills: 0,
    bossKills: {},
    heroWins: {},
    history: [],
    maxDread: {},
    seenHints: [],
  };
}

export function sanitizeProfile(raw: unknown): Profile {
  const d = defaultProfile();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<Profile>;
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const heroes = strings(r.unlockedHeroes).filter((h): h is HeroId => h in HEROES);
  const profile: Profile = {
    version: PROFILE_VERSION,
    unlockedHeroes: Array.from(new Set<HeroId>([...d.unlockedHeroes, ...heroes])),
    discoveredCards: strings(r.discoveredCards),
    discoveredRelics: strings(r.discoveredRelics),
    runs: n(r.runs),
    wins: n(r.wins),
    losses: n(r.losses),
    bestFloor: n(r.bestFloor),
    wardenKills: n(r.wardenKills),
    bossKills: r.bossKills && typeof r.bossKills === 'object' ? { ...(r.bossKills as Record<string, number>) } : {},
    heroWins: r.heroWins && typeof r.heroWins === 'object' ? { ...(r.heroWins as Partial<Record<HeroId, number>>) } : {},
    history: Array.isArray(r.history) ? r.history.slice(0, HISTORY_CAP) : [],
    maxDread: sanitizeMaxDread(r.maxDread),
    seenHints: strings(r.seenHints),
  };
  return applyUnlocks(profile).profile;
}

export function unlockMilestones(p: Profile): UnlockReq[] {
  const out: UnlockReq[] = [];
  if (p.wardenKills > 0) out.push('wardenKill');
  if (p.wins > 0) out.push('firstWin');
  return out;
}

/** Recompute unlocks. Returns human-readable notes for anything newly unlocked. */
export function applyUnlocks(p: Profile): { profile: Profile; notes: string[] } {
  const notes: string[] = [];
  const unlocked = new Set(p.unlockedHeroes);
  if (!unlocked.has('gravebound') && (p.wardenKills > 0 || p.runs >= RUNS_FOR_GRAVEBOUND)) {
    unlocked.add('gravebound');
    notes.push('New hero unlocked: The Gravebound');
  }
  return { profile: { ...p, unlockedHeroes: [...unlocked] }, notes };
}

export function mergeDiscoveries(p: Profile, run: RunState): Profile {
  const cards = new Set(p.discoveredCards);
  const relics = new Set(p.discoveredRelics);
  let changed = false;
  for (const id of run.seenCards) if (!cards.has(id)) (cards.add(id), (changed = true));
  for (const c of run.deck) if (!cards.has(c.id)) (cards.add(c.id), (changed = true));
  for (const id of run.seenRelics) if (!relics.has(id)) (relics.add(id), (changed = true));
  for (const id of run.relics) if (!relics.has(id)) (relics.add(id), (changed = true));
  if (!changed) return p;
  return { ...p, discoveredCards: [...cards], discoveredRelics: [...relics] };
}

export function recordBossKill(p: Profile, encounterId: string, isWarden: boolean): { profile: Profile; notes: string[] } {
  const next: Profile = {
    ...p,
    bossKills: { ...p.bossKills, [encounterId]: (p.bossKills[encounterId] ?? 0) + 1 },
    wardenKills: p.wardenKills + (isWarden ? 1 : 0),
  };
  const wasLocked = unlockMilestones(p);
  const res = applyUnlocks(next);
  if (isWarden && !wasLocked.includes('wardenKill')) res.notes.push("New relic unlocked: Warden's Sigil");
  return res;
}

export function recordRunEnd(p: Profile, run: RunState): { profile: Profile; notes: string[] } {
  const victory = !!run.outcome?.victory;
  const hadWin = p.wins > 0;
  const next: Profile = {
    ...mergeDiscoveries(p, run),
    runs: p.runs + 1,
    wins: p.wins + (victory ? 1 : 0),
    losses: p.losses + (victory ? 0 : 1),
    bestFloor: Math.max(p.bestFloor, run.visited.length),
    heroWins: victory ? { ...p.heroWins, [run.heroId]: (p.heroWins[run.heroId] ?? 0) + 1 } : p.heroWins,
    history: [
      {
        heroId: run.heroId,
        victory,
        floor: run.visited.length,
        killedBy: run.outcome?.killedBy,
        date: Date.now(),
        seed: run.seed,
        dread: run.dread,
        durationMs: Math.max(0, Date.now() - run.startedAt),
        relics: [...run.relics],
        deck: run.deck.map((c) => (c.upgraded ? `${c.id}+` : c.id)),
        stats: { ...run.stats },
      },
      ...p.history,
    ].slice(0, HISTORY_CAP),
  };
  const dreadNotes: string[] = [];
  if (victory && run.dread >= (p.maxDread[run.heroId] ?? 0) && run.dread < MAX_DREAD) {
    next.maxDread = { ...p.maxDread, [run.heroId]: run.dread + 1 };
    dreadNotes.push(`Dread ${run.dread + 1} unlocked for ${HEROES[run.heroId].name}`);
  }
  const res = applyUnlocks(next);
  res.notes.push(...dreadNotes);
  if (victory && !hadWin) res.notes.push('New relic unlocked: Eternal Brazier');
  return res;
}
