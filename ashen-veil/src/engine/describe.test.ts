import { describe, expect, it } from 'vitest';
import { getEnemyDef } from '../content/enemies';
import { mutateCombat } from './combat/api';
import { describeIntent, incomingDamage } from './describe';
import { createRun, enterNode, reachableNodeIds } from './run';
import type { CombatState } from './types';

function combat(): CombatState {
  const run = createRun('knight', 'DESC');
  return enterNode(run, reachableNodeIds(run)[0]).state.combat!;
}

/** One lone enemy of the given def using the given move. */
function solo(defId: string, move: string, hp = 50, block = 0): CombatState {
  return mutateCombat(combat(), (d) => {
    d.enemies = [d.enemies[0]];
    d.enemies[0].defId = defId;
    d.enemies[0].intent = move;
    d.enemies[0].justSpawned = false;
    d.player.hp = hp;
    d.player.block = block;
  });
}

describe('incomingDamage', () => {
  it('reports a single attacker with no block', () => {
    const s = solo('cinder_hound', 'pounce');
    const per = describeIntent(s, s.enemies[0])!.damage!;
    const r = incomingDamage(s);
    expect(r.total).toBe(per * 2); // pounce is a 2-hit move
    expect(r.afterBlock).toBe(r.total);
    expect(r.lethal).toBe(false);
  });

  it('lets block partially cover and fully cover the total', () => {
    const base = solo('cinder_hound', 'pounce');
    const total = incomingDamage(base).total;
    const partial = mutateCombat(base, (d) => {
      d.player.block = 3;
    });
    expect(incomingDamage(partial)).toMatchObject({ total, afterBlock: total - 3, lethal: false });
    const covered = mutateCombat(base, (d) => {
      d.player.block = total + 4;
    });
    expect(incomingDamage(covered)).toMatchObject({ total, afterBlock: 0, lethal: false });
  });

  it('flags lethal when what gets past block reaches current HP', () => {
    const base = solo('cinder_hound', 'pounce');
    const total = incomingDamage(base).total;
    expect(incomingDamage(solo('cinder_hound', 'pounce', total)).lethal).toBe(true);
    expect(incomingDamage(solo('cinder_hound', 'pounce', total + 1)).lethal).toBe(false);
    expect(incomingDamage(solo('cinder_hound', 'pounce', total, 1)).lethal).toBe(false);
  });

  it('is 0 for a non-attacking intent', () => {
    const def = getEnemyDef('cinder_hound');
    const nonAtk = Object.keys(def.moves).find((k) => !def.moves[k].effects.some((e) => e.kind === 'damage'));
    if (nonAtk) {
      expect(incomingDamage(solo('cinder_hound', nonAtk))).toEqual({ total: 0, afterBlock: 0, lethal: false });
    }
    const idle = mutateCombat(solo('cinder_hound', 'pounce'), (d) => {
      d.enemies[0].justSpawned = true;
    });
    expect(incomingDamage(idle).total).toBe(0);
  });
});
