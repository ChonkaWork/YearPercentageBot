/**
 * Public combat API. Every function takes an immutable CombatState and returns a new one.
 * Invalid actions never mutate state; they return the original state plus an error message.
 */
import { produce } from 'immer';
import { getCardDef } from '../../content/cards';
import { getEncounter, getEnemyDef } from '../../content/enemies';
import { BALANCE } from '../balance';
import { shuffleInPlace } from '../rng';
import type { BackdropId } from '../../content/artIds';
import type { CardInstance, CombatCard, CombatKind, CombatState, Effect, HeroId, StatusMap } from '../types';
import {
  applyChoice,
  cardSpec,
  checkCombatEnd,
  chooseIntent,
  createEnemy,
  effectiveCost,
  entityName,
  exhaustCard,
  getEntity,
  isAlive,
  log,
  pushFx,
  resolveEffects,
  triggerCtx,
  triggerRelics,
  livingEnemies,
  type EffectCtx,
} from './core';
import { endPlayerTurn, runEnemyPhase, startPlayerTurn, stepEnemyPhase } from './turns';

export interface CombatSetup {
  seed: number;
  heroId: HeroId;
  hp: number;
  maxHp: number;
  deck: CardInstance[];
  relics: string[];
  relicFlags: Record<string, number>;
  encounterId: string;
  kind: CombatKind;
  backdrop: BackdropId;
  hpScale?: number;
  /** Extra starting statuses for every non-minion enemy (Dread). */
  enemyStart?: StatusMap;
}

export interface ActionResult {
  state: CombatState;
  error?: string;
}

export function createCombat(setup: CombatSetup): CombatState {
  const encounter = getEncounter(setup.encounterId);
  const s: CombatState = {
    rng: setup.seed >>> 0,
    uidSeq: 0,
    turn: 0,
    phase: 'player',
    kind: setup.kind,
    encounterId: setup.encounterId,
    backdrop: setup.backdrop,
    player: {
      uid: 'player',
      side: 'player',
      heroId: setup.heroId,
      hp: setup.hp,
      maxHp: setup.maxHp,
      block: 0,
      statuses: {},
      energy: 0,
      baseEnergy: BALANCE.energy.base,
    },
    enemies: [],
    draw: [],
    hand: [],
    discard: [],
    exhaust: [],
    resolving: null,
    pending: null,
    relics: [...setup.relics],
    relicState: { ...setup.relicFlags },
    counters: {
      cardsPlayedThisTurn: 0,
      attacksThisTurn: 0,
      skillsThisTurn: 0,
      hpLostThisTurn: 0,
      hpLostThisCombat: 0,
      powersPlayed: 0,
      exhaustedThisTurn: 0,
      kills: 0,
      damageDealt: 0,
      damageTaken: 0,
      maxHit: 0,
      cardsPlayed: 0,
    },
    skipDecay: {},
    enemyCursor: 0,
    log: [],
    logSeq: 0,
    fx: [],
    fxSeq: 0,
  };

  for (const id of encounter.enemies) s.enemies.push(createEnemy(s, id, setup.hpScale ?? 1));

  const cards: CombatCard[] = setup.deck.map((c) => ({ uid: c.uid, id: c.id, upgraded: c.upgraded }));
  shuffleInPlace(s, cards);
  const innate = cards.filter((c) => cardSpec(c).innate);
  const rest = cards.filter((c) => !cardSpec(c).innate);
  // The top of the draw pile is the end of the array.
  s.draw = [...rest, ...innate];

  if (setup.enemyStart) {
    for (const e of s.enemies) {
      if (e.isMinion) continue;
      for (const [k, v] of Object.entries(setup.enemyStart)) {
        const key = k as keyof StatusMap;
        e.statuses[key] = (e.statuses[key] ?? 0) + (v ?? 0);
      }
    }
  }

  for (const e of s.enemies) chooseIntent(s, e);
  log(s, `${encounter.name} — the fight begins.`, 'system');
  if (setup.kind === 'boss') {
    const boss = s.enemies.find((e) => !e.isMinion);
    const title = boss ? getEnemyDef(boss.defId).title : undefined;
    pushFx(s, { kind: 'banner', text: boss?.name ?? encounter.name, sub: title, style: 'boss' });
  }
  startPlayerTurn(s);
  return s;
}

export function canPlayCard(s: CombatState, uid: string, targetUid?: string | null): { ok: true } | { ok: false; reason: string } {
  if (s.phase !== 'player') return { ok: false, reason: 'It is not your turn.' };
  if (s.pending) return { ok: false, reason: 'Finish your current choice first.' };
  const card = s.hand.find((c) => c.uid === uid);
  if (!card) return { ok: false, reason: 'That card is not in your hand.' };
  const spec = cardSpec(card);
  if (spec.unplayable) return { ok: false, reason: `${getCardDef(card.id).name} cannot be played.` };
  const cost = effectiveCost(s, card);
  if (spec.cost !== 'X' && cost > s.player.energy) return { ok: false, reason: 'Not enough Energy.' };
  if (spec.target === 'enemy' && targetUid !== undefined) {
    const t = getEntity(s, targetUid);
    if (!t || t.side !== 'enemy' || !isAlive(t)) return { ok: false, reason: 'Choose a living enemy as the target.' };
  }
  return { ok: true };
}

export function cardNeedsTarget(card: { id: string; upgraded: boolean }): boolean {
  return cardSpec(card).target === 'enemy';
}

function finishCardPlay(s: CombatState): void {
  const card = s.resolving;
  s.resolving = null;
  if (!card) return;
  const def = getCardDef(card.id);
  const spec = cardSpec(card);
  card.costThisTurn = undefined;
  if (def.type === 'power') {
    // Powers leave play permanently for this combat.
  } else if (spec.exhaust) {
    exhaustCard(s, card);
  } else {
    s.discard.push(card);
  }

  if (def.type === 'skill') {
    for (const e of livingEnemies(s)) {
      const wrath = e.statuses.wrath ?? 0;
      if (wrath > 0) {
        e.statuses.might = (e.statuses.might ?? 0) + wrath;
        pushFx(s, { kind: 'status', target: e.uid, status: 'might', delta: wrath });
        log(s, `${e.name}'s Wrath grows.`, 'enemy');
      }
    }
  }
  if (def.type === 'power') triggerRelics(s, 'onPowerPlayed');
  checkCombatEnd(s);
}

function playCardMut(s: CombatState, uid: string, targetUid: string | null): void {
  const idx = s.hand.findIndex((c) => c.uid === uid);
  const card = s.hand[idx];
  const spec = cardSpec(card);
  const def = getCardDef(card.id);
  const cost = effectiveCost(s, card);
  const x = spec.cost === 'X' ? s.player.energy : 0;
  s.player.energy = Math.max(0, s.player.energy - cost);
  s.hand.splice(idx, 1);
  s.resolving = card;

  s.counters.cardsPlayed += 1;
  s.counters.cardsPlayedThisTurn += 1;
  if (def.type === 'attack') s.counters.attacksThisTurn += 1;
  if (def.type === 'skill') s.counters.skillsThisTurn += 1;
  if (def.type === 'power') s.counters.powersPlayed += 1;

  const target = spec.target === 'enemy' ? targetUid : null;
  pushFx(s, { kind: 'card', card: card.id, uid: card.uid, target: target ?? undefined });
  const targetEntity = target ? getEntity(s, target) : null;
  const targetName = targetEntity ? entityName(targetEntity) : null;
  log(s, `You play ${def.name}${card.upgraded ? '+' : ''}${targetName ? ` on ${targetName}` : ''}.`, 'player');

  const ctx: EffectCtx = {
    sourceUid: s.player.uid,
    targetUid: target,
    x,
    cardUid: card.uid,
    killedAny: false,
    lastTargetDead: false,
    origin: 'card',
  };
  const done = resolveEffects(s, spec.effects, ctx);
  if (done) finishCardPlay(s);
}

export function playCard(s: CombatState, uid: string, targetUid: string | null = null): ActionResult {
  const card = s.hand.find((c) => c.uid === uid);
  let target = targetUid;
  if (card && cardSpec(card).target === 'enemy' && !target) {
    const living = s.enemies.filter((e) => e.alive);
    if (living.length === 1) target = living[0].uid;
    else return { state: s, error: 'Choose a target.' };
  }
  const check = canPlayCard(s, uid, card && cardSpec(card).target === 'enemy' ? target : undefined);
  if (!check.ok) return { state: s, error: check.reason };
  return { state: produce(s, (d) => playCardMut(d, uid, target)) };
}

/**
 * Use a consumable item (e.g. a vial). Effects resolve with origin 'trigger', so
 * damage and block are flat (no Might/Weak/Vulnerable/Resolve/Brittle, no Riposte/Bloodthirst).
 */
export function useItem(
  s: CombatState,
  item: { name: string; target: 'enemy' | 'none'; effects: Effect[] },
  targetUid: string | null = null,
): ActionResult {
  if (s.phase !== 'player') return { state: s, error: 'It is not your turn.' };
  if (s.pending) return { state: s, error: 'Finish your current choice first.' };
  let target: string | null = null;
  if (item.target === 'enemy') {
    const living = s.enemies.filter((e) => e.alive);
    if (targetUid) {
      const t = getEntity(s, targetUid);
      if (!t || t.side !== 'enemy' || !isAlive(t)) return { state: s, error: 'Choose a living enemy as the target.' };
      target = targetUid;
    } else if (living.length === 1) target = living[0].uid;
    else if (living.length === 0) return { state: s, error: 'There is no target.' };
    else return { state: s, error: 'Choose a target.' };
  }
  return {
    state: produce(s, (d) => {
      log(d, `You use ${item.name}.`, 'player');
      resolveEffects(d, item.effects, { ...triggerCtx(d), targetUid: target });
      checkCombatEnd(d);
    }),
  };
}

export function resolveChoice(s: CombatState, uids: string[]): ActionResult {
  const pending = s.pending;
  if (!pending) return { state: s, error: 'There is nothing to choose.' };
  const unique = new Set(uids);
  if (unique.size !== uids.length) return { state: s, error: 'Each card can be chosen only once.' };
  if (uids.length !== pending.count) return { state: s, error: `Choose exactly ${pending.count} card${pending.count > 1 ? 's' : ''}.` };
  if (!uids.every((u) => pending.options.includes(u))) return { state: s, error: 'That card cannot be chosen.' };
  return {
    state: produce(s, (d) => {
      const p = d.pending!;
      d.pending = null;
      const ctx: EffectCtx = { ...p.ctx };
      applyChoice(d, p, uids, ctx);
      const done = resolveEffects(d, p.remaining, ctx);
      if (done) finishCardPlay(d);
    }),
  };
}

export function endTurn(s: CombatState): ActionResult {
  if (s.phase !== 'player') return { state: s, error: 'It is not your turn.' };
  if (s.pending) return { state: s, error: 'Finish your current choice first.' };
  return { state: produce(s, (d) => endPlayerTurn(d)) };
}

/** Advance the enemy phase by one step (one enemy acting, or the round ending). */
export function stepEnemies(s: CombatState): CombatState {
  if (s.phase !== 'enemy') return s;
  return produce(s, (d) => {
    stepEnemyPhase(d);
  });
}

/** Resolve the entire enemy phase at once. */
export function finishEnemyPhase(s: CombatState): CombatState {
  if (s.phase !== 'enemy') return s;
  return produce(s, (d) => runEnemyPhase(d));
}

/** Convenience: end the turn and resolve all enemy actions. */
export function endTurnAndResolve(s: CombatState): ActionResult {
  const r = endTurn(s);
  if (r.error) return r;
  return { state: finishEnemyPhase(r.state) };
}

/** Testing / debug helper: directly adjust state through a recipe. */
export function mutateCombat(s: CombatState, recipe: (d: CombatState) => void): CombatState {
  return produce(s, recipe);
}
