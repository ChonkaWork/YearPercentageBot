// The six nights and the three levels as data (docs/PLAN.md 2.11, 2.12).
import type { Campaign, Level, LevelDef, NightDef, NightNo, NightRules } from '../shared/types.ts';
import { LEVELS, NIGHTS } from '../shared/types.ts';

export const NIGHT_DEFS: readonly NightDef[] = [
  { id: 1, exhibits: { nature: 3, antiq: 3, home: 3 }, awake: ['nature'], roam: null, need: 0, mess: 0, calm: 1, loud: 0 },
  { id: 2, exhibits: { nature: 3, antiq: 3, home: 3 }, awake: ['nature'], roam: null, need: 2, mess: 0, calm: 2, loud: 0 },
  { id: 3, exhibits: { nature: 3, antiq: 3, home: 3 }, awake: ['nature'], roam: null, need: 4, mess: 1, calm: 0, loud: 1 },
  { id: 4, exhibits: { nature: 3, antiq: 3, home: 3 }, awake: ['nature'], roam: null, need: 5, mess: 1, calm: 0, loud: 2 },
  { id: 5, exhibits: { nature: 3, antiq: 3, home: 3 }, awake: ['nature'], roam: null, need: 4, mess: 0, calm: 0, loud: 1 },
  { id: 6, exhibits: { nature: 3, antiq: 3, home: 3 }, awake: ['nature'], roam: 'mammoth', need: -1, mess: 0, calm: 3, loud: 0 },
];
export const LEVEL_DEFS: Record<Level, LevelDef> = {
  easy: { id: 'easy', need: -2, mess: 0, limit: 10, calm: 2, loud: 0 },
  normal: { id: 'normal', need: 0, mess: 0, limit: 10, calm: 0, loud: 0 },
  hard: { id: 'hard', need: 1, mess: 1, limit: 9, calm: 0, loud: 0 },
};
/** Stars by the disorder left in all three halls together: at most this much for three, for two; else one. */
export const STARS = { three: 5, two: 11 } as const;

export function nightOf(n: NightNo): NightDef { return NIGHT_DEFS[n - 1]; }

export function rulesOf(night: NightNo, level: Level): NightRules {
  const n = nightOf(night); const l = LEVEL_DEFS[level];
  return { night, level, limit: l.limit, mess: n.mess + l.mess, need: n.need + l.need, calm: n.calm + l.calm, loud: n.loud + l.loud,
    toss: night >= 2, knack: night >= 3, pep: night >= 4, aides: night >= 5, roam: n.roam };
}

// ---------- campaign ----------

export function newCampaign(): Campaign { return { v: 1, stars: NIGHTS.map(() => ({ easy: 0, normal: 0, hard: 0 })) }; }
/** Every night open: for tests, the sim and the debug API. */
export const ALL_OPEN: Campaign = { v: 1, stars: NIGHTS.map(() => ({ easy: 1, normal: 0, hard: 0 })) };
/** The best stars of a night on any level (its lamp in the campaign strip). */
export function lampOf(c: Campaign, night: NightNo): number { return Math.max(...LEVELS.map((l) => c.stars[night - 1][l])); }
/** Night 1 is always open; every other one opens when the night before it was won on any level. */
export function isOpen(c: Campaign, night: NightNo): boolean { return night === 1 || lampOf(c, (night - 1) as NightNo) > 0; }
export function withResult(c: Campaign, night: NightNo, level: Level, stars: number): Campaign {
  return { v: 1, stars: c.stars.map((s, i) => (i === night - 1 ? { ...s, [level]: Math.max(s[level], stars) } : { ...s })) };
}
/** The better of two campaigns, night by night. The hub merges a finished game into its file with it. */
export function mergeCampaign(a: Campaign, b: Campaign): Campaign {
  return { v: 1, stars: a.stars.map((s, i) => ({ easy: Math.max(s.easy, b.stars[i].easy), normal: Math.max(s.normal, b.stars[i].normal), hard: Math.max(s.hard, b.stars[i].hard) })) };
}
export function isCampaign(x: unknown): x is Campaign {
  const c = x as Campaign;
  return typeof c === 'object' && c !== null && c.v === 1 && Array.isArray(c.stars) && c.stars.length === NIGHTS.length
    && c.stars.every((s) => typeof s === 'object' && s !== null && LEVELS.every((l) => [0, 1, 2, 3].includes(s[l])) && Object.keys(s).length === LEVELS.length);
}
/** The night the setup proposes: the first one that is open and not won, else the last. */
export function nextNight(c: Campaign): NightNo { return NIGHTS.find((n) => isOpen(c, n) && lampOf(c, n) === 0) ?? 6; }
