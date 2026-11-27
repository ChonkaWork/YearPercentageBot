import { useEffect, useRef, useState } from 'react';
import { audio } from '../../../audio/audio';
import { getRelicDef } from '../../../content/relics';
import { STATUSES } from '../../../engine/statuses';
import type { CombatState, FxEvent } from '../../../engine/types';

export interface Floater {
  id: number;
  uid: string;
  text: string;
  kind: 'damage' | 'block' | 'heal' | 'buff' | 'debuff' | 'poison' | 'burn' | 'relic' | 'info';
  big?: boolean;
}

export interface Banner {
  id: number;
  text: string;
  sub?: string;
  kind: 'turn' | 'enemy' | 'boss' | 'phase' | 'end';
}

export interface CombatFx {
  floaters: Floater[];
  /** uid -> trigger counter, used as React keys to restart CSS animations. */
  hits: Record<string, number>;
  lunges: Record<string, number>;
  blocks: Record<string, number>;
  summons: Record<string, number>;
  revives: Record<string, number>;
  flash: number;
  banner: Banner | null;
  energyPulse: number;
  shufflePulse: number;
  exhaustPulse: number;
}

const EMPTY: CombatFx = {
  floaters: [],
  hits: {},
  lunges: {},
  blocks: {},
  summons: {},
  revives: {},
  flash: 0,
  banner: null,
  energyPulse: 0,
  shufflePulse: 0,
  exhaustPulse: 0,
};

/**
 * Consumes engine FX events and turns them into transient presentation state
 * and sounds. Purely cosmetic: game state is already final when events arrive.
 */
export function useCombatFx(combat: CombatState | null, opts: { reducedMotion: boolean }): CombatFx {
  const [fx, setFx] = useState<CombatFx>(EMPTY);
  const lastSeen = useRef<number>(combat ? (combat.fx[combat.fx.length - 1]?.id ?? 0) : 0);
  const seq = useRef(0);
  const initialMount = useRef(true);

  useEffect(() => {
    if (!combat) return;
    // On first mount, replay only banner/turn events from turn 1 (combat start), not historical damage.
    const fresh = combat.fx.filter((e) => e.id > lastSeen.current || (initialMount.current && combat.turn === 1 && e.kind === 'banner'));
    initialMount.current = false;
    if (fresh.length === 0) return;
    lastSeen.current = combat.fx[combat.fx.length - 1].id;
    const floaters: Floater[] = [];
    const removeIds: number[] = [];
    setFx((prev) => {
      const next: CombatFx = {
        ...prev,
        hits: { ...prev.hits },
        lunges: { ...prev.lunges },
        blocks: { ...prev.blocks },
        summons: { ...prev.summons },
        revives: { ...prev.revives },
      };
      for (const e of fresh) applyEvent(e, next, floaters, combat, seq, opts.reducedMotion);
      for (const f of floaters) removeIds.push(f.id);
      next.floaters = [...prev.floaters, ...floaters].slice(-24);
      return next;
    });
    playSounds(fresh, combat);
    const timer = window.setTimeout(() => {
      setFx((prev) => ({ ...prev, floaters: prev.floaters.filter((f) => !removeIds.includes(f.id)) }));
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [combat, opts.reducedMotion]);

  // Banners auto-dismiss.
  useEffect(() => {
    if (!fx.banner) return;
    const id = fx.banner.id;
    const t = window.setTimeout(
      () => setFx((prev) => (prev.banner?.id === id ? { ...prev, banner: null } : prev)),
      fx.banner.kind === 'boss' ? 2600 : fx.banner.kind === 'phase' ? 2200 : 1100,
    );
    return () => window.clearTimeout(t);
  }, [fx.banner]);

  return fx;
}

function applyEvent(
  e: FxEvent,
  next: CombatFx,
  floaters: Floater[],
  combat: CombatState,
  seq: { current: number },
  reduced: boolean,
): void {
  const push = (uid: string, text: string, kind: Floater['kind'], big = false) => floaters.push({ id: ++seq.current, uid, text, kind, big });
  switch (e.kind) {
    case 'damage':
      if (e.amount > 0) {
        push(e.target, `${e.amount}`, 'damage', e.amount >= 15);
        next.hits[e.target] = (next.hits[e.target] ?? 0) + 1;
        if (e.target === combat.player.uid) next.flash += 1;
      } else if (e.blocked > 0) {
        push(e.target, 'Blocked', 'block');
        next.blocks[e.target] = (next.blocks[e.target] ?? 0) + 1;
      }
      break;
    case 'hpLoss':
      push(e.target, `${e.amount}`, e.cause === 'poison' ? 'poison' : e.cause === 'burn' ? 'burn' : 'damage');
      next.hits[e.target] = (next.hits[e.target] ?? 0) + 1;
      break;
    case 'block':
      if (e.amount > 0) {
        push(e.target, `+${e.amount}`, 'block');
        next.blocks[e.target] = (next.blocks[e.target] ?? 0) + 1;
      }
      break;
    case 'heal':
      push(e.target, `+${e.amount}`, 'heal');
      break;
    case 'status': {
      const def = STATUSES[e.status];
      if (!def || e.status === 'heat' && e.delta < 0) break;
      if (e.delta > 0) push(e.target, def.flag ? def.name : `${def.name} ${e.delta > 0 ? '+' : ''}${e.delta}`, def.kind === 'debuff' ? 'debuff' : 'buff');
      break;
    }
    case 'death':
      break;
    case 'revive':
      next.revives[e.target] = (next.revives[e.target] ?? 0) + 1;
      push(e.target, 'Rises!', 'info', true);
      break;
    case 'summon':
      next.summons[e.target] = (next.summons[e.target] ?? 0) + 1;
      break;
    case 'enemyAct':
      if (!reduced) next.lunges[e.source] = (next.lunges[e.source] ?? 0) + 1;
      break;
    case 'relic':
      push(combat.player.uid, getRelicDef(e.relic).name, 'relic');
      break;
    case 'energy':
      next.energyPulse += 1;
      break;
    case 'shuffle':
      next.shufflePulse += 1;
      break;
    case 'exhaust':
      next.exhaustPulse += 1;
      break;
    case 'turn':
      next.banner = {
        id: ++seq.current,
        text: e.side === 'player' ? 'Your Turn' : 'Enemy Turn',
        sub: e.side === 'player' ? `Turn ${e.turn}` : undefined,
        kind: e.side === 'player' ? 'turn' : 'enemy',
      };
      break;
    case 'banner':
      next.banner = {
        id: ++seq.current,
        text: e.text,
        sub: e.sub,
        kind: e.style,
      };
      break;
    default:
      break;
  }
}

function playSounds(events: FxEvent[], combat: CombatState): void {
  const kinds = new Set<string>();
  for (const e of events) {
    switch (e.kind) {
      case 'damage':
        if (e.amount === 0 && e.blocked > 0) kinds.add('blockHit');
        else if (e.amount >= 15) kinds.add('hitHeavy');
        else if (e.amount > 0) kinds.add('hit');
        break;
      case 'hpLoss':
        kinds.add(e.cause === 'poison' ? 'poison' : e.cause === 'burn' ? 'burn' : 'hit');
        break;
      case 'block':
        if (e.amount > 0) kinds.add('block');
        break;
      case 'heal':
        kinds.add('heal');
        break;
      case 'status': {
        const def = STATUSES[e.status];
        if (e.delta > 0 && def) kinds.add(def.kind === 'debuff' ? 'debuff' : 'buff');
        break;
      }
      case 'death':
        kinds.add('death');
        break;
      case 'revive':
      case 'summon':
        kinds.add('summon');
        break;
      case 'card':
        kinds.add('cardPlay');
        break;
      case 'draw':
        kinds.add('draw');
        break;
      case 'shuffle':
        kinds.add('shuffle');
        break;
      case 'relic':
        kinds.add('relic');
        break;
      case 'turn':
        if (e.side === 'player' && combat.phase === 'player') kinds.add('turn');
        break;
      case 'banner':
        kinds.add(e.style === 'boss' ? 'boss' : 'debuff');
        break;
      default:
        break;
    }
  }
  for (const k of kinds) audio.play(k as Parameters<typeof audio.play>[0]);
}
