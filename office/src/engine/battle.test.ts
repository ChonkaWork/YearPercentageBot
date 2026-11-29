import { describe, expect, it } from 'vitest';
import { HIREABLE } from '../content/cards';
import { applyEvent } from '../game/battleScript';
import { RULES } from '../shared/constants';
import { rng } from '../shared/rng';
import type { BattleEvent, BattleRecord, Unit } from '../shared/types';
import { heroDamage } from './battle';
import { body, fight, hasKw, U } from './testkit';

type Ev<T extends BattleEvent['t']> = Extract<BattleEvent, { t: T }>;
const of = <T extends BattleEvent['t']>(r: BattleRecord, t: T): Ev<T>[] => r.log.filter((e): e is Ev<T> => e.t === t);
const attacksBy = (r: BattleRecord, uid: number): Ev<'attack'>[] => of(r, 'attack').filter((a) => a.uid === uid);
const idx = (r: BattleRecord, pred: (e: BattleEvent) => boolean): number => r.log.findIndex(pred);
/** Events after index i up to (not including) the next attack or end. */
const window = (r: BattleRecord, i: number): BattleEvent[] => {
  const rest = r.log.slice(i + 1);
  const n = rest.findIndex((e) => e.t === 'attack' || e.t === 'end');
  return n < 0 ? rest : rest.slice(0, n);
};
const BIG = (): Unit => body(60, 1000);

describe('initiative', () => {
  it('the bigger office goes first', () => {
    for (let seed = 1; seed < 20; seed++) {
      expect(fight([body(1, 5), body(1, 5)], [body(1, 5)], { seed }).first).toBe(0);
      expect(fight([body(1, 5)], [body(1, 5), body(1, 5)], { seed }).first).toBe(1);
    }
  });
  it('equal sizes give both seats over 200 seeds', () => {
    let s0 = 0;
    for (let seed = 1; seed <= 200; seed++) if (fight([body(1, 5)], [body(1, 5)], { seed }).first === 0) s0++;
    expect(s0).toBeGreaterThan(60);
    expect(s0).toBeLessThan(140);
  });
});

describe('attack order', () => {
  it('goes left to right and starts a new lap after everyone attacked', () => {
    const a = [body(1, 90), body(1, 90), body(1, 90)];
    const r = fight(a, [body(1, 500)]);
    const mine = of(r, 'attack').filter((x) => a.some((u) => u.uid === x.uid)).map((x) => x.uid);
    const uids = a.map((u) => u.uid);
    expect(mine.slice(0, 7)).toEqual([...uids, ...uids, uids[0]]);
  });
  it('a 0-attack employee never attacks', () => {
    const pal = U('pallet');
    const r = fight([pal], [body(1, 3)]);
    expect(attacksBy(r, pal.uid)).toHaveLength(0);
    expect(r.winner).toBe(1);
  });
  it('two sides of 0 attack draw', () => {
    const r = fight([U('pallet')], [U('pallet')]);
    expect(r.winner).toBeNull();
    expect(r.damage).toBe(0);
    expect(r.health).toEqual([40, 40]);
  });
});

describe('targets', () => {
  it('taunt is always the target while one stands', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const t = body(1, 30, ['taunt']);
      const r = fight([body(2, 100)], [body(1, 30), t, body(1, 30)], { seed });
      const firstDie = idx(r, (e) => e.t === 'die' && e.uids.includes(t.uid));
      const before = r.log.slice(0, firstDie < 0 ? undefined : firstDie).filter((e): e is Ev<'attack'> => e.t === 'attack' && e.uid !== t.uid && [t.uid].every(() => true));
      for (const at of before) if (at.uid === 0 || true) { /* enemy attacks do not target taunt */ }
      const mine = of(r, 'attack').slice(0, firstDie < 0 ? undefined : r.log.slice(0, firstDie).filter((e) => e.t === 'attack').length);
      for (const at of mine) if (r.start[1].some((u) => u.uid === at.target)) expect(at.target).toBe(t.uid);
    }
  });
  it('without taunt every enemy is hit over many seeds', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed <= 150; seed++) {
      const foes = [body(1, 40), body(1, 40), body(1, 40)];
      const r = fight([body(2, 100), body(2, 100), body(2, 100), body(2, 100)], foes, { seed });
      const first = of(r, 'attack').find((a) => foes.some((f) => f.uid === a.target));
      if (first) seen.add(foes.findIndex((f) => f.uid === first.target));
    }
    expect(seen.size).toBe(3);
  });
});

describe('keywords', () => {
  it('shield absorbs one hit of any size and is gone', () => {
    const sh = body(1, 5, ['shield']);
    const r = fight([body(50, 5)], [sh]);
    const hits = of(r, 'hit').filter((h) => h.uid === sh.uid);
    expect(hits[0]).toMatchObject({ n: 0, blocked: true, hp: 5 });
    expect(of(r, 'kw').find((k) => k.uid === sh.uid)!.kw).toEqual([]);
    expect(hits[1]).toMatchObject({ blocked: false });
    expect(r.winner).toBe(0);
  });
  it('toxic fires through any health but not through a shield', () => {
    const cr = U('creed');
    const big = body(1, 50);
    const r1 = fight([cr], [big]);
    expect(of(r1, 'die')[0].uids).toContain(big.uid);
    const sh = body(1, 50, ['shield']);
    const r2 = fight([U('creed')], [sh]);
    const firstAttack = of(r2, 'attack')[0];
    if (firstAttack.target === sh.uid) expect(of(r2, 'hit')[0]).toMatchObject({ blocked: true });
    expect(of(r2, 'die').some((d) => d.uids.includes(sh.uid)) && of(r2, 'hit').filter((h) => h.uid === sh.uid)[0].blocked).toBe(true);
  });
  it('overtime attacks twice and stops when the attacker falls', () => {
    const k = U('karen');
    const r = fight([k, body(0, 10)], [body(1, 100)], { seed: 4 });
    const a = of(r, 'attack');
    const firstKaren = a.findIndex((x) => x.uid === k.uid);
    expect(a[firstKaren + 1].uid).toBe(k.uid);
    const ot = body(1, 1, ['overtime']);
    const r2 = fight([ot, body(0, 5)], [body(5, 50)], { seed: 2 });
    expect(attacksBy(r2, ot.uid)).toHaveLength(1);
  });
  it('cleave hits the neighbours, who do not hit back', () => {
    const ro = U('robert');
    const foes = [body(1, 50), body(1, 50), body(1, 50)];
    const r = fight([ro, body(0, 5)], foes, { seed: 3 });
    const first = of(r, 'attack').find((a) => a.uid === ro.uid)!;
    expect(first.also.length).toBeGreaterThan(0);
    const t = foes.findIndex((f) => f.uid === first.target);
    expect(first.also.length).toBe(t === 1 ? 2 : 1);
    const i = idx(r, (e) => e === first);
    const after = window(r, i).filter((e): e is Ev<'hit'> => e.t === 'hit');
    expect(after.filter((h) => h.uid === ro.uid)).toHaveLength(1);       // only the target hit back
    for (const u of first.also) expect(after.some((h) => h.uid === u && h.n === 5)).toBe(true);
  });
  it('reborn returns once with 1 health and base attack', () => {
    const m = U('mose');
    const r = fight([m], [body(10, 200)]);
    const s = of(r, 'summon')[0];
    expect(s.unit).toMatchObject({ id: 'mose', hp: 1, atk: 4, kw: [] });
    expect(of(r, 'summon')).toHaveLength(1);
    expect(r.log.some((e) => e.t === 'trigger' && e.uid === m.uid && e.why === 'reborn')).toBe(true);
  });
  it('Чед returns with taunt and shield and without reborn', () => {
    const r = fight([U('chad')], [body(30, 500)]);
    const s = of(r, 'summon')[0];
    expect(s.unit.id).toBe('chad');
    expect(s.unit.kw).toEqual(['taunt', 'shield']);
    expect(s.unit.hp).toBe(1);
  });
});

describe('abilities that fire on dismissal', () => {
  const dies = (unit: Unit, others: { left?: Unit[]; right?: Unit[] } = {}, seed = 1) => {
    const u = { ...unit, kw: [...unit.kw, 'taunt' as const] };
    const row = [...(others.left ?? []), u, ...(others.right ?? [])];
    const r = fight(row, [BIG()], { seed });
    const i = idx(r, (e) => e.t === 'trigger' && e.uid === u.uid && e.why === 'fired');
    return { r, u, i, after: i < 0 ? [] : r.log.slice(i + 1) };
  };
  it('Рой: +2 attack to both neighbours', () => {
    const l = body(0, 9), rr = body(0, 9);
    const { after } = dies(U('roy'), { left: [l], right: [rr] });
    const st = after.filter((e): e is Ev<'stat'> => e.t === 'stat').slice(0, 2);
    expect(st.map((s) => s.uid).sort()).toEqual([l.uid, rr.uid].sort());
    expect(st.every((s) => s.atk === 2)).toBe(true);
  });
  it('Кевін: 1 damage to every enemy', () => {
    const k = { ...U('kevin'), kw: ['taunt' as const] };
    const big = BIG();
    const r2 = fight([k, body(0, 9)], [big, body(0, 9)], { seed: 5 });
    const i = idx(r2, (e) => e.t === 'trigger' && e.why === 'fired' && e.uid === k.uid);
    const hits = window(r2, i).filter((e): e is Ev<'hit'> => e.t === 'hit');
    expect(hits.length).toBe(2);
    expect(hits.every((h) => h.n === 1)).toBe(true);
  });
  it('Лонні: a pallet appears at his place', () => {
    const l = body(0, 9), rr = body(0, 9);
    const { after } = dies(U('lonny'), { left: [l], right: [rr] });
    const s = after.find((e): e is Ev<'summon'> => e.t === 'summon')!;
    expect(s.unit.id).toBe('pallet');
    expect(s.at).toBe(1);
  });
  it('Анджела: a toxic cat', () => {
    const { after } = dies(U('angela'));
    const s = after.find((e): e is Ev<'summon'> => e.t === 'summon')!;
    expect(s.unit).toMatchObject({ id: 'cat', atk: 1, hp: 1, kw: ['toxic'] });
  });
  it('Боб Венс: +3/+3 to a random ally', () => {
    const l = body(0, 9);
    const { after } = dies(U('bob_vance'), { left: [l] });
    expect(after.find((e): e is Ev<'stat'> => e.t === 'stat')).toMatchObject({ uid: l.uid, atk: 3, hp: 12 });
  });
  it('Гайд: a shield for every ally', () => {
    const l = body(0, 9), rr = body(0, 9);
    const { after } = dies(U('hide'), { left: [l], right: [rr] });
    const kws = after.filter((e): e is Ev<'kw'> => e.t === 'kw').map((k) => k.uid);
    expect(kws).toEqual(expect.arrayContaining([l.uid, rr.uid]));
  });
  it('Джо: two Dane tokens, the board stops at 7', () => {
    const { after } = dies(U('jo'), { left: [body(0, 9)], right: [body(0, 9)] });
    const s = after.filter((e): e is Ev<'summon'> => e.t === 'summon');
    expect(s.slice(0, 2).map((x) => x.unit.id)).toEqual(['dane', 'dane']);
    expect(s.slice(0, 2).map((x) => x.at)).toEqual([1, 2]);
    // seven seats: six bodies + Джо, one dies, only one Dane fits
    const six = Array.from({ length: 6 }, () => body(0, 9));
    const { r, u } = dies(U('jo'), { left: six });
    const first = r.log.findIndex((e) => e.t === 'trigger' && e.uid === u.uid && e.why === 'fired');
    expect(r.log.slice(first + 1, first + 8).filter((e) => e.t === 'summon')).toHaveLength(1);
  });
  it('навантажувач: 2 damage to every unit of both sides', () => {
    const l = body(0, 9);
    const f = { ...U('forklift'), kw: ['taunt' as const] };
    const r = fight([f, l], [BIG(), body(0, 9)], { seed: 6 });
    const i = idx(r, (e) => e.t === 'trigger' && e.why === 'fired' && e.uid === f.uid);
    const hits = window(r, i).filter((e): e is Ev<'hit'> => e.t === 'hit');
    expect(hits.length).toBe(3);
    expect(hits.every((h) => h.n === 2)).toBe(true);
  });
  it('Кевін за барною стійкою doubles, the golden one triples', () => {
    const count = (gold: boolean): number => {
      const k = { ...U('kevin'), kw: ['taunt' as const] };
      const bar = U('kevin_bar', { gold });
      const r = fight([k, bar], [BIG(), body(0, 99)], { seed: 7 });
      return r.log.filter((e) => e.t === 'trigger' && e.uid === k.uid && e.why === 'fired').length;
    };
    expect(count(false)).toBe(2);
    expect(count(true)).toBe(3);
  });
  it('a golden dismissal ability is doubled', () => {
    const { after } = dies(U('angela', { gold: true }));
    const s = after.find((e): e is Ev<'summon'> => e.t === 'summon')!;
    expect(s.unit).toMatchObject({ id: 'cat', atk: 2, hp: 2 });
  });
});

describe('abilities at the start of the battle', () => {
  const start = (row: Unit[], foe: Unit[] = [body(1, 200)], seed = 1) => fight(row, foe, { seed });
  const beforeFirstAttack = (r: BattleRecord) => { const i = idx(r, (e) => e.t === 'attack'); return r.log.slice(0, i < 0 ? undefined : i); };
  it('Раян-стажер: 1 damage to a random enemy', () => {
    const r = start([U('ryan_temp')]);
    const h = beforeFirstAttack(r).filter((e): e is Ev<'hit'> => e.t === 'hit');
    expect(h).toHaveLength(1);
    expect(h[0].n).toBe(1);
  });
  it('Оскар: +1/+1 to both neighbours', () => {
    const l = body(1, 5), rr = body(1, 5);
    const st = beforeFirstAttack(start([l, U('oscar'), rr])).filter((e): e is Ev<'stat'> => e.t === 'stat');
    expect(st.map((s) => [s.uid, s.atk, s.hp]).sort()).toEqual([[l.uid, 2, 6], [rr.uid, 2, 6]].sort());
  });
  it('Стенлі: +3 health only in the right corner', () => {
    const corner = beforeFirstAttack(start([body(1, 5), U('stanley')])).filter((e) => e.t === 'stat');
    expect(corner).toHaveLength(1);
    const mid = beforeFirstAttack(start([U('stanley'), body(1, 5)])).filter((e) => e.t === 'stat');
    expect(mid).toHaveLength(0);
  });
  it('Джим: -2 attack to the strongest enemy', () => {
    const strong = body(5, 9);
    const st = beforeFirstAttack(start([U('jim')], [strong, body(2, 9)])).filter((e): e is Ev<'stat'> => e.t === 'stat');
    expect(st[0]).toMatchObject({ uid: strong.uid, atk: 3 });
  });
  it('Гейб: a shield to the right; golden, to both neighbours', () => {
    const l = body(1, 5), rr = body(1, 5);
    const one = beforeFirstAttack(start([l, U('gabe'), rr])).filter((e): e is Ev<'kw'> => e.t === 'kw');
    expect(one.map((k) => k.uid)).toEqual([rr.uid]);
    const two = beforeFirstAttack(start([l, U('gabe', { gold: true }), rr])).filter((e): e is Ev<'kw'> => e.t === 'kw');
    expect(two.map((k) => k.uid).sort()).toEqual([l.uid, rr.uid].sort());
  });
  it('Холлі: a shield to both neighbours; golden also +3 health', () => {
    const l = body(1, 5), rr = body(1, 5);
    const a = beforeFirstAttack(start([l, U('holly'), rr]));
    expect(a.filter((e) => e.t === 'kw')).toHaveLength(2);
    expect(a.filter((e) => e.t === 'stat')).toHaveLength(0);
    const g = beforeFirstAttack(start([l, U('holly', { gold: true }), rr]));
    expect(g.filter((e): e is Ev<'stat'> => e.t === 'stat').every((s) => s.hp === 8)).toBe(true);
  });
  it('Пекер: two hits of 2 damage', () => {
    const h = beforeFirstAttack(start([U('packer')])).filter((e): e is Ev<'hit'> => e.t === 'hit');
    expect(h.map((x) => x.n)).toEqual([2, 2]);
  });
  it('Мейк із в\'язниці: -1 attack to every enemy', () => {
    const foes = [body(3, 9), body(2, 9)];
    const st = beforeFirstAttack(start([U('prison_mike')], foes)).filter((e): e is Ev<'stat'> => e.t === 'stat');
    expect(st.map((s) => s.atk).sort()).toEqual([1, 2]);
  });
});

describe('abilities that react in battle', () => {
  it('Енді grows when hurt and survives', () => {
    const andy = U('andy');
    const r = fight([andy], [body(1, 100)]);
    expect(r.log.some((e) => e.t === 'trigger' && e.uid === andy.uid && e.why === 'hurt')).toBe(true);
    expect(of(r, 'stat').find((s) => s.uid === andy.uid)).toMatchObject({ atk: 5, hp: 3 });
  });
  it('Двайт grows when a friend is dismissed', () => {
    const tb = body(1, 1, ['taunt']);
    const d = U('dwight');
    const r = fight([tb, d], [body(5, 100), body(0, 100)], { seed: 9 });
    expect(r.log.some((e) => e.t === 'trigger' && e.uid === d.uid && e.why === 'friendFired')).toBe(true);
    expect(of(r, 'stat').find((s) => s.uid === d.uid)).toMatchObject({ atk: 6, hp: 5 });
  });
});

describe('summons', () => {
  it('respect the 7 seats', () => {
    const row = [U('lonny'), ...Array.from({ length: 6 }, () => body(0, 9))].map((u, i) => (i === 0 ? { ...u, kw: ['taunt' as const] } : u));
    const r = fight(row, [BIG()]);
    for (const e of of(r, 'summon')) expect(e.at).toBeLessThanOrEqual(RULES.boardMax - 1);
    expect(r.final[0].length).toBeLessThanOrEqual(RULES.boardMax);
  });
});

describe('deck events', () => {
  const ev = (card: string, ally: boolean) => ({ card, ally });
  const run = (card: string, ally: boolean) => {
    const mine = [body(2, 20), body(3, 20)];
    const foes = [body(5, 20), body(1, 20, ['shield', 'taunt'])];
    const r = fight(mine, foes, { events: [[ev(card, ally)], []], seed: 3 });
    const first = idx(r, (e) => e.t === 'attack');
    return { r, mine, foes, pre: r.log.slice(0, first < 0 ? undefined : first) };
  };
  it('records the card and which seat played it', () => {
    const { r } = run('reminder', false);
    expect(r.events).toEqual([['reminder'], []]);
    expect(of(r, 'event')[0]).toEqual({ t: 'event', seat: 0, card: 'reminder' });
  });
  it('Нагадую про звіт: -3 attack on the strongest foe; «Свої» deals 2 as well', () => {
    const a = run('reminder', false);
    expect(a.pre.filter((e): e is Ev<'stat'> => e.t === 'stat')[0]).toMatchObject({ uid: a.foes[0].uid, atk: 2 });
    expect(a.pre.some((e) => e.t === 'hit')).toBe(false);
    const b = run('reminder', true);
    expect(b.pre.filter((e) => e.t === 'hit')).toHaveLength(1);
  });
  it('Корпоратив: +1/+1 to all; «Свої» doubles it', () => {
    const a = run('party', false).pre.filter((e): e is Ev<'stat'> => e.t === 'stat');
    expect(a.map((s) => s.atk).sort()).toEqual([3, 4]);
    const b = run('party', true).pre.filter((e): e is Ev<'stat'> => e.t === 'stat');
    expect(b.map((s) => s.hp)).toEqual([21, 21, 22, 22]);
  });
  it('Дедлайн: overtime for the first employee; «Свої» adds +2 attack', () => {
    const a = run('deadline', false);
    expect(a.pre.filter((e): e is Ev<'kw'> => e.t === 'kw')[0]).toMatchObject({ uid: a.mine[0].uid, kw: ['overtime'] });
    const b = run('deadline', true);
    expect(b.pre.filter((e): e is Ev<'stat'> => e.t === 'stat')[0]).toMatchObject({ uid: b.mine[0].uid, atk: 4 });
  });
  it('Скарга в HR: strips the keywords of the strongest foe; «Свої» deals 2 as well', () => {
    const a = run('complaint', false);
    expect(a.pre.filter((e): e is Ev<'kw'> => e.t === 'kw')).toHaveLength(0);   // the strongest foe has none
    const foes = [body(5, 20, ['taunt', 'shield']), body(1, 20)];
    const r = fight([body(2, 20)], foes, { events: [[ev('complaint', true)], []] });
    const kw = of(r, 'kw')[0];
    expect(kw).toMatchObject({ uid: foes[0].uid, kw: [] });
    expect(of(r, 'hit')[0]).toMatchObject({ uid: foes[0].uid, n: 2, blocked: false });
  });
  it('Пожежна тривога: 1 damage to every foe; «Свої» adds 2 on the strongest', () => {
    const a = run('firedrill', false);
    expect(a.pre.filter((e) => e.t === 'hit')).toHaveLength(2);
    expect(a.pre.filter((e): e is Ev<'hit'> => e.t === 'hit').some((h) => h.blocked)).toBe(true);
    const b = run('firedrill', true);
    expect(b.pre.filter((e) => e.t === 'hit')).toHaveLength(3);
  });
  it('events of both sides fire in initiative order', () => {
    const r = fight([body(1, 9), body(1, 9)], [body(1, 9)], { events: [[ev('party', false)], [ev('party', false)]] });
    expect(of(r, 'event').map((e) => e.seat)).toEqual([0, 1]);
    const r2 = fight([body(1, 9)], [body(1, 9), body(1, 9)], { events: [[ev('party', false)], [ev('party', false)]] });
    expect(of(r2, 'event').map((e) => e.seat)).toEqual([1, 0]);
  });
});

describe('determinism and the log', () => {
  it('the same input gives a deeply equal record; boards are not mutated', () => {
    const mk = () => [[U('jim'), U('andy'), U('karen')], [U('chad'), U('lonny'), U('creed'), U('packer')]];
    const [a, b] = mk();
    const before = JSON.stringify([a, b]);
    const r1 = fight(a, b, { seed: 11 });
    expect(JSON.stringify([a, b])).toBe(before);
    const r2 = fight(a, b, { seed: 11 });
    expect(r2).toEqual(r1);
    expect(fight(a, b, { seed: 12 })).not.toEqual(r1);
  });
  it('temp keywords count for the battle', () => {
    const t = body(1, 5);
    t.temp = ['shield'];
    const r = fight([t], [body(1, 5)]);
    expect(r.start[0][0].kw).toEqual(['shield']);
  });
  it('replays to final through applyEvent; end is last; health matches damage (200 battles)', () => {
    const rnd = rng(99);
    const pickRow = (): Unit[] => Array.from({ length: 1 + Math.floor(rnd() * 7) }, () => {
      const d = HIREABLE[Math.floor(rnd() * HIREABLE.length)];
      return U(d.id, { gold: rnd() < 0.15 });
    });
    for (let i = 0; i < 200; i++) {
      const r = fight(pickRow(), pickRow(), { seed: i + 1, round: 1 + (i % 14), floors: [(1 + (i % 5)) as 1, (1 + ((i * 3) % 5)) as 1], events: [[], []] });
      let rows = r.start;
      for (const e of r.log) rows = applyEvent(rows, e);
      expect(rows).toEqual(r.final);
      const last = r.log[r.log.length - 1];
      expect(last.t).toBe('end');
      expect(r.log.filter((e) => e.t === 'end')).toHaveLength(1);
      if (last.t === 'end') {
        expect(last.health).toEqual(r.health);
        expect(last.damage).toBe(r.damage);
        expect(last.winner).toBe(r.winner);
      }
      if (r.winner === null) expect(r.health).toEqual([40, 40]);
      else expect(r.health[r.winner === 0 ? 1 : 0]).toBe(40 - r.damage);
      expect(r.final[0].length <= 7 && r.final[1].length <= 7).toBe(true);
    }
  });
  it('log uids stay unique and a unit never acts after it died', () => {
    const r = fight([U('lonny'), U('mose'), U('chad')], [U('forklift'), U('karen'), U('jo')], { seed: 8 });
    const dead = new Set<number>();
    for (const e of r.log) {
      if (e.t === 'die') for (const u of e.uids) dead.add(u);
      if (e.t === 'attack') expect(dead.has(e.uid)).toBe(false);
    }
  });
});

describe('heroDamage', () => {
  it('is the floor plus the floor of every survivor', () => {
    expect(heroDamage(3, 2, [{ id: 'jim' }, { id: 'toby' }])).toBe(2 + 2 + 1);
    expect(heroDamage(3, 5, [])).toBe(5);
  });
  it('counts tokens as 1', () => {
    expect(heroDamage(3, 1, [{ id: 'pallet' }, { id: 'cat' }, { id: 'dane' }])).toBe(4);
  });
  it('adds pressure from round 9', () => {
    expect(heroDamage(8, 1, [])).toBe(1);
    expect(heroDamage(9, 1, [])).toBe(2);
    expect(heroDamage(12, 1, [])).toBe(5);
  });
  it('is what the end event reports', () => {
    const r = fight([body(9, 9)], [body(1, 1)], { round: 10, floors: [3, 1] });
    expect(r.damage).toBe(3 + 1 + 2);
    expect(hasKw(r.final[0][0], 'taunt')).toBe(false);
  });
});
