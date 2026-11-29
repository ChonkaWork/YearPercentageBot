// The «планірка»: a pure, seeded combat resolver (docs/PLAN.md 2.6 and 4). Same input, same log, on every machine.
// Nothing here touches the game state: the engine passes boards in and applies the result.
import { card, emp } from '../content/cards';
import { RULES } from '../shared/constants';
import { rng } from '../shared/rng';
import type { BattleEvent, BattleRecord, BUnitSnap, Effect, EmployeeDef, Floor, Keyword, PendingEvent, Seat, Unit } from '../shared/types';

export interface BattleInput {
  round: number;
  seed: number;                              // mix(game seed, round)
  boards: [Unit[], Unit[]];                  // left to right; `temp` keywords count
  floors: [Floor, Floor];
  health: [number, number];                  // before the battle
  events: [PendingEvent[], PendingEvent[]];
  uidFrom: number;                           // first free uid for summoned tokens
}
export interface BattleOutput { record: BattleRecord; uidNext: number }

interface BU { uid: number; id: string; gold: boolean; seat: Seat; atk: number; hp: number; kw: Set<Keyword>; attacked: boolean; def: EmployeeDef; pos: number }

const KW_ORDER: Keyword[] = ['taunt', 'shield', 'toxic', 'overtime', 'reborn', 'cleave'];
const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

/** The ability of a unit with golden doubling applied. */
export function abilityOf(def: EmployeeDef, gold: boolean): (Effect & { on: string }) | null {
  const ab = def.ab;
  if (!ab) return null;
  if (!gold) return ab;
  if (ab.gold) return { ...ab, ...ab.gold };
  return { ...ab, n: ab.n === undefined ? undefined : ab.n * 2, a: ab.a === undefined ? undefined : ab.a * 2, h: ab.h === undefined ? undefined : ab.h * 2 };
}

/** Hero damage: the winner's floor, plus the floor of every survivor, plus late pressure. */
export function heroDamage(round: number, floor: Floor, survivors: { id: string }[]): number {
  const pressure = Math.max(0, round - RULES.pressureFrom + 1);
  return floor + survivors.reduce((s, u) => s + emp(u.id).floor, 0) + pressure;
}

export function runBattle(inp: BattleInput): BattleOutput {
  const rnd = rng(inp.seed);
  let uid = inp.uidFrom;
  const log: BattleEvent[] = [];
  const mk = (u: Unit, seat: Seat): BU => ({
    uid: u.uid, id: u.id, gold: u.gold, seat, atk: u.atk, hp: u.hp, kw: new Set<Keyword>([...u.kw, ...u.temp]), attacked: false, def: emp(u.id), pos: 0,
  });
  const sides: [BU[], BU[]] = [inp.boards[0].map((u) => mk(u, 0)), inp.boards[1].map((u) => mk(u, 1))];
  const kws = (u: BU): Keyword[] => KW_ORDER.filter((k) => u.kw.has(k));
  const snap = (u: BU): BUnitSnap => ({ uid: u.uid, id: u.id, gold: u.gold, atk: u.atk, hp: u.hp, kw: kws(u) });
  const start: [BUnitSnap[], BUnitSnap[]] = [sides[0].map(snap), sides[1].map(snap)];
  const first: Seat = sides[0].length > sides[1].length ? 0 : sides[1].length > sides[0].length ? 1 : rnd() < 0.5 ? 0 : 1;
  let active: Seat = first;

  const onBoard = (u: BU): boolean => u.hp > 0 && sides[u.seat].includes(u);
  const pick = <T>(list: T[]): T => list[Math.floor(rnd() * list.length)];
  const living = (seat: Seat): BU[] => sides[seat].filter((u) => u.hp > 0);

  function strongest(seat: Seat): BU | null {
    let best: BU | null = null;
    for (const u of living(seat)) if (!best || u.atk > best.atk || (u.atk === best.atk && u.hp > best.hp)) best = u;
    return best;
  }
  function stat(u: BU, da: number, dh: number): void {
    if (!da && !dh) return;
    u.atk = Math.max(0, u.atk + da);
    u.hp += dh;
    log.push({ t: 'stat', uid: u.uid, atk: u.atk, hp: u.hp });
  }
  function giveKw(u: BU, kw: Keyword): void {
    if (u.kw.has(kw)) return;
    u.kw.add(kw);
    log.push({ t: 'kw', uid: u.uid, kw: kws(u) });
  }
  function damage(u: BU, n: number, toxic = false): void {
    if (n <= 0 || u.hp <= 0) return;
    if (u.kw.has('shield')) {
      u.kw.delete('shield');
      log.push({ t: 'hit', uid: u.uid, n: 0, blocked: true, hp: u.hp });
      log.push({ t: 'kw', uid: u.uid, kw: kws(u) });
      return;
    }
    u.hp -= n;
    if (toxic && u.hp > 0) u.hp = 0;
    log.push({ t: 'hit', uid: u.uid, n, blocked: false, hp: u.hp });
    if (u.hp > 0) {
      const ab = abilityOf(u.def, u.gold);
      if (ab?.on === 'hurt') { log.push({ t: 'trigger', uid: u.uid, why: 'hurt' }); stat(u, ab.a ?? 0, ab.h ?? 0); }
    }
  }
  function summon(seat: Seat, at: number, id: string, gold: boolean, hp?: number, dropKw?: Keyword): BU | null {
    const S = sides[seat];
    if (S.length >= RULES.boardMax) return null;
    const def = emp(id);
    const m = gold ? 2 : 1;
    const u: BU = { uid: uid++, id, gold, seat, atk: def.atk * m, hp: hp ?? def.hp * m, kw: new Set(def.kw), attacked: false, def, pos: 0 };
    if (dropKw) u.kw.delete(dropKw);
    const idx = Math.max(0, Math.min(at, S.length));
    S.splice(idx, 0, u);
    log.push({ t: 'summon', seat, at: idx, unit: snap(u) });
    return u;
  }
  function neighbours(u: BU): BU[] {
    const S = sides[u.seat];
    const i = S.indexOf(u);
    return [S[i - 1], S[i + 1]].filter((x): x is BU => !!x && x.hp > 0);
  }

  /** A battle effect. `self` is the acting unit (null for a deck event), `at` is where summons go. */
  function run(e: Effect, seat: Seat, self: BU | null, gold: boolean, at: number): number {
    const foe = other(seat);
    let placed = 0;
    switch (e.fx) {
      case 'dmgRandomEnemy':
        for (let i = 0; i < (e.times ?? 1); i++) { const E = living(foe); if (E.length) damage(pick(E), e.n ?? 0); }
        break;
      case 'dmgAllEnemies': for (const u of living(foe)) damage(u, e.n ?? 0); break;
      case 'dmgAll': for (const u of [...living(seat), ...living(foe)]) damage(u, e.n ?? 0); break;
      case 'dmgStrongest': { const s = strongest(foe); if (s) damage(s, e.n ?? 0); break; }
      case 'weakenStrongest': { const s = strongest(foe); if (s) stat(s, -(e.n ?? 0), 0); break; }
      case 'weakenAllEnemies': for (const u of living(foe)) stat(u, -(e.n ?? 0), 0); break;
      case 'silenceStrongest': {
        const s = strongest(foe);
        if (s && s.kw.size) { s.kw.clear(); log.push({ t: 'kw', uid: s.uid, kw: [] }); }
        break;
      }
      case 'buffNeighbors':
        if (!self) break;
        if (self.hp > 0) { for (const u of neighbours(self)) stat(u, e.a ?? 0, e.h ?? 0); break; }
        // fired: the two who stood next to the dead one (`at` is the gap it left)
        for (const u of [sides[seat][at - 1], sides[seat][at]]) if (u && u.hp > 0) stat(u, e.a ?? 0, e.h ?? 0);
        break;
      case 'cornerBuff': { const S = sides[seat]; if (self && S[S.length - 1] === self) stat(self, e.a ?? 0, e.h ?? 0); break; }
      case 'buffRandomAlly': { const A = living(seat).filter((u) => u !== self); if (A.length) stat(pick(A), e.a ?? 0, e.h ?? 0); break; }
      case 'buffSelf': if (self && self.hp > 0) stat(self, e.a ?? 0, e.h ?? 0); break;
      case 'tempBuffAll': for (const u of living(seat)) stat(u, e.a ?? 0, e.h ?? 0); break;
      case 'firstOvertime': { const u = living(seat)[0]; if (u) { giveKw(u, 'overtime'); stat(u, e.a ?? 0, 0); } break; }
      case 'shieldRight': if (self) { const S = sides[seat]; const u = S[S.indexOf(self) + 1]; if (u && u.hp > 0) giveKw(u, 'shield'); } break;
      case 'shieldNeighbors': if (self) for (const u of neighbours(self)) { giveKw(u, 'shield'); stat(u, e.a ?? 0, e.h ?? 0); } break;
      case 'shieldAllAllies': for (const u of living(seat)) { if (u === self) continue; giveKw(u, 'shield'); stat(u, e.a ?? 0, e.h ?? 0); } break;
      case 'summon':
        for (let i = 0; i < (e.times ?? 1); i++) if (summon(seat, at + placed, e.token!, gold)) placed++;
        break;
      default: break;                        // recruit-only effects do nothing in a battle
    }
    return placed;
  }

  /** Removes the dead and runs «звільнення», «повернення» and friend triggers until the table is stable. */
  function cleanup(): void {
    for (let guard = 0; guard < 50; guard++) {
      const dead: BU[] = [];
      for (const seat of [active, other(active)] as Seat[]) {
        let alive = 0;
        for (const u of sides[seat]) { if (u.hp <= 0) { u.pos = alive; dead.push(u); } else alive++; }
      }
      if (!dead.length) return;
      for (const seat of [0, 1] as Seat[]) sides[seat] = sides[seat].filter((u) => u.hp > 0);
      log.push({ t: 'die', uids: dead.map((u) => u.uid) });
      for (const d of dead) {
        const shift = (n: number): void => { if (n) for (const x of dead) if (x !== d && x.seat === d.seat && x.pos >= d.pos) x.pos += n; };
        let placed = 0;
        const ab = abilityOf(d.def, d.gold);
        if (ab?.on === 'fired') {
          let times = 1;
          for (const f of sides[d.seat]) { const fa = abilityOf(f.def, f.gold); if (fa?.fx === 'doubleFired') times = Math.max(times, 1 + (fa.n ?? 1)); }
          for (let i = 0; i < times; i++) {
            log.push({ t: 'trigger', uid: d.uid, why: 'fired' });
            placed += run(ab, d.seat, d, d.gold, d.pos + placed);
          }
        }
        if (d.kw.has('reborn')) {
          log.push({ t: 'trigger', uid: d.uid, why: 'reborn' });
          if (summon(d.seat, d.pos + placed, d.id, d.gold, 1, 'reborn')) placed++;
        }
        shift(placed);
        for (const f of [...sides[d.seat]]) {
          const fa = abilityOf(f.def, f.gold);
          if (fa?.on === 'friendFired' && f.hp > 0) { log.push({ t: 'trigger', uid: f.uid, why: 'friendFired' }); run(fa, f.seat, f, f.gold, 0); }
        }
      }
    }
  }

  // ---- start of the battle: deck events, then «вихід на планірку», both in initiative order ----
  const order: Seat[] = [first, other(first)];
  for (const seat of order) {
    for (const ev of inp.events[seat]) {
      const c = card(ev.card);
      log.push({ t: 'event', seat, card: ev.card });
      for (const e of [...c.fx, ...(ev.ally ? c.ally : [])]) run(e, seat, null, false, 0);
      cleanup();
    }
  }
  for (const seat of order) {
    for (const u of [...sides[seat]]) {
      const ab = abilityOf(u.def, u.gold);
      if (ab?.on !== 'battleStart' || !onBoard(u)) continue;
      log.push({ t: 'trigger', uid: u.uid, why: 'start' });
      run(ab, seat, u, u.gold, sides[seat].indexOf(u) + 1);
      cleanup();
    }
  }

  // ---- attacks ----
  function nextAttacker(seat: Seat): BU | null {
    const S = sides[seat];
    let u = S.find((x) => !x.attacked && x.atk > 0);
    if (!u && S.some((x) => x.atk > 0)) { for (const x of S) x.attacked = false; u = S.find((x) => x.atk > 0); }
    return u ?? null;
  }
  let passes = 0;
  for (let actions = 0; actions < RULES.battleCap && sides[0].length && sides[1].length; ) {
    const a = nextAttacker(active);
    if (!a) { if (++passes >= 2) break; active = other(active); continue; }
    passes = 0;
    const swings = a.kw.has('overtime') ? 2 : 1;
    for (let i = 0; i < swings; i++) {
      const E = sides[other(active)];
      if (!onBoard(a) || !E.length) break;
      const taunts = E.filter((x) => x.kw.has('taunt'));
      const t = pick(taunts.length ? taunts : E);
      const also = a.kw.has('cleave') ? neighbours(t) : [];
      log.push({ t: 'attack', uid: a.uid, target: t.uid, also: also.map((x) => x.uid) });
      const out = a.atk, back = t.atk, aTox = a.kw.has('toxic'), tTox = t.kw.has('toxic');
      damage(t, out, aTox);
      for (const x of also) damage(x, out, aTox);
      damage(a, back, tTox);
      cleanup();
    }
    a.attacked = true;
    actions++;
    active = other(active);
  }

  const winner: Seat | null = sides[0].length && !sides[1].length ? 0 : sides[1].length && !sides[0].length ? 1 : null;
  const dmg = winner === null ? 0 : heroDamage(inp.round, inp.floors[winner], sides[winner]);
  const health: [number, number] = [inp.health[0], inp.health[1]];
  if (winner !== null) health[other(winner)] -= dmg;
  log.push({ t: 'end', winner, damage: dmg, health: [health[0], health[1]] });
  return {
    record: { round: inp.round, first, floors: [inp.floors[0], inp.floors[1]], events: [inp.events[0].map((e) => e.card), inp.events[1].map((e) => e.card)], start, log, final: [sides[0].map(snap), sides[1].map(snap)], winner, damage: dmg, health },
    uidNext: uid,
  };
}
