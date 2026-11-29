import { describe, expect, it } from 'vitest';
import { BRANCHES, RULES } from '../shared/constants';
import type { Effect, Keyword } from '../shared/types';
import { CARDS, DEPTS, EMPLOYEES, HIREABLE, MARKET_CARDS, card, emp } from './cards';
import { BRANCH, DEPT, ERRORS, FLOOR_NAME, HOW_TO, HUB, KEYWORD, UI, errorText, fmt, plural } from './uk';

const FX: Record<Effect['fx'], true> = {
  coins: true, draw: true, freeRefresh: true, discount: true, coinsPerDept: true, buffSelf: true, buffLeft: true, buffRight: true,
  buffRandomOther: true, buffAllOthers: true, buffAll: true, buffOthersDept: true, buffDept: true, buffOnePerDept: true, buffTarget: true,
  tempKwTarget: true, dmgRandomEnemy: true, dmgAllEnemies: true, dmgAll: true, dmgStrongest: true, weakenStrongest: true, weakenAllEnemies: true,
  silenceStrongest: true, buffNeighbors: true, cornerBuff: true, buffRandomAlly: true, tempBuffAll: true, firstOvertime: true,
  shieldRight: true, shieldNeighbors: true, shieldAllAllies: true, summon: true, doubleFired: true,
};
const KWS: Keyword[] = ['taunt', 'shield', 'toxic', 'overtime', 'reborn', 'cleave'];
const effects = (): Effect[] => [
  ...EMPLOYEES.flatMap((e) => (e.ab ? [e.ab, ...(e.ab.gold ? [{ ...e.ab.gold } as Effect] : [])] : [])),
  ...CARDS.flatMap((c) => [...c.fx, ...c.ally]),
];

describe('the card set', () => {
  it('ids are unique', () => {
    expect(new Set(EMPLOYEES.map((e) => e.id)).size).toBe(EMPLOYEES.length);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
    expect(EMPLOYEES.filter((e) => !e.token)).toHaveLength(39);
    expect(EMPLOYEES.filter((e) => e.token)).toHaveLength(3);
    expect(CARDS).toHaveLength(18);
  });
  it('loaders find every id and throw on an unknown one', () => {
    for (const e of EMPLOYEES) expect(emp(e.id)).toBe(e);
    for (const c of CARDS) expect(card(c.id)).toBe(c);
    expect(() => emp('nobody')).toThrow();
    expect(() => card('nothing')).toThrow();
  });
  it('every token, department, keyword and effect name is known', () => {
    for (const e of effects()) {
      expect(FX[e.fx], `fx ${e.fx}`).toBe(true);
      if (e.token) expect(emp(e.token).token).toBe(true);
      if (e.fx === 'summon') expect(e.token).toBeTruthy();
      if (e.dept) expect(DEPTS).toContain(e.dept);
      if (e.kw) expect(KWS).toContain(e.kw);
    }
    for (const e of EMPLOYEES) {
      expect(DEPTS).toContain(e.dept);
      for (const k of e.kw) expect(KWS).toContain(k);
      if (e.ab) expect(['hire', 'turnStart', 'turnEnd', 'cardBought', 'friendSold', 'battleStart', 'fired', 'friendFired', 'hurt', 'aura']).toContain(e.ab.on);
    }
    for (const c of CARDS) { if (c.dept) expect(DEPTS).toContain(c.dept); expect(['coin', 'trick', 'event']).toContain(c.kind); }
  });
  it('every employee has text and textGold both empty or both set; golden text differs when there is an ability', () => {
    for (const e of EMPLOYEES) {
      expect(!!e.text, e.id).toBe(!!e.textGold);
      if (e.ab) { expect(e.text, e.id).not.toBe(''); expect(e.textGold, e.id).not.toBe(e.text); }
      else expect(e.text, e.id).toBe('');
      expect(e.name && e.flavor && e.icon, e.id).toBeTruthy();
      expect(e.atk).toBeGreaterThanOrEqual(0);
      expect(e.hp).toBeGreaterThan(0);
    }
  });
  it('floors 1-5 hold 8, 9, 10, 6, 6 employees', () => {
    const n = [1, 2, 3, 4, 5].map((f) => HIREABLE.filter((e) => e.floor === f).length);
    expect(n).toEqual([8, 9, 10, 6, 6]);
  });
  it('every market card has a positive cost; starters cost 0 and stay off the market', () => {
    for (const c of MARKET_CARDS) expect(c.cost).toBeGreaterThan(0);
    expect(CARDS.filter((c) => c.cost === 0).map((c) => c.id).sort()).toEqual(['coffee', 'spam']);
    expect(Object.keys(RULES.starter).sort()).toEqual(['coffee', 'spam']);
    for (const c of CARDS) { expect(c.text && c.flavor && c.icon).toBeTruthy(); if (c.ally.length) expect(c.allyText).not.toBe(''); if (c.kind === 'trick') expect(c.target).toBe(true); }
  });
});

describe('uk.ts', () => {
  const holes = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  const EXPECT: Record<string, string[]> = {
    lobbyCode: ['code'], setupPartner: ['name'], setupWaiting: ['name'], round: ['n'], floor: ['n'], handPlayHint: ['card'], deck: ['n'], discard: ['n'],
    buy: ['n'], buyCard: ['n'], sell: ['n'], sellConfirm: ['name', 'n'], allyOn: ['dept', 'text'], allyInactive: ['dept'], bonusHint: ['name'],
    readyUnplayed: ['card'], readyCoins: ['coins'], readyWait: ['name'], oppReady: ['name'], oppThinking: ['name'], battleTitle: ['n'], battleFirst: ['name'],
    battleSpeed: ['n'], battleDamageWin: ['n'], battleDamageLose: ['n'], battleDamageHow: ['floor', 'pressure'], battlePressure: ['n'], battleEvent: ['name', 'card'],
    winText: ['loser', 'winner'], loseText: ['loser', 'winner'], resultRounds: ['n'], resultGolds: ['n'], againWaiting: ['name'], partnerAway: ['name'], partnerBack: ['name'],
    toastGold: ['name'], toastFloor: ['n'], toastOppReady: ['name'],
  };
  it('every UI string with placeholders is known, and fmt fills them all', () => {
    for (const [k, v] of Object.entries(UI)) {
      const h = holes(v);
      expect(h, k).toEqual(EXPECT[k] ?? []);
      const vars = Object.fromEntries(h.map((x) => [x, 'X']));
      expect(fmt(v, vars), k).not.toMatch(/[{}]/);
    }
    for (const [k, v] of Object.entries(HUB)) expect(fmt(v, { port: 1, n: 2 }), k).not.toMatch(/[{}]/);
  });
  it('fmt leaves unknown holes empty and plural follows Ukrainian forms', () => {
    expect(fmt('a {x} b', {})).toBe('a  b');
    const f: [string, string, string] = ['монета', 'монети', 'монет'];
    expect([1, 2, 5, 11, 12, 14, 21, 22, 25, 101, 111].map((n) => plural(n, f))).toEqual(['монета', 'монети', 'монет', 'монет', 'монет', 'монет', 'монета', 'монети', 'монет', 'монета', 'монет']);
  });
  it('HOW_TO placeholders all resolve from RULES', () => {
    const keys = new Set<string>();
    for (const sec of HOW_TO) for (const t of sec.text) for (const h of holes(t)) keys.add(h);
    expect(keys.size).toBeGreaterThan(3);
    for (const k of keys) expect(typeof (RULES as unknown as Record<string, unknown>)[k], k).toBe('number');
    for (const sec of HOW_TO) for (const t of sec.text) expect(fmt(t, RULES as unknown as Record<string, number>)).not.toMatch(/[{}]/);
  });
  it('names exist for every department, branch, keyword and floor; errors have text', () => {
    for (const d of DEPTS) expect(DEPT[d].name && DEPT[d].short && DEPT[d].one).toBeTruthy();
    for (const b of BRANCHES) expect(BRANCH[b].name && BRANCH[b].motto).toBeTruthy();
    for (const k of KWS) expect(KEYWORD[k].name && KEYWORD[k].text).toBeTruthy();
    for (const f of [1, 2, 3, 4, 5] as const) expect(FLOOR_NAME[f]).toBeTruthy();
    for (const e of ['bad_phase', 'bad_slot', 'no_coins', 'board_full', 'no_unit', 'bad_target', 'bad_card', 'max_floor', 'already_shredded', 'pick_first', 'no_bonus', 'is_ready', 'branch_taken', 'unknown']) expect(ERRORS[e], e).toBeTruthy();
    expect(errorText(null)).toBe('');
    expect(errorText('is_ready')).toBe(ERRORS.is_ready);
    expect(errorText('???')).toBe(ERRORS.unknown);
  });
});
