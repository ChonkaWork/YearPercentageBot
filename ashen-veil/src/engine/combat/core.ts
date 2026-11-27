/**
 * Combat mechanics: entities, damage, block, statuses, card piles and the
 * centralized effect resolver. All functions here mutate a CombatState draft.
 * These pieces are mutually recursive (damage triggers hooks that resolve effects),
 * so they live together in one module.
 */
import { getCardDef } from '../../content/cards';
import { getEnemyDef } from '../../content/enemies';
import { getRelicDef } from '../../content/relics';
import { BALANCE } from '../balance';
import { nextFloat, shuffleInPlace, randInt } from '../rng';
import { STATUSES, isDebuff } from '../statuses';
import type {
  CardSpec,
  CombatCard,
  CombatState,
  Condition,
  Effect,
  EffectOrigin,
  EnemyState,
  Entity,
  FrozenCtx,
  FxEventInput,
  LogTone,
  PlayerState,
  RelicCombatRules,
  ScalarId,
  StatusId,
  TargetSel,
  Value,
} from '../types';

const MAX_FX = 120;
const MAX_LOG = 60;
const MAX_ENEMIES = 5;

export interface EffectCtx extends FrozenCtx {
  chosen?: CombatCard;
}

// ---------------------------------------------------------------------------
// Bookkeeping
// ---------------------------------------------------------------------------

export function pushFx(s: CombatState, ev: FxEventInput): void {
  s.fxSeq += 1;
  s.fx.push({ ...ev, id: s.fxSeq } as CombatState['fx'][number]);
  if (s.fx.length > MAX_FX) s.fx.splice(0, s.fx.length - MAX_FX);
}

export function log(s: CombatState, text: string, tone: LogTone = 'system'): void {
  s.logSeq += 1;
  s.log.push({ id: s.logSeq, text, tone });
  if (s.log.length > MAX_LOG) s.log.splice(0, s.log.length - MAX_LOG);
}

export function nextUid(s: CombatState, prefix: string): string {
  s.uidSeq += 1;
  return `${prefix}${s.uidSeq}`;
}

export function rngFn(s: CombatState): () => number {
  return () => nextFloat(s);
}

// ---------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------

export function isPlayer(e: Entity): e is PlayerState {
  return e.side === 'player';
}

export function isAlive(e: Entity): boolean {
  return isPlayer(e) ? e.hp > 0 : e.alive;
}

export function getEntity(s: CombatState, uid: string | null): Entity | null {
  if (!uid) return null;
  if (s.player.uid === uid) return s.player;
  return s.enemies.find((e) => e.uid === uid) ?? null;
}

export function livingEnemies(s: CombatState): EnemyState[] {
  return s.enemies.filter((e) => e.alive);
}

export function opponentsOf(s: CombatState, src: Entity): Entity[] {
  if (isPlayer(src)) return livingEnemies(s);
  return s.player.hp > 0 ? [s.player] : [];
}

export function alliesOf(s: CombatState, src: Entity): Entity[] {
  if (isPlayer(src)) return [s.player];
  return livingEnemies(s);
}

export function entityName(e: Entity): string {
  return isPlayer(e) ? 'You' : e.name;
}

export function status(e: Entity, id: StatusId): number {
  return e.statuses[id] ?? 0;
}

function selectTargets(s: CombatState, ctx: EffectCtx, sel: TargetSel): Entity[] {
  const src = getEntity(s, ctx.sourceUid);
  if (!src) return [];
  switch (sel) {
    case 'self':
      return [src];
    case 'target': {
      if (!isPlayer(src)) return s.player.hp > 0 ? [s.player] : [];
      const t = getEntity(s, ctx.targetUid);
      return t && isAlive(t) ? [t] : [];
    }
    case 'allOpponents':
      return opponentsOf(s, src);
    case 'randomOpponent': {
      const opp = opponentsOf(s, src);
      if (opp.length === 0) return [];
      return [opp[Math.floor(nextFloat(s) * opp.length)]];
    }
    case 'allAllies':
      return alliesOf(s, src);
    case 'otherAllies':
      return alliesOf(s, src).filter((a) => a.uid !== src.uid);
    default:
      return [];
  }
}

// ---------------------------------------------------------------------------
// Relic helpers
// ---------------------------------------------------------------------------

function relicRules(s: CombatState): { id: string; rules: RelicCombatRules }[] {
  const out: { id: string; rules: RelicCombatRules }[] = [];
  for (const id of s.relics) {
    const rules = getRelicDef(id).combat;
    if (rules) out.push({ id, rules });
  }
  return out;
}

export type NumericRelicRule =
  | 'firstTurnEnergy'
  | 'firstTurnDraw'
  | 'energyPerTurn'
  | 'drawPerTurn'
  | 'retainBlock'
  | 'attackDamagePercent'
  | 'attackDamagePercentBelowHalf';

export function sumRelicRule(s: CombatState, key: NumericRelicRule): number {
  return relicRules(s).reduce((sum, r) => sum + (r.rules[key] ?? 0), 0);
}

export type RelicEffectHook = 'onCombatStart' | 'onTurnStart' | 'onEnemyDeath' | 'onLoseHpFromCard' | 'onPowerPlayed';

export function triggerRelics(s: CombatState, hook: RelicEffectHook): void {
  for (const { id, rules } of relicRules(s)) {
    const effects = rules[hook];
    if (!effects || effects.length === 0) continue;
    pushFx(s, { kind: 'relic', relic: id });
    resolveEffects(s, effects, triggerCtx(s));
  }
}

export function triggerEveryNthTurn(s: CombatState): void {
  for (const { id, rules } of relicRules(s)) {
    const rule = rules.everyNthTurn;
    if (rule && s.turn % rule.n === 0) {
      pushFx(s, { kind: 'relic', relic: id });
      resolveEffects(s, rule.effects, triggerCtx(s));
    }
  }
}

export function triggerCtx(s: CombatState, sourceUid?: string): EffectCtx {
  return {
    sourceUid: sourceUid ?? s.player.uid,
    targetUid: null,
    x: 0,
    cardUid: null,
    killedAny: false,
    lastTargetDead: false,
    origin: 'trigger',
  };
}

// ---------------------------------------------------------------------------
// Values & conditions
// ---------------------------------------------------------------------------

function printedCost(spec: CardSpec): number {
  return spec.cost === 'X' ? 0 : spec.cost;
}

export function evalScalar(s: CombatState, scalar: ScalarId, ctx: EffectCtx): number {
  const src = getEntity(s, ctx.sourceUid);
  const tgt = getEntity(s, ctx.targetUid);
  switch (scalar) {
    case 'selfBlock':
      return src?.block ?? 0;
    case 'selfRiposte':
      return src ? status(src, 'riposte') : 0;
    case 'targetPoison':
      return tgt ? status(tgt, 'poison') : 0;
    case 'targetBurn':
      return tgt ? status(tgt, 'burn') : 0;
    case 'missingHp':
      return src ? Math.max(0, src.maxHp - src.hp) : 0;
    case 'hpLostThisTurn':
      return s.counters.hpLostThisTurn;
    case 'exhaustPileSize':
      return s.exhaust.length;
    case 'x':
      return ctx.x;
    case 'chosenCost':
      return ctx.chosen ? printedCost(cardSpec(ctx.chosen)) : 0;
    case 'handSize':
      return s.hand.length;
    case 'livingMinions':
      return s.enemies.filter((e) => e.alive && e.isMinion).length;
    case 'attacksThisTurn':
      return s.counters.attacksThisTurn;
    default:
      return 0;
  }
}

export function evalValue(s: CombatState, v: Value, ctx: EffectCtx): number {
  if (typeof v === 'number') return v;
  const raw = evalScalar(s, v.scalar, ctx);
  let scaledPart = Math.floor((raw * (v.mult ?? 1)) / (v.div ?? 1));
  if (v.max !== undefined) scaledPart = Math.min(v.max, scaledPart);
  return (v.base ?? 0) + scaledPart;
}

export function checkCondition(s: CombatState, cond: Condition, ctx: EffectCtx): boolean {
  const src = getEntity(s, ctx.sourceUid);
  const tgt = getEntity(s, ctx.targetUid);
  switch (cond.kind) {
    case 'targetHas':
      return !!tgt && status(tgt, cond.status) >= (cond.min ?? 1);
    case 'selfHas':
      return !!src && status(src, cond.status) >= (cond.min ?? 1);
    case 'targetDead':
      return !!tgt && !isAlive(tgt);
    case 'killedAny':
      return ctx.killedAny;
    case 'selfHpBelow':
      return !!src && src.hp < (src.maxHp * cond.percent) / 100;
    case 'targetIntendsAttack': {
      if (!tgt || isPlayer(tgt) || !tgt.intent) return false;
      const move = getEnemyDef(tgt.defId).moves[tgt.intent];
      return !!move && move.effects.some((e) => e.kind === 'damage');
    }
    case 'powerActive':
      return s.counters.powersPlayed > 0;
    case 'selfBlockAtLeast':
      return !!src && src.block >= cond.amount;
    case 'anyOpponentHas':
      return !!src && opponentsOf(s, src).some((o) => status(o, cond.status) > 0);
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Damage, HP, block
// ---------------------------------------------------------------------------

/** Final attack damage from `attacker` to `defender` for a printed base amount. */
export function attackDamage(s: CombatState, attacker: Entity | null, defender: Entity | null, base: number): number {
  let d = base;
  if (attacker) d += status(attacker, 'might') + status(attacker, 'fervor');
  d = Math.max(0, d);
  if (attacker && status(attacker, 'weak') > 0) d *= BALANCE.damage.weakMultiplier;
  if (attacker && isPlayer(attacker)) {
    let pct = sumRelicRule(s, 'attackDamagePercent');
    if (attacker.hp < attacker.maxHp / 2) pct += sumRelicRule(s, 'attackDamagePercentBelowHalf');
    d *= 1 + pct / 100;
  }
  if (defender && status(defender, 'vulnerable') > 0) d *= BALANCE.damage.vulnerableMultiplier;
  return Math.max(0, Math.floor(d));
}

/** Block gained from a card or enemy action (affected by Resolve and Brittle). */
export function actionBlock(entity: Entity, base: number): number {
  let b = base + status(entity, 'resolve');
  if (status(entity, 'brittle') > 0) b *= BALANCE.damage.brittleMultiplier;
  return Math.max(0, Math.floor(b));
}

export interface DamageResult {
  blocked: number;
  unblocked: number;
  killed: boolean;
}

export function dealDamage(
  s: CombatState,
  source: Entity | null,
  target: Entity,
  amount: number,
  opts: { attack: boolean },
): DamageResult {
  if (!isAlive(target) || amount <= 0) return { blocked: 0, unblocked: 0, killed: false };
  const blocked = Math.min(target.block, amount);
  target.block -= blocked;
  const wouldLose = amount - blocked;
  const lost = wouldLose > 0 ? loseHpInternal(s, target, wouldLose, 'other', true) : 0;
  pushFx(s, { kind: 'damage', target: target.uid, amount: lost, blocked, attack: opts.attack, source: source?.uid });
  if (source && isPlayer(source)) {
    s.counters.damageDealt += lost;
    s.counters.maxHit = Math.max(s.counters.maxHit, lost);
  }
  if (isPlayer(target)) s.counters.damageTaken += lost;
  const killed = !isAlive(target);

  if (opts.attack && source && source.uid !== target.uid) {
    if (lost > 0 && status(target, 'bulwark') > 0) changeStatus(s, target, 'bulwark', -1);
    if (lost > 0 && isPlayer(source) && status(source, 'lifesteal') > 0 && isAlive(source)) {
      healEntity(s, source, status(source, 'lifesteal'));
    }
    const riposte = status(target, 'riposte');
    if (riposte > 0 && isAlive(target) && isAlive(source)) {
      dealDamage(s, target, source, riposte, { attack: false });
    }
  }
  return { blocked, unblocked: lost, killed };
}

/**
 * Remove HP directly (ignores Block). Applies Shroud, half-HP reactions and death.
 * Returns the HP actually lost.
 */
export function loseHpInternal(
  s: CombatState,
  target: Entity,
  amount: number,
  cause: 'poison' | 'burn' | 'self' | 'other',
  silent = false,
): number {
  if (!isAlive(target) || amount <= 0) return 0;
  let amt = amount;
  if (!isPlayer(target)) {
    const shroud = status(target, 'shroud');
    if (shroud > 0 && s.phase === 'player') {
      const allowed = Math.max(0, shroud - target.damageTakenThisTurn);
      amt = Math.min(amt, allowed);
      target.damageTakenThisTurn += amt;
      if (amt < amount) log(s, `${target.name}'s Shroud absorbs the blow.`, 'enemy');
    }
  }
  if (amt <= 0) return 0;
  const prevHp = target.hp;
  target.hp -= amt;
  if (!silent) pushFx(s, { kind: 'hpLoss', target: target.uid, amount: amt, cause });
  if (isPlayer(target)) {
    s.counters.hpLostThisTurn += amt;
    s.counters.hpLostThisCombat += amt;
    if (!silent) s.counters.damageTaken += amt;
  } else {
    checkHalfHp(s, target, prevHp);
  }
  if (target.hp <= 0) handleDeath(s, target);
  return Math.min(amt, prevHp);
}

function checkHalfHp(s: CombatState, e: EnemyState, prevHp: number): void {
  const def = getEnemyDef(e.defId);
  if (!def.onHalfHp || e.flags.halfTriggered) return;
  const half = e.maxHp / 2;
  if (prevHp > half && e.hp <= half && e.hp > 0) {
    e.flags.halfTriggered = 1;
    e.intent = def.onHalfHp.move;
    pushFx(s, { kind: 'intentChange', target: e.uid });
    if (def.onHalfHp.banner) pushFx(s, { kind: 'banner', text: def.onHalfHp.banner, sub: e.name, style: 'phase' });
    log(s, `${e.name}: ${def.onHalfHp.banner ?? 'changes its plan!'}`, 'bad');
  }
}

function handleDeath(s: CombatState, target: Entity): void {
  if (isPlayer(target)) {
    const vow = status(target, 'deathless_vow');
    if (vow > 0) {
      delete target.statuses.deathless_vow;
      target.hp = Math.min(target.maxHp, vow);
      pushFx(s, { kind: 'revive', target: target.uid });
      log(s, 'Deathless Vow: you refuse to fall!', 'good');
      return;
    }
    for (const id of s.relics) {
      const pct = getRelicDef(id).run?.deathSavePercent;
      if (pct && !s.relicState[`used_${id}`]) {
        s.relicState[`used_${id}`] = 1;
        target.hp = Math.max(1, Math.ceil((target.maxHp * pct) / 100));
        pushFx(s, { kind: 'relic', relic: id });
        pushFx(s, { kind: 'revive', target: target.uid });
        log(s, `${getRelicDef(id).name} shatters and pulls you back from death!`, 'good');
        return;
      }
    }
    target.hp = 0;
    s.phase = 'defeat';
    log(s, 'You have fallen.', 'bad');
    return;
  }

  const e = target;
  if (status(e, 'undying') > 0) {
    delete e.statuses.undying;
    for (const id of Object.keys(e.statuses) as StatusId[]) if (isDebuff(id)) delete e.statuses[id];
    e.hp = Math.max(1, Math.floor(e.maxHp / 2));
    e.block = 0;
    e.flags.revived = 1;
    changeStatus(s, e, 'might', 3);
    pushFx(s, { kind: 'revive', target: e.uid });
    pushFx(s, { kind: 'banner', text: 'It rises again', sub: e.name, style: 'phase' });
    log(s, `${e.name} rises again, wreathed in fury!`, 'bad');
    return;
  }
  e.hp = 0;
  e.alive = false;
  e.block = 0;
  e.statuses = {};
  e.intent = null;
  s.counters.kills += 1;
  pushFx(s, { kind: 'death', target: e.uid });
  log(s, `${e.name} is destroyed.`, 'good');

  const def = getEnemyDef(e.defId);
  if (def.onDeath) resolveEffects(s, def.onDeath, triggerCtx(s, e.uid));

  if (s.player.hp > 0) {
    triggerRelics(s, 'onEnemyDeath');
    const feast = status(s.player, 'grave_feast');
    if (feast > 0) resolveEffects(s, [{ kind: 'energy', amount: 1 }, { kind: 'draw', amount: feast }], triggerCtx(s));
  }
  checkCombatEnd(s);
}

/** Victory when every non-minion enemy is dead; remaining minions collapse. */
export function checkCombatEnd(s: CombatState): void {
  if (s.phase === 'defeat' || s.phase === 'victory') return;
  if (s.player.hp <= 0) {
    s.phase = 'defeat';
    return;
  }
  const leaders = s.enemies.filter((e) => e.alive && !e.isMinion);
  if (leaders.length > 0) return;
  for (const m of s.enemies.filter((e) => e.alive)) {
    m.alive = false;
    m.hp = 0;
    m.intent = null;
    pushFx(s, { kind: 'death', target: m.uid });
  }
  s.phase = 'victory';
  s.pending = null;
  log(s, 'Victory.', 'good');
}

export function healEntity(s: CombatState, target: Entity, amount: number): number {
  if (!isAlive(target) || amount <= 0) return 0;
  const healed = Math.min(amount, target.maxHp - target.hp);
  if (healed <= 0) return 0;
  target.hp += healed;
  pushFx(s, { kind: 'heal', target: target.uid, amount: healed });
  return healed;
}

export function gainBlock(s: CombatState, target: Entity, amount: number, fromCard: boolean): void {
  if (!isAlive(target) || amount <= 0) return;
  target.block += amount;
  pushFx(s, { kind: 'block', target: target.uid, amount });
  if (isPlayer(target) && fromCard) {
    const creed = status(target, 'shield_creed');
    if (creed > 0) {
      const foes = livingEnemies(s);
      if (foes.length > 0) {
        const foe = foes[Math.floor(nextFloat(s) * foes.length)];
        dealDamage(s, target, foe, creed, { attack: false });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Statuses
// ---------------------------------------------------------------------------

/** Raw status change without application rules (Ward, bonuses). */
export function changeStatus(s: CombatState, target: Entity, id: StatusId, delta: number): void {
  if (delta === 0) return;
  const next = (target.statuses[id] ?? 0) + delta;
  if (next <= 0) delete target.statuses[id];
  else target.statuses[id] = next;
  pushFx(s, { kind: 'status', target: target.uid, status: id, delta });
}

/** Apply a status following all game rules. */
export function applyStatus(s: CombatState, source: Entity | null, target: Entity, id: StatusId, amount: number): void {
  if (amount === 0 || !isAlive(target)) return;
  const def = STATUSES[id];
  if (amount > 0 && def.kind === 'debuff' && source && source.uid !== target.uid && status(target, 'ward') > 0) {
    changeStatus(s, target, 'ward', -1);
    log(s, `${entityName(target)}'s Ward negates ${def.name}.`, isPlayer(target) ? 'good' : 'enemy');
    return;
  }
  let amt = amount;
  if (amt > 0 && source && isPlayer(source) && !isPlayer(target)) {
    for (const { rules } of relicRules(s)) amt += rules.statusBonus?.[id] ?? 0;
    if (id === 'burn') amt += status(source, 'pyre_sigil');
  }
  if (def.flag && amt > 0) {
    if ((target.statuses[id] ?? 0) > 0) return;
    amt = 1;
  }
  changeStatus(s, target, id, amt);
  if (amt > 0 && def.duration && s.phase === 'enemy') {
    const list = s.skipDecay[target.uid] ?? (s.skipDecay[target.uid] = []);
    if (!list.includes(id)) list.push(id);
  }
}

/** Poison and Burn tick at the start of their owner's turn. */
export function tickDamageOverTime(s: CombatState, e: Entity): void {
  const poison = status(e, 'poison');
  if (poison > 0) {
    loseHpInternal(s, e, poison, 'poison');
    if (e.statuses.poison !== undefined) changeStatus(s, e, 'poison', -1);
    if (!isAlive(e)) return;
  }
  const burn = status(e, 'burn');
  if (burn > 0) {
    loseHpInternal(s, e, burn, 'burn');
    if (e.statuses.burn !== undefined) {
      const slowBurn = !isPlayer(e) && status(s.player, 'undying_flame') > 0;
      const next = slowBurn ? burn - 1 : Math.floor(burn / 2);
      changeStatus(s, e, 'burn', next - burn);
    }
  }
}

/** Resolve end-of-turn status hooks for an entity. */
export function statusTurnEnd(s: CombatState, e: Entity): void {
  for (const id of Object.keys(e.statuses) as StatusId[]) {
    const def = STATUSES[id];
    const n = e.statuses[id] ?? 0;
    if (n <= 0 || !isAlive(e)) continue;
    if (def.onTurnEnd) resolveEffects(s, def.onTurnEnd(n), triggerCtx(s, e.uid));
    if (def.decayOnTurnEnd && e.statuses[id]) changeStatus(s, e, id, -def.decayOnTurnEnd);
    if (def.expiresAtTurnEnd && e.statuses[id]) changeStatus(s, e, id, -(e.statuses[id] ?? 0));
  }
}

export function statusTurnStart(s: CombatState, e: Entity): void {
  for (const id of Object.keys(e.statuses) as StatusId[]) {
    const def = STATUSES[id];
    const n = e.statuses[id] ?? 0;
    if (n <= 0 || !def.onTurnStart || !isAlive(e)) continue;
    resolveEffects(s, def.onTurnStart(n), triggerCtx(s, e.uid));
  }
}

// ---------------------------------------------------------------------------
// Cards & piles
// ---------------------------------------------------------------------------

export function cardSpec(card: { id: string; upgraded: boolean }): CardSpec {
  const def = getCardDef(card.id);
  return card.upgraded && def.upgraded ? def.upgraded : def.base;
}

export function isUpgradable(card: { id: string; upgraded: boolean }): boolean {
  return !card.upgraded && getCardDef(card.id).upgraded !== null;
}

export function effectiveCost(s: CombatState, card: CombatCard): number {
  const spec = cardSpec(card);
  if (spec.cost === 'X') return s.player.energy;
  return card.costThisTurn ?? spec.cost;
}

export function drawCards(s: CombatState, count: number): number {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (s.hand.length >= BALANCE.hand.maxHandSize) break;
    if (s.draw.length === 0) {
      if (s.discard.length === 0) break;
      s.draw = shuffleInPlace(s, [...s.discard]);
      s.discard = [];
      pushFx(s, { kind: 'shuffle' });
    }
    const card = s.draw.pop();
    if (!card) break;
    s.hand.push(card);
    drawn++;
  }
  if (drawn > 0) pushFx(s, { kind: 'draw', count: drawn });
  return drawn;
}

export function exhaustCard(s: CombatState, card: CombatCard): void {
  card.costThisTurn = undefined;
  s.exhaust.push(card);
  s.counters.exhaustedThisTurn += 1;
  pushFx(s, { kind: 'exhaust', uid: card.uid, card: card.id });
  const communion = status(s.player, 'veil_communion');
  if (communion > 0) drawCards(s, communion);
  const familiar = status(s.player, 'cinder_familiar');
  if (familiar > 0) {
    resolveEffects(s, [{ kind: 'status', status: 'burn', amount: familiar, target: 'randomOpponent' }], triggerCtx(s));
  }
}

export function addCardToPile(s: CombatState, cardId: string, to: 'hand' | 'draw' | 'discard', upgraded = false): void {
  const card: CombatCard = { uid: nextUid(s, 'c'), id: cardId, upgraded };
  if (to === 'hand' && s.hand.length < BALANCE.hand.maxHandSize) s.hand.push(card);
  else if (to === 'draw') {
    const pos = randInt(s, 0, s.draw.length);
    s.draw.splice(pos, 0, card);
  } else s.discard.push(card);
}

function removeFromHand(s: CombatState, uid: string): CombatCard | null {
  const idx = s.hand.findIndex((c) => c.uid === uid);
  if (idx < 0) return null;
  return s.hand.splice(idx, 1)[0];
}

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------

export function createEnemy(s: CombatState, defId: string, hpScale = 1): EnemyState {
  const def = getEnemyDef(defId);
  const hp = Math.round(randInt(s, def.hp[0], def.hp[1]) * hpScale);
  return {
    uid: nextUid(s, 'e'),
    side: 'enemy',
    defId,
    name: def.name,
    hp,
    maxHp: hp,
    block: 0,
    statuses: { ...(def.startStatuses ?? {}) },
    alive: true,
    isMinion: def.kind === 'minion',
    intent: null,
    history: [],
    moveCount: 0,
    flags: {},
    damageTakenThisTurn: 0,
    justSpawned: false,
  };
}

export function chooseIntent(s: CombatState, e: EnemyState): void {
  const def = getEnemyDef(e.defId);
  const living = livingEnemies(s);
  const moveId = def.ai({
    moveCount: e.moveCount,
    history: e.history,
    hp: e.hp,
    maxHp: e.maxHp,
    flags: e.flags,
    statuses: e.statuses,
    livingAllies: living.length,
    livingMinions: living.filter((x) => x.isMinion).length,
    rng: rngFn(s),
  });
  e.intent = def.moves[moveId] ? moveId : Object.keys(def.moves)[0];
  e.moveCount += 1;
}

function summon(s: CombatState, enemyId: string, count: number, max: number, summoner: Entity | null): void {
  const living = livingEnemies(s);
  const existing = living.filter((e) => e.defId === enemyId).length;
  const room = Math.min(count, max - existing, MAX_ENEMIES - living.length);
  for (let i = 0; i < room; i++) {
    const spawn = createEnemy(s, enemyId);
    spawn.justSpawned = s.phase === 'enemy';
    chooseIntent(s, spawn);
    const deadSlot = s.enemies.findIndex((e) => !e.alive && e.isMinion);
    if (deadSlot >= 0) s.enemies[deadSlot] = spawn;
    else s.enemies.push(spawn);
    pushFx(s, { kind: 'summon', target: spawn.uid });
  }
  if (room > 0 && summoner) log(s, `${entityName(summoner)} summons ${room > 1 ? `${room} ` : ''}${getEnemyDef(enemyId).name}${room > 1 ? 's' : ''}.`, 'enemy');
}

// ---------------------------------------------------------------------------
// Effect resolver
// ---------------------------------------------------------------------------

function isActionOrigin(origin: EffectOrigin): boolean {
  return origin !== 'trigger';
}

/**
 * Resolve a list of effects in order. Returns false if resolution paused for a player choice;
 * the remaining effects are stored in `s.pending`.
 */
export function resolveEffects(s: CombatState, effects: Effect[], ctx: EffectCtx): boolean {
  for (let i = 0; i < effects.length; i++) {
    if (s.phase === 'defeat') return true;
    const e = effects[i];
    if (e.kind === 'if') {
      const branch = checkCondition(s, e.cond, ctx) ? e.then : (e.else ?? []);
      return resolveEffects(s, [...branch, ...effects.slice(i + 1)], ctx);
    }
    if (e.kind === 'choose') {
      if (s.phase === 'victory') continue;
      const paused = beginChoice(s, e, effects.slice(i + 1), ctx);
      if (paused) return false;
      continue;
    }
    resolveOne(s, e, ctx);
  }
  return true;
}

function resolveOne(s: CombatState, e: Exclude<Effect, { kind: 'if' } | { kind: 'choose' }>, ctx: EffectCtx): void {
  const src = getEntity(s, ctx.sourceUid);
  switch (e.kind) {
    case 'damage': {
      const hits = Math.max(0, evalValue(s, e.hits ?? 1, ctx));
      const attack = isActionOrigin(ctx.origin);
      for (let h = 0; h < hits; h++) {
        if (src && !isAlive(src) && !isPlayer(src)) break;
        if (s.phase === 'defeat') break;
        const targets = selectTargets(s, ctx, e.target ?? 'target');
        for (const t of targets) {
          const tctx: EffectCtx = { ...ctx, targetUid: t.uid };
          let base = evalValue(s, e.amount, tctx);
          if (e.bonus && checkCondition(s, e.bonus.if, tctx)) base += evalValue(s, e.bonus.amount, tctx);
          const amount = attack ? attackDamage(s, src, t, base) : base;
          const res = dealDamage(s, src, t, amount, { attack });
          if (res.killed) ctx.killedAny = true;
        }
      }
      return;
    }
    case 'block': {
      for (const t of selectTargets(s, ctx, e.target ?? 'self')) {
        let base = evalValue(s, e.amount, ctx);
        if (e.bonus && checkCondition(s, e.bonus.if, ctx)) base += evalValue(s, e.bonus.amount, ctx);
        const amount = isActionOrigin(ctx.origin) ? actionBlock(t, base) : base;
        gainBlock(s, t, amount, ctx.origin === 'card');
      }
      return;
    }
    case 'status': {
      for (const t of selectTargets(s, ctx, e.target ?? 'target')) {
        applyStatus(s, src, t, e.status, evalValue(s, e.amount, { ...ctx, targetUid: t.uid }));
      }
      return;
    }
    case 'removeStatus': {
      for (const t of selectTargets(s, ctx, e.target ?? 'target')) {
        const cur = status(t, e.status);
        if (cur > 0) changeStatus(s, t, e.status, -cur);
      }
      return;
    }
    case 'cleanse': {
      for (const t of selectTargets(s, ctx, e.target ?? 'self')) {
        for (const id of Object.keys(t.statuses) as StatusId[]) {
          if (isDebuff(id)) changeStatus(s, t, id, -(t.statuses[id] ?? 0));
        }
      }
      return;
    }
    case 'stripBlock': {
      for (const t of selectTargets(s, ctx, e.target ?? 'target')) {
        if (t.block > 0) {
          t.block = 0;
          pushFx(s, { kind: 'block', target: t.uid, amount: 0 });
        }
      }
      return;
    }
    case 'multiplyStatus': {
      for (const t of selectTargets(s, ctx, e.target ?? 'target')) {
        const cur = status(t, e.status);
        if (cur > 0) changeStatus(s, t, e.status, cur * e.factor - cur);
      }
      return;
    }
    case 'multiplyBlock': {
      if (src && src.block > 0) {
        const extra = src.block * e.factor - src.block;
        gainBlock(s, src, extra, false);
      }
      return;
    }
    case 'draw': {
      if (src && isPlayer(src)) drawCards(s, evalValue(s, e.amount, ctx));
      return;
    }
    case 'energy': {
      const n = evalValue(s, e.amount, ctx);
      if (n > 0 && s.player.hp > 0) {
        s.player.energy += n;
        pushFx(s, { kind: 'energy', amount: n });
      }
      return;
    }
    case 'heal': {
      for (const t of selectTargets(s, ctx, e.target ?? 'self')) healEntity(s, t, evalValue(s, e.amount, ctx));
      return;
    }
    case 'loseHp': {
      for (const t of selectTargets(s, ctx, e.target ?? 'self')) {
        const lost = loseHpInternal(s, t, evalValue(s, e.amount, ctx), 'self');
        if (lost > 0 && isPlayer(t) && ctx.origin === 'card' && t.hp > 0) {
          const martyr = status(t, 'martyrdom');
          if (martyr > 0) applyStatus(s, t, t, 'might', martyr);
          triggerRelics(s, 'onLoseHpFromCard');
        }
      }
      return;
    }
    case 'maxHp': {
      const n = evalValue(s, e.amount, ctx);
      if (n !== 0 && s.player.hp > 0) {
        s.player.maxHp = Math.max(1, s.player.maxHp + n);
        s.player.hp = Math.min(s.player.maxHp, Math.max(1, s.player.hp + Math.max(0, n)));
        if (n > 0) pushFx(s, { kind: 'heal', target: s.player.uid, amount: n });
        log(s, `Max HP ${n > 0 ? '+' : ''}${n}.`, 'good');
      }
      return;
    }
    case 'addCard': {
      for (let i = 0; i < e.count; i++) addCardToPile(s, e.card, e.to, e.upgraded ?? false);
      return;
    }
    case 'exhaustHand': {
      const victims = s.hand.filter((c) => e.filter === 'all' || getCardDef(c.id).type !== 'attack');
      for (const card of victims) {
        const removed = removeFromHand(s, card.uid);
        if (!removed) continue;
        exhaustCard(s, removed);
        if (e.perCard) resolveEffects(s, e.perCard, { ...ctx, chosen: removed });
      }
      return;
    }
    case 'upgradeHand': {
      for (const c of s.hand) if (isUpgradable(c)) c.upgraded = true;
      return;
    }
    case 'freeRandomCard': {
      const options = s.hand.filter((c) => {
        const spec = cardSpec(c);
        return !spec.unplayable && spec.cost !== 'X' && effectiveCost(s, c) > 0;
      });
      if (options.length > 0) options[Math.floor(nextFloat(s) * options.length)].costThisTurn = 0;
      return;
    }
    case 'summon': {
      summon(s, e.enemy, e.count, e.max, src);
      return;
    }
    case 'devourAlly': {
      if (!src || isPlayer(src)) return;
      const prey = livingEnemies(s).filter((x) => x.isMinion && x.uid !== src.uid);
      if (prey.length === 0) {
        log(s, `${src.name} finds nothing to devour.`, 'good');
        return;
      }
      const victim = prey[Math.floor(nextFloat(s) * prey.length)];
      victim.alive = false;
      victim.hp = 0;
      victim.intent = null;
      pushFx(s, { kind: 'death', target: victim.uid });
      log(s, `${src.name} devours ${victim.name}!`, 'bad');
      resolveEffects(s, e.then, ctx);
      return;
    }
    case 'setFlag': {
      if (src && !isPlayer(src)) src.flags[e.flag] = e.value;
      return;
    }
  }
}

// ---------------------------------------------------------------------------
// Choices
// ---------------------------------------------------------------------------

function choiceOptions(s: CombatState, action: Extract<Effect, { kind: 'choose' }>['action']): CombatCard[] {
  switch (action) {
    case 'exhaust':
    case 'discard':
      return s.hand;
    case 'upgrade':
      return s.hand.filter(isUpgradable);
    case 'retrieve':
      return s.hand.length >= BALANCE.hand.maxHandSize ? [] : s.discard;
  }
}

const CHOICE_PROMPTS: Record<Extract<Effect, { kind: 'choose' }>['action'], string> = {
  exhaust: 'Choose a card to Exhaust',
  discard: 'Choose a card to discard',
  upgrade: 'Choose a card to upgrade for this combat',
  retrieve: 'Choose a card to return to your hand',
};

function beginChoice(
  s: CombatState,
  e: Extract<Effect, { kind: 'choose' }>,
  remaining: Effect[],
  ctx: EffectCtx,
): boolean {
  const options = choiceOptions(s, e.action);
  if (options.length === 0) return false;
  const count = Math.min(e.count, options.length);
  if (options.length <= count) {
    applyChoice(s, e, options.map((c) => c.uid), ctx);
    return false;
  }
  const { chosen: _chosen, ...frozen } = ctx;
  s.pending = {
    action: e.action,
    count,
    perCard: e.perCard,
    costZero: e.costZero,
    prompt: count > 1 ? CHOICE_PROMPTS[e.action].replace('a card', `${count} cards`) : CHOICE_PROMPTS[e.action],
    options: options.map((c) => c.uid),
    remaining,
    ctx: frozen,
  };
  return true;
}

export function applyChoice(
  s: CombatState,
  e: { action: Extract<Effect, { kind: 'choose' }>['action']; perCard?: Effect[]; costZero?: boolean },
  uids: string[],
  ctx: EffectCtx,
): void {
  for (const uid of uids) {
    let card: CombatCard | null = null;
    switch (e.action) {
      case 'exhaust':
        card = removeFromHand(s, uid);
        if (card) exhaustCard(s, card);
        break;
      case 'discard':
        card = removeFromHand(s, uid);
        if (card) s.discard.push(card);
        break;
      case 'upgrade':
        card = s.hand.find((c) => c.uid === uid) ?? null;
        if (card && isUpgradable(card)) card.upgraded = true;
        break;
      case 'retrieve': {
        const idx = s.discard.findIndex((c) => c.uid === uid);
        if (idx >= 0 && s.hand.length < BALANCE.hand.maxHandSize) {
          card = s.discard.splice(idx, 1)[0];
          if (e.costZero) card.costThisTurn = 0;
          s.hand.push(card);
        }
        break;
      }
    }
    if (card && e.perCard) resolveEffects(s, e.perCard, { ...ctx, chosen: card });
  }
}
