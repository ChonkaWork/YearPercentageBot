import { describe, expect, it } from 'vitest';
import type { CardInstance, CombatState, HeroId } from '../types';
import {
  canPlayCard,
  createCombat,
  endTurn,
  endTurnAndResolve,
  mutateCombat,
  playCard,
  resolveChoice,
  stepEnemies,
} from './api';
import { attackDamage } from './core';

let uid = 0;
const deckOf = (...ids: string[]): CardInstance[] => ids.map((id) => ({ uid: `t${uid++}`, id, upgraded: false }));

function setup(opts: {
  deck?: string[];
  encounter?: string;
  relics?: string[];
  hero?: HeroId;
  hp?: number;
  seed?: number;
}): CombatState {
  return createCombat({
    seed: opts.seed ?? 1234,
    heroId: opts.hero ?? 'knight',
    hp: opts.hp ?? 80,
    maxHp: 80,
    deck: deckOf(...(opts.deck ?? ['k_sunder', 'k_sunder', 'k_sunder', 'k_raise_shield', 'k_raise_shield'])),
    relics: opts.relics ?? [],
    relicFlags: {},
    encounterId: opts.encounter ?? 'lone_hound',
    kind: 'normal',
    backdrop: 'marches',
  });
}

const enemy = (s: CombatState, i = 0) => s.enemies[i];
const handCard = (s: CombatState, id: string) => {
  const c = s.hand.find((h) => h.id === id);
  if (!c) throw new Error(`no ${id} in hand: ${s.hand.map((h) => h.id).join(',')}`);
  return c;
};

describe('combat setup', () => {
  it('starts on turn 1 with 3 energy and a 5-card hand', () => {
    const s = setup({ deck: Array(10).fill('k_sunder') });
    expect(s.turn).toBe(1);
    expect(s.phase).toBe('player');
    expect(s.player.energy).toBe(3);
    expect(s.hand).toHaveLength(5);
    expect(s.draw).toHaveLength(5);
    expect(s.enemies[0].intent).toBeTruthy();
  });

  it('is deterministic for the same seed', () => {
    const a = setup({ seed: 99, deck: ['k_sunder', 'k_raise_shield', 'k_brace', 'k_twin_edge', 'k_hilt_smash', 'k_breach', 'k_fortify'] });
    const b = setup({ seed: 99, deck: ['k_sunder', 'k_raise_shield', 'k_brace', 'k_twin_edge', 'k_hilt_smash', 'k_breach', 'k_fortify'] });
    expect(a.hand.map((c) => c.id)).toEqual(b.hand.map((c) => c.id));
    expect(a.enemies.map((e) => e.hp)).toEqual(b.enemies.map((e) => e.hp));
  });

  it('puts innate cards in the opening hand', () => {
    const s = setup({ deck: [...Array(12).fill('k_sunder'), 'n_duelists_salute'] });
    expect(s.hand.some((c) => c.id === 'n_duelists_salute')).toBe(true);
  });
});

describe('damage and block', () => {
  it('deals card damage and spends energy', () => {
    const s = setup({});
    const card = handCard(s, 'k_sunder');
    const hp = enemy(s).hp;
    const r = playCard(s, card.uid, enemy(s).uid);
    expect(r.error).toBeUndefined();
    expect(enemy(r.state).hp).toBe(hp - 6);
    expect(r.state.player.energy).toBe(2);
    expect(r.state.discard.map((c) => c.uid)).toContain(card.uid);
  });

  it('applies Might, Weak and Vulnerable in the correct order', () => {
    const s = mutateCombat(setup({}), (d) => {
      d.player.statuses.might = 2;
      d.enemies[0].statuses.vulnerable = 1;
    });
    expect(attackDamage(s, s.player, s.enemies[0], 6)).toBe(12); // (6+2)*1.5
    const weak = mutateCombat(s, (d) => {
      d.player.statuses.weak = 1;
    });
    expect(attackDamage(weak, weak.player, weak.enemies[0], 6)).toBe(9); // (8*0.75)*1.5
  });

  it('block absorbs damage before HP', () => {
    let s = setup({ deck: Array(5).fill('k_raise_shield') });
    s = playCard(s, s.hand[0].uid).state;
    expect(s.player.block).toBe(5);
    s = mutateCombat(s, (d) => {
      d.enemies[0].intent = 'bite';
    });
    const hp = s.player.hp;
    s = endTurnAndResolve(s).state;
    // Bite deals 7: 5 blocked, 2 to HP. Block resets at the start of the next turn.
    expect(s.player.hp).toBe(hp - 2);
    expect(s.player.block).toBe(0);
  });

  it('Brittle and Resolve modify block from cards', () => {
    let s = mutateCombat(setup({ deck: Array(5).fill('k_raise_shield') }), (d) => {
      d.player.statuses.resolve = 2;
      d.player.statuses.brittle = 1;
    });
    s = playCard(s, s.hand[0].uid).state;
    expect(s.player.block).toBe(Math.floor((5 + 2) * 0.75));
  });

  it('Oathbound Aegis keeps up to 5 block between turns', () => {
    let s = setup({ deck: Array(8).fill('k_shield_wall'), relics: ['oathbound_aegis'], encounter: 'sentinel' });
    s = mutateCombat(s, (d) => {
      d.enemies[0].intent = 'brace';
    });
    s = playCard(s, s.hand[0].uid).state;
    expect(s.player.block).toBe(13);
    s = endTurnAndResolve(s).state;
    expect(s.player.block).toBe(5);
  });
});

describe('energy and validation', () => {
  it('refuses to play cards without enough energy', () => {
    let s = setup({ deck: Array(6).fill('k_crushing_blow') });
    s = playCard(s, s.hand[0].uid, enemy(s).uid).state;
    expect(s.player.energy).toBe(1);
    const r = playCard(s, s.hand[0].uid, enemy(s).uid);
    expect(r.error).toMatch(/energy/i);
    expect(r.state).toBe(s);
  });

  it('refuses invalid targets and unplayable cards', () => {
    const s = setup({ deck: ['c_guilt', 'k_sunder', 'k_sunder', 'k_sunder', 'k_sunder'], encounter: 'rat_pair' });
    expect(canPlayCard(s, handCard(s, 'c_guilt').uid).ok).toBe(false);
    const r = playCard(s, handCard(s, 'k_sunder').uid, 'player');
    expect(r.error).toBeTruthy();
    const noTarget = playCard(s, handCard(s, 'k_sunder').uid, null);
    expect(noTarget.error).toMatch(/target/i);
  });

  it('cannot play cards during the enemy phase', () => {
    let s = setup({});
    s = endTurn(s).state;
    expect(s.phase).toBe('enemy');
    expect(playCard(s, s.draw[0]?.uid ?? 'x').error).toBeTruthy();
  });

  it('X cost cards spend all energy', () => {
    let s = setup({ deck: Array(6).fill('k_ashen_whirl'), encounter: 'rat_swarm' });
    const before = s.enemies.map((e) => e.hp);
    s = playCard(s, s.hand[0].uid).state;
    expect(s.player.energy).toBe(0);
    s.enemies.forEach((e, i) => expect(e.hp).toBe(Math.max(0, before[i] - 18)));
  });

  it('energy never goes negative', () => {
    let s = setup({ deck: Array(6).fill('k_sunder') });
    for (let i = 0; i < 5; i++) s = playCard(s, s.hand[0]?.uid ?? '', enemy(s).uid).state;
    expect(s.player.energy).toBeGreaterThanOrEqual(0);
    expect(s.hand.length).toBe(2);
  });
});

describe('drawing and piles', () => {
  it('reshuffles the discard pile when the draw pile is empty', () => {
    let s = setup({ deck: Array(6).fill('k_raise_shield') });
    expect(s.draw).toHaveLength(1);
    s = endTurnAndResolve(s).state;
    expect(s.hand).toHaveLength(5);
    expect(s.draw.length + s.discard.length + s.hand.length).toBe(6);
  });

  it('respects the 10 card hand limit', () => {
    let s = setup({ deck: [...Array(20).fill('k_brace')] });
    s = mutateCombat(s, (d) => {
      d.player.statuses.foresight = 20;
    });
    s = endTurnAndResolve(s).state;
    expect(s.hand.length).toBeLessThanOrEqual(10);
  });

  it('exhausts cards with Exhaust and via choices', () => {
    let s = setup({ hero: 'witch', deck: ['w_unravel', 'w_veil_ward', 'w_veil_ward', 'w_veil_ward', 'w_veil_ward', 'w_ember_bolt', 'w_ember_bolt', 'w_ember_bolt'] });
    const unravel = handCard(s, 'w_unravel');
    s = playCard(s, unravel.uid).state;
    expect(s.pending?.action).toBe('exhaust');
    const victim = s.pending!.options[0];
    s = resolveChoice(s, [victim]).state;
    expect(s.pending).toBeNull();
    expect(s.exhaust.map((c) => c.uid)).toContain(victim);
    expect(s.discard.map((c) => c.uid)).toContain(unravel.uid);

    const impervious = setup({ deck: Array(5).fill('k_impervious_vow') });
    const after = playCard(impervious, impervious.hand[0].uid).state;
    expect(after.exhaust).toHaveLength(1);
    expect(after.player.block).toBe(28);
  });

  it('rejects malformed choice resolutions', () => {
    let s = setup({ hero: 'witch', deck: ['w_unravel', ...Array(8).fill('w_veil_ward')] });
    s = playCard(s, handCard(s, 'w_unravel').uid).state;
    expect(resolveChoice(s, []).error).toBeTruthy();
    expect(resolveChoice(s, ['nope']).error).toBeTruthy();
    expect(endTurn(s).error).toBeTruthy();
  });

  it('ethereal cards are exhausted at end of turn, retained cards stay', () => {
    let s = setup({ deck: ['s_ashfall', 'n_wanderers_resolve', 'k_sunder', 'k_sunder', 'k_sunder', 'k_sunder', 'k_sunder', 'k_sunder'] });
    s = mutateCombat(s, (d) => {
      const all = [...d.hand, ...d.draw];
      d.hand = all.filter((c) => c.id !== 'k_sunder');
      d.draw = all.filter((c) => c.id === 'k_sunder');
    });
    s = endTurnAndResolve(s).state;
    expect(s.exhaust.some((c) => c.id === 's_ashfall')).toBe(true);
    expect(s.hand.some((c) => c.id === 'n_wanderers_resolve')).toBe(true);
  });
});

describe('statuses', () => {
  it('poison ticks at the start of the owner turn and decays', () => {
    let s = setup({ hero: 'witch', deck: Array(6).fill('w_hex_needle') });
    s = playCard(s, s.hand[0].uid, enemy(s).uid).state;
    expect(enemy(s).statuses.poison).toBe(3);
    const hp = enemy(s).hp;
    s = endTurnAndResolve(s).state;
    expect(enemy(s).hp).toBe(hp - 3);
    expect(enemy(s).statuses.poison).toBe(2);
  });

  it('burn ticks and halves; Ash Strike gains bonus damage against burning targets', () => {
    let s = setup({ hero: 'witch', deck: ['w_ember_bolt', 'w_ash_strike', 'w_ash_strike', 'w_ash_strike', 'w_ash_strike'], encounter: 'sentinel' });
    s = mutateCombat(s, (d) => {
      d.enemies[0].intent = 'brace';
    });
    const hp0 = enemy(s).hp;
    s = playCard(s, handCard(s, 'w_ash_strike').uid, enemy(s).uid).state;
    expect(enemy(s).hp).toBe(hp0 - 7);
    s = playCard(s, handCard(s, 'w_ember_bolt').uid, enemy(s).uid).state;
    expect(enemy(s).statuses.burn).toBe(2);
    const hp1 = enemy(s).hp;
    s = playCard(s, handCard(s, 'w_ash_strike').uid, enemy(s).uid).state;
    expect(enemy(s).hp).toBe(hp1 - 11);
    s = endTurn(s).state;
    s = stepEnemies(s);
    expect(enemy(s).statuses.burn).toBe(1);
  });

  it('weak applied by an enemy lasts through the next player turn', () => {
    let s = setup({ encounter: 'lone_acolyte' });
    s = mutateCombat(s, (d) => {
      d.enemies[0].intent = 'hex';
    });
    s = endTurnAndResolve(s).state;
    expect(s.player.statuses.weak).toBe(2);
    s = endTurnAndResolve(s).state;
    expect(s.player.statuses.weak).toBe(1);
  });

  it('riposte damages attackers without looping', () => {
    let s = setup({ encounter: 'lone_hound' });
    s = mutateCombat(s, (d) => {
      d.player.statuses.riposte = 3;
      d.enemies[0].statuses.riposte = 3;
      d.enemies[0].intent = 'pounce';
    });
    const hp = enemy(s).hp;
    s = endTurnAndResolve(s).state;
    expect(enemy(s).hp).toBe(hp - 6); // two hits, 3 each
  });

  it('ward negates debuffs', () => {
    let s = setup({ deck: Array(6).fill('k_crushing_blow') });
    s = mutateCombat(s, (d) => {
      d.enemies[0].statuses.ward = 1;
    });
    s = playCard(s, s.hand[0].uid, enemy(s).uid).state;
    expect(enemy(s).statuses.vulnerable).toBeUndefined();
    expect(enemy(s).statuses.ward).toBeUndefined();
  });

  it('wrath grows when the player plays skills', () => {
    let s = setup({ deck: Array(6).fill('k_raise_shield'), encounter: 'horror' });
    s = playCard(s, s.hand[0].uid).state;
    expect(enemy(s).statuses.might).toBe(1);
  });

  it('fervor expires at end of turn', () => {
    let s = setup({ hero: 'gravebound', deck: Array(6).fill('g_blood_frenzy') });
    s = playCard(s, s.hand[0].uid).state;
    expect(s.player.statuses.fervor).toBe(3);
    expect(s.player.hp).toBe(78);
    s = endTurnAndResolve(s).state;
    expect(s.player.statuses.fervor).toBeUndefined();
  });

  it('power statuses trigger at turn start', () => {
    let s = setup({ hero: 'witch', deck: Array(6).fill('w_ember_engine') });
    s = playCard(s, s.hand[0].uid).state;
    expect(s.player.statuses.ember_engine).toBe(1);
    expect(s.exhaust.length + s.discard.length).toBe(0);
    s = endTurnAndResolve(s).state;
    expect(s.player.energy).toBe(4);
  });
});

describe('enemy turns', () => {
  it('enemies act and new intents are chosen', () => {
    let s = setup({ encounter: 'sentinel' });
    const firstIntent = enemy(s).intent;
    expect(firstIntent).toBe('shield_strike');
    s = endTurnAndResolve(s).state;
    expect(enemy(s).history).toEqual(['shield_strike']);
    expect(enemy(s).intent).toBe('brace');
    expect(s.turn).toBe(2);
    expect(s.phase).toBe('player');
  });

  it('enemy block resets at the start of its own turn', () => {
    let s = setup({ encounter: 'sentinel' });
    s = endTurnAndResolve(s).state; // shield strike: +6 block
    expect(enemy(s).block).toBe(6);
    s = endTurnAndResolve(s).state; // block cleared, then brace +10
    expect(enemy(s).block).toBe(10);
  });

  it('summoners create minions up to their limit', () => {
    let s = setup({ encounter: 'grave_caller' });
    expect(enemy(s).intent).toBe('raise');
    s = endTurnAndResolve(s).state;
    expect(s.enemies.filter((e) => e.alive && e.defId === 'risen_bones')).toHaveLength(1);
    expect(s.enemies.find((e) => e.defId === 'risen_bones')!.intent).toBeTruthy();
  });

  it('half-HP reactions switch intent immediately', () => {
    let s = setup({ encounter: 'paladin', deck: Array(8).fill('k_titans_reckoning') });
    s = mutateCombat(s, (d) => {
      d.player.energy = 9;
      d.enemies[0].hp = 50;
    });
    s = playCard(s, s.hand[0].uid, enemy(s).uid).state;
    expect(enemy(s).intent).toBe('vengeance');
  });

  it('undying enemies rise once', () => {
    let s = setup({ encounter: 'revenant', deck: Array(8).fill('k_sunder') });
    s = mutateCombat(s, (d) => {
      d.enemies[0].hp = 3;
    });
    s = playCard(s, s.hand[0].uid, enemy(s).uid).state;
    expect(enemy(s).alive).toBe(true);
    expect(enemy(s).hp).toBe(Math.floor(enemy(s).maxHp / 2));
    expect(s.phase).toBe('player');
  });
});

describe('victory and defeat', () => {
  it('wins when the last non-minion enemy dies; minions collapse', () => {
    let s = setup({ encounter: 'grave_caller', deck: Array(8).fill('k_sunder') });
    s = endTurnAndResolve(s).state;
    s = mutateCombat(s, (d) => {
      d.enemies[0].hp = 1;
    });
    s = playCard(s, s.hand[0].uid, enemy(s).uid).state;
    expect(s.phase).toBe('victory');
    expect(s.enemies.every((e) => !e.alive)).toBe(true);
  });

  it('loses when HP reaches 0', () => {
    let s = setup({ hp: 3, encounter: 'lone_hound' });
    s = mutateCombat(s, (d) => {
      d.enemies[0].intent = 'bite';
    });
    s = endTurnAndResolve(s).state;
    expect(s.phase).toBe('defeat');
    expect(s.player.hp).toBe(0);
    expect(playCard(s, s.hand[0]?.uid ?? 'x').error).toBeTruthy();
  });

  it('self damage can kill the player', () => {
    const s = setup({ hp: 2, hero: 'gravebound', deck: Array(6).fill('g_blood_price') });
    const r = playCard(s, s.hand[0].uid, enemy(s).uid);
    expect(r.state.phase).toBe('defeat');
  });

  it('Ashen Phylactery saves the player once', () => {
    let s = setup({ hp: 3, relics: ['ashen_phylactery'] });
    s = mutateCombat(s, (d) => {
      d.enemies[0].intent = 'bite';
    });
    s = endTurnAndResolve(s).state;
    expect(s.phase).toBe('player');
    expect(s.player.hp).toBe(24);
    expect(s.relicState.used_ashen_phylactery).toBe(1);
  });

  it('Shroud caps damage per player turn', () => {
    let s = setup({ encounter: 'sovereign', deck: Array(10).fill('k_titans_reckoning') });
    s = mutateCombat(s, (d) => {
      d.player.energy = 99;
    });
    const hp = enemy(s).hp;
    s = playCard(s, s.hand[0].uid, enemy(s).uid).state;
    s = playCard(s, s.hand[0].uid, enemy(s).uid).state;
    expect(hp - enemy(s).hp).toBe(40);
  });
});

describe('relics', () => {
  it('combat start relics fire on turn 1 only', () => {
    let s = setup({ relics: ['iron_locket', 'blackened_heart', 'wayfarer_lantern'], deck: Array(12).fill('k_sunder') });
    expect(s.player.block).toBe(8);
    expect(s.player.energy).toBe(4);
    expect(s.hand).toHaveLength(7);
    s = endTurnAndResolve(s).state;
    expect(s.player.energy).toBe(3);
  });

  it('Cindered Grimoire burns all enemies; Phoenix Cinder adds 1', () => {
    const s = setup({ hero: 'witch', relics: ['cindered_grimoire', 'phoenix_cinder'], encounter: 'rat_pair' });
    expect(s.enemies.every((e) => e.statuses.burn === 4)).toBe(true);
  });

  it('Ossuary Heart heals when an enemy dies', () => {
    let s = setup({ hero: 'gravebound', hp: 50, relics: ['ossuary_heart'], deck: Array(6).fill('g_rend'), encounter: 'rat_pair' });
    s = mutateCombat(s, (d) => {
      d.enemies[0].hp = 1;
    });
    s = playCard(s, s.hand[0].uid, enemy(s).uid).state;
    expect(s.player.hp).toBe(54);
  });

  it('Broken Crown boosts damage below half HP', () => {
    const s = setup({ hp: 30, relics: ['broken_crown'] });
    expect(attackDamage(s, s.player, null, 10)).toBe(12);
  });

  it('Cracked Hourglass grants energy every third turn', () => {
    let s = setup({ relics: ['cracked_hourglass'], encounter: 'sentinel', deck: Array(10).fill('k_raise_shield') });
    s = endTurnAndResolve(s).state;
    s = endTurnAndResolve(s).state;
    expect(s.turn).toBe(3);
    expect(s.player.energy).toBe(4);
  });
});
