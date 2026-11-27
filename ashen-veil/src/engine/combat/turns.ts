/**
 * Turn structure: player turn start/end, enemy phase steps, end of round.
 */
import { getCardDef } from '../../content/cards';
import { getEnemyDef } from '../../content/enemies';
import { BALANCE } from '../balance';
import type { CombatPhase, CombatState, StatusId } from '../types';

/** Read the phase without TypeScript narrowing (effects mutate it behind the compiler's back). */
const phaseOf = (s: CombatState): CombatPhase => s.phase;
import {
  cardSpec,
  checkCombatEnd,
  chooseIntent,
  drawCards,
  exhaustCard,
  isAlive,
  log,
  pushFx,
  resolveEffects,
  status,
  statusTurnEnd,
  statusTurnStart,
  sumRelicRule,
  tickDamageOverTime,
  triggerCtx,
  triggerEveryNthTurn,
  triggerRelics,
  changeStatus,
  livingEnemies,
} from './core';

const DURATION_DEBUFFS: StatusId[] = ['weak', 'vulnerable', 'brittle'];

function resetTurnCounters(s: CombatState): void {
  s.counters.cardsPlayedThisTurn = 0;
  s.counters.attacksThisTurn = 0;
  s.counters.skillsThisTurn = 0;
  s.counters.hpLostThisTurn = 0;
  s.counters.exhaustedThisTurn = 0;
}

export function startPlayerTurn(s: CombatState): void {
  if (s.phase === 'victory' || s.phase === 'defeat') return;
  s.turn += 1;
  s.phase = 'player';
  resetTurnCounters(s);
  const p = s.player;

  if (status(p, 'fortress') <= 0) {
    const keep = sumRelicRule(s, 'retainBlock');
    p.block = Math.min(p.block, keep);
  }
  for (const e of s.enemies) e.damageTakenThisTurn = 0;

  let energy = p.baseEnergy + sumRelicRule(s, 'energyPerTurn');
  if (s.turn === 1) energy += sumRelicRule(s, 'firstTurnEnergy');
  const charged = status(p, 'charged');
  if (charged > 0) {
    energy += charged;
    changeStatus(s, p, 'charged', -charged);
  }
  p.energy = energy;
  pushFx(s, { kind: 'turn', side: 'player', turn: s.turn });

  tickDamageOverTime(s, p);
  if (phaseOf(s) === 'defeat') return;
  statusTurnStart(s, p);
  triggerRelics(s, 'onTurnStart');
  triggerEveryNthTurn(s);
  if (s.turn === 1) triggerRelics(s, 'onCombatStart');
  checkCombatEnd(s);
  if (phaseOf(s) !== 'player') return;

  let draw = BALANCE.hand.drawPerTurn + sumRelicRule(s, 'drawPerTurn');
  if (s.turn === 1) draw += sumRelicRule(s, 'firstTurnDraw');
  const foresight = status(p, 'foresight');
  if (foresight > 0) {
    draw += foresight;
    changeStatus(s, p, 'foresight', -foresight);
  }
  drawCards(s, draw);
  log(s, `Turn ${s.turn}`, 'system');
}

/** Ends the player's turn and moves into the enemy phase. Caller validates. */
export function endPlayerTurn(s: CombatState): void {
  const p = s.player;
  for (const card of [...s.hand]) {
    const spec = cardSpec(card);
    if (spec.inHandEndOfTurn && spec.inHandEndOfTurn.length > 0) {
      log(s, `${getCardDef(card.id).name} torments you.`, 'bad');
      resolveEffects(s, spec.inHandEndOfTurn, triggerCtx(s));
      if (s.phase === 'defeat') return;
    }
  }
  statusTurnEnd(s, p);
  if (s.phase === 'defeat') return;

  const kept = [];
  for (const card of s.hand) {
    const spec = cardSpec(card);
    card.costThisTurn = undefined;
    if (spec.retain) kept.push(card);
    else if (spec.ethereal) exhaustCard(s, card);
    else s.discard.push(card);
  }
  s.hand = kept;
  for (const c of [...s.draw, ...s.discard, ...s.exhaust]) c.costThisTurn = undefined;

  s.phase = 'enemy';
  s.enemyCursor = 0;
  pushFx(s, { kind: 'turn', side: 'enemy', turn: s.turn });
}

/**
 * Advance the enemy phase by one acting enemy. When every enemy has acted,
 * ends the round and starts the next player turn. Returns true if the enemy
 * phase is still in progress afterwards.
 */
export function stepEnemyPhase(s: CombatState): boolean {
  if (s.phase !== 'enemy') return false;
  while (s.enemyCursor < s.enemies.length) {
    const e = s.enemies[s.enemyCursor];
    s.enemyCursor += 1;
    if (!e.alive || e.justSpawned) continue;

    if (status(e, 'fortress') <= 0) e.block = 0;
    tickDamageOverTime(s, e);
    if (!e.alive) {
      checkCombatEnd(s);
      return phaseOf(s) === 'enemy';
    }

    const def = getEnemyDef(e.defId);
    const move = e.intent ? def.moves[e.intent] : undefined;
    if (move) {
      pushFx(s, { kind: 'enemyAct', source: e.uid, move: move.name, intent: move.intent });
      log(s, `${e.name} uses ${move.name}.`, 'enemy');
      resolveEffects(s, move.effects, {
        sourceUid: e.uid,
        targetUid: s.player.uid,
        x: 0,
        cardUid: null,
        killedAny: false,
        lastTargetDead: false,
        origin: 'enemyMove',
      });
      e.history.push(move.id);
    }
    if (phaseOf(s) === 'defeat' || phaseOf(s) === 'victory') return false;
    if (isAlive(e)) statusTurnEnd(s, e);
    checkCombatEnd(s);
    return phaseOf(s) === 'enemy';
  }
  finishRound(s);
  return false;
}

function finishRound(s: CombatState): void {
  const entities = [s.player, ...s.enemies.filter((e) => e.alive)];
  for (const ent of entities) {
    const skip = s.skipDecay[ent.uid] ?? [];
    for (const id of DURATION_DEBUFFS) {
      if (status(ent, id) > 0 && !skip.includes(id)) changeStatus(s, ent, id, -1);
    }
  }
  s.skipDecay = {};
  for (const e of s.enemies) e.justSpawned = false;
  for (const e of livingEnemies(s)) chooseIntent(s, e);
  startPlayerTurn(s);
}

/** Run the whole enemy phase synchronously. */
export function runEnemyPhase(s: CombatState): void {
  let guard = 0;
  while (s.phase === 'enemy' && guard < 100) {
    stepEnemyPhase(s);
    guard++;
  }
}
