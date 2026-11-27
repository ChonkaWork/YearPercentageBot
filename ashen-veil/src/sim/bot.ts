/**
 * A heuristic autoplayer used for automated balance and robustness testing.
 * It only uses the public engine API, exactly like the UI does.
 */
import { getCardDef } from '../content/cards';
import { getEventDef } from '../content/events';
import { canPlayCard, endTurn, playCard, resolveChoice, stepEnemies } from '../engine/combat/api';
import { cardSpec, effectiveCost } from '../engine/combat/core';
import { describeIntent } from '../engine/describe';
import {
  buyRemoval,
  buyShopCard,
  checkRequirement,
  chooseBossRelic,
  chooseEventCard,
  chooseEventOption,
  chooseRewardCard,
  claimRewardGold,
  claimRewardRelic,
  deckActionOptions,
  enterNode,
  leaveReward,
  leaveRoom,
  openTreasure,
  reachableNodeIds,
  resolveDeckAction,
  restHeal,
  restUpgrade,
  skipRewardCard,
  startEventCombat,
  updateCombat,
} from '../engine/run';
import type { CardInstance, CombatCard, CombatState, Effect, RunState } from '../engine/types';

const RARITY_SCORE: Record<string, number> = { starter: 0, common: 1, uncommon: 2, rare: 3, special: 1 };

function cardValue(card: { id: string }): number {
  const def = getCardDef(card.id);
  if (def.pool === 'curse' || def.pool === 'status') return -10;
  return RARITY_SCORE[def.rarity] + (def.type === 'power' ? 0.5 : 0);
}

function effectSum(effects: Effect[], kind: 'damage' | 'block'): number {
  let total = 0;
  for (const e of effects) {
    if (e.kind === kind && typeof e.amount === 'number') {
      const hits = e.kind === 'damage' && typeof e.hits === 'number' ? e.hits : 1;
      const targets = e.kind === 'damage' && e.target === 'allOpponents' ? 1.5 : 1;
      total += e.amount * hits * targets;
    } else if (e.kind === kind) total += 8;
    if (e.kind === 'if') total += effectSum(e.then, kind) * 0.5;
  }
  return total;
}

/** Approximate total damage of damage-over-time and debuffs a card applies. */
function dotValue(effects: Effect[], enemies: number): number {
  let v = 0;
  for (const e of effects) {
    if (e.kind === 'status' && e.target !== 'self' && typeof e.amount === 'number') {
      const spread = e.target === 'allOpponents' ? Math.min(3, Math.max(1, enemies)) : 1;
      if (e.status === 'poison') v += e.amount * 2.2 * spread;
      else if (e.status === 'burn') v += e.amount * 1.6 * spread;
      else v += 5 * spread;
    }
    if (e.kind === 'multiplyStatus') v += 10;
    if (e.kind === 'if') v += dotValue(e.then, enemies) * 0.5;
  }
  return v;
}

function incomingDamage(s: CombatState): number {
  let total = 0;
  for (const e of s.enemies) {
    if (!e.alive) continue;
    const intent = describeIntent(s, e);
    if (intent?.damage) total += intent.damage * Math.max(1, intent.hits);
  }
  return total;
}

function chooseTarget(s: CombatState): string | null {
  const living = s.enemies.filter((e) => e.alive);
  if (living.length === 0) return null;
  // Focus the enemy with the least effective HP: removing attackers quickly reduces incoming damage.
  const sorted = [...living].sort((a, b) => a.hp + a.block - (b.hp + b.block));
  return sorted[0].uid;
}

function scoreCard(s: CombatState, card: CombatCard, needBlock: number): number {
  const def = getCardDef(card.id);
  const spec = cardSpec(card);
  if (spec.unplayable) return -Infinity;
  const cost = effectiveCost(s, card);
  const dmg = effectSum(spec.effects, 'damage');
  const blk = effectSum(spec.effects, 'block');
  const selfHarm = spec.effects.some((e) => e.kind === 'loseHp');
  if (selfHarm && s.player.hp < 15) return -Infinity;
  let score = 0;
  if (def.type === 'power') score += s.turn <= 3 ? 30 : 8;
  score += dmg * (needBlock > 0 ? 0.7 : 1.2);
  score += blk * (needBlock > 0 ? 1.6 : 0.2);
  if (def.id === 's_cinder') score += 5;
  score += dotValue(spec.effects, s.enemies.filter((e) => e.alive).length);
  if (spec.effects.some((e) => e.kind === 'draw' || e.kind === 'energy')) score += 7;
  if (spec.cost === 'X') score += s.player.energy * 4;
  return score / Math.max(0.6, cost);
}

/** Play one player turn. Returns the new state after ending the turn (enemy phase pending). */
export function botPlayTurn(start: CombatState): CombatState {
  let s = start;
  let guard = 0;
  while (s.phase === 'player' && guard++ < 60) {
    if (s.pending) {
      const options = s.pending.options
        .map((uid) => s.hand.find((c) => c.uid === uid) ?? s.discard.find((c) => c.uid === uid)!)
        .filter(Boolean);
      const sorted = [...options].sort((a, b) =>
        s.pending!.action === 'retrieve' || s.pending!.action === 'upgrade' ? cardValue(b) - cardValue(a) : cardValue(a) - cardValue(b),
      );
      const r = resolveChoice(s, sorted.slice(0, s.pending.count).map((c) => c.uid));
      if (r.error) throw new Error(`bot choice failed: ${r.error}`);
      s = r.state;
      continue;
    }
    const incoming = incomingDamage(s);
    const needBlock = Math.max(0, incoming - s.player.block);
    const playable = s.hand.filter((c) => canPlayCard(s, c.uid).ok);
    if (playable.length === 0) break;
    const ranked = playable
      .map((c) => ({ c, score: scoreCard(s, c, needBlock) }))
      .filter((x) => x.score > 0 && Number.isFinite(x.score))
      .sort((a, b) => b.score - a.score);
    if (ranked.length === 0) break;
    const best = ranked[0].c;
    const target = cardSpec(best).target === 'enemy' ? chooseTarget(s) : null;
    const r = playCard(s, best.uid, target);
    if (r.error) break;
    s = r.state;
  }
  if (s.phase !== 'player' || s.pending) return s;
  const r = endTurn(s);
  if (r.error) throw new Error(`bot could not end turn: ${r.error}`);
  return r.state;
}

export function botFinishEnemyPhase(s: CombatState): CombatState {
  let cur = s;
  let guard = 0;
  while (cur.phase === 'enemy' && guard++ < 50) cur = stepEnemies(cur);
  if (cur.phase === 'enemy') throw new Error('enemy phase did not finish');
  return cur;
}

export function assertCombatInvariants(s: CombatState): void {
  if (s.player.energy < 0) throw new Error('negative energy');
  if (s.player.hp > s.player.maxHp) throw new Error('hp above max');
  if (s.hand.length > 10) throw new Error('hand too large');
  for (const e of s.enemies) {
    if (e.alive && e.hp <= 0) throw new Error(`living enemy with ${e.hp} hp`);
    if (e.hp > e.maxHp) throw new Error('enemy hp above max');
    if (e.block < 0) throw new Error('negative block');
  }
  const uids = [...s.draw, ...s.hand, ...s.discard, ...s.exhaust].map((c) => c.uid);
  if (new Set(uids).size !== uids.length) throw new Error('duplicated card instance across piles');
}

function pickNode(run: RunState): string {
  const options = reachableNodeIds(run).map((id) => run.map.nodes[id]);
  const hpRatio = run.hp / run.maxHp;
  const score = (type: string): number => {
    switch (type) {
      case 'rest':
        return hpRatio < 0.5 ? 10 : 3;
      case 'elite':
        return hpRatio > 0.75 ? 7 : -5;
      case 'shop':
        return run.gold >= 120 ? 8 : 1;
      case 'treasure':
        return 9;
      case 'event':
        return 5;
      case 'combat':
        return hpRatio > 0.45 ? 6 : 2;
      default:
        return 5;
    }
  };
  return [...options].sort((a, b) => score(b.type) - score(a.type) || a.id.localeCompare(b.id))[0].id;
}

function bestCardIndex(cards: CardInstance[], deck: CardInstance[]): number | null {
  if (deck.length > 26) return null;
  let best = -1;
  let bestScore = 1.2;
  cards.forEach((c, i) => {
    const sc = cardValue(c) + (c.upgraded ? 0.5 : 0);
    if (sc > bestScore) {
      bestScore = sc;
      best = i;
    }
  });
  return best >= 0 ? best : null;
}

export interface SimResult {
  victory: boolean;
  floor: number;
  steps: number;
  killedBy?: string;
  deckSize: number;
  relics: number;
}

/** Play a whole run with the bot. Throws if the engine gets stuck or breaks an invariant. */
export interface FightRecord {
  encounter: string;
  victory: boolean;
  hpBefore: number;
  hpAfter: number;
  turns: number;
  deckSize: number;
}

export function simulateRun(initial: RunState, maxSteps = 4000, fights?: FightRecord[]): SimResult {
  let run = initial;
  let hpBefore = run.hp;
  let steps = 0;
  const must = (r: { state: RunState; error?: string }, what: string): RunState => {
    if (r.error) throw new Error(`${what}: ${r.error} (room=${run.room})`);
    return r.state;
  };
  while (run.room !== 'victory' && run.room !== 'defeat') {
    if (++steps > maxSteps) throw new Error(`run did not finish (room=${run.room}, floor=${run.visited.length})`);
    if (run.deckAction) {
      const options = deckActionOptions(run, run.deckAction.action);
      const sorted = [...options].sort((a, b) =>
        run.deckAction!.action === 'remove' || run.deckAction!.action === 'transform'
          ? cardValue(a) - cardValue(b)
          : cardValue(b) - cardValue(a),
      );
      run = must(resolveDeckAction(run, sorted.slice(0, Math.min(run.deckAction.count, sorted.length)).map((c) => c.uid)), 'deck action');
      continue;
    }
    switch (run.room) {
      case 'map':
        run = must(enterNode(run, pickNode(run)), 'enter node');
        break;
      case 'combat': {
        let c = run.combat!;
        if (c.turn === 1 && c.counters.cardsPlayed === 0) hpBefore = c.player.hp;
        if (c.phase === 'player') c = botPlayTurn(c);
        if (c.phase === 'enemy') c = botFinishEnemyPhase(c);
        assertCombatInvariants(c);
        if (fights && (c.phase === 'victory' || c.phase === 'defeat')) {
          fights.push({ encounter: c.encounterId, victory: c.phase === 'victory', hpBefore, hpAfter: c.player.hp, turns: c.turn, deckSize: run.deck.length });
        }
        run = updateCombat(run, c);
        break;
      }
      case 'reward': {
        const r = run.reward!;
        if (!r.goldClaimed) run = must(claimRewardGold(run), 'gold');
        if (r.relic && !r.relicClaimed) run = must(claimRewardRelic(run), 'relic');
        if (r.bossRelics && !r.bossRelicClaimed && r.bossRelics.length > 0) run = must(chooseBossRelic(run, 0), 'boss relic');
        if (r.cards && !r.cardResolved) {
          const idx = bestCardIndex(r.cards, run.deck);
          run = must(idx === null ? skipRewardCard(run) : chooseRewardCard(run, idx), 'card');
        }
        run = must(leaveReward(run), 'leave reward');
        break;
      }
      case 'shop': {
        const shop = run.shop!;
        const hasJunk = run.deck.some((c) => cardValue(c) <= 0);
        if (!shop.removalUsed && hasJunk && run.gold >= shop.removalPrice) {
          run = must(buyRemoval(run), 'removal');
          break;
        }
        const affordable = shop.cards
          .map((it, i) => ({ it, i }))
          .filter(({ it }) => !it.sold && it.price <= run.gold && cardValue(it.card) >= 2);
        if (affordable.length > 0 && run.deck.length < 24) {
          run = must(buyShopCard(run, affordable[0].i), 'buy card');
          break;
        }
        run = must(leaveRoom(run), 'leave shop');
        break;
      }
      case 'rest':
        if (!run.restUsed) {
          const heal = restHeal(run);
          if (run.hp / run.maxHp < 0.6 && !heal.error) run = heal.state;
          else {
            const up = restUpgrade(run);
            run = up.error ? (heal.error ? run : heal.state) : up.state;
            if (up.error && heal.error) run = must(leaveRoom(run), 'leave rest');
          }
          if (!run.deckAction && run.room === 'rest' && !run.restUsed) run = must(leaveRoom(run), 'leave rest');
        } else run = must(leaveRoom(run), 'leave rest');
        break;
      case 'event': {
        const ev = run.event!;
        if (ev.phase === 'choose') {
          const def = getEventDef(ev.id);
          const idx = def.choices.findIndex((c) => !checkRequirement(run, c.requires) && !c.effects.some((e) => e.kind === 'addCurse'));
          run = must(chooseEventOption(run, idx >= 0 ? idx : def.choices.length - 1), 'event choice');
        } else if (ev.cardChoice) {
          run = must(chooseEventCard(run, bestCardIndex(ev.cardChoice, run.deck)), 'event card');
        } else if (ev.pendingCombat) {
          run = must(startEventCombat(run), 'event combat');
        } else run = must(leaveRoom(run), 'leave event');
        break;
      }
      case 'treasure':
        if (!run.treasure!.opened) run = must(openTreasure(run), 'treasure');
        run = must(leaveRoom(run), 'leave treasure');
        break;
      default:
        throw new Error(`unexpected room ${run.room}`);
    }
  }
  return {
    victory: run.room === 'victory',
    floor: run.visited.length,
    steps,
    killedBy: run.outcome?.killedBy,
    deckSize: run.deck.length,
    relics: run.relics.length,
  };
}
