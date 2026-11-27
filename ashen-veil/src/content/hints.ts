/**
 * First-run tips. An ordered list: the first tip whose predicate holds and that
 * has not been seen is offered. Predicates only read state.
 */
import { reachableNodeIds } from '../engine/run';
import { STATUSES } from '../engine/statuses';
import type { Profile, RunState, StatusId } from '../engine/types';
import type { Screen } from '../state/store';

export interface HintContext {
  screen: Screen;
  run: RunState | null;
  profile: Profile;
}

export interface HintDef {
  id: string;
  title: string;
  text: string;
  /** CSS selector of an element to ring while the tip is shown (skipped if absent). */
  anchor?: string;
  when(ctx: HintContext): boolean;
}

const onMap = (c: HintContext): RunState | null => (c.screen === 'run' && c.run?.room === 'map' ? c.run : null);
const inCombat = (c: HintContext) => (c.screen === 'run' && c.run?.room === 'combat' ? c.run.combat : null);
const inRoom = (c: HintContext, room: RunState['room']): boolean => c.screen === 'run' && c.run?.room === room;

export const HINTS: HintDef[] = [
  {
    id: 'map_first',
    title: 'Choose your path',
    text: 'Pick a glowing node to walk the road. Icons show what waits ahead. Plan toward campfires before the Warden.',
    when: (c) => !!onMap(c),
  },
  {
    id: 'combat_energy',
    title: 'Energy',
    text: 'Cards cost Energy, and it refills every turn. Cards left in your hand are discarded when the turn ends.',
    when: (c) => !!inCombat(c),
  },
  {
    id: 'combat_intent',
    title: 'Read the foe',
    text: 'The mark above an enemy shows what it will do next, and how hard it will hit.',
    when: (c) => {
      const cb = inCombat(c);
      return !!cb && cb.turn <= 2 && cb.enemies.some((e) => e.alive && e.intent);
    },
  },
  {
    id: 'combat_block',
    title: 'Block',
    text: 'Block soaks up damage, then fades at the start of your next turn. Raise it before the blow lands.',
    when: (c) => {
      const cb = inCombat(c);
      return !!cb && cb.turn >= 2;
    },
  },
  {
    id: 'vial_belt',
    title: 'Your vials',
    text: 'Vials cost no Energy and are spent when used. Drink or throw one when the moment turns.',
    anchor: '[data-testid=vial-belt]',
    when: (c) => {
      const cb = inCombat(c);
      return !!cb && cb.turn >= 2 && !!c.run && c.run.vials.length > 0;
    },
  },
  {
    id: 'reward_first',
    title: 'Spoils',
    text: 'Taking a card is a choice, not a duty. A lean deck draws its best cards more often.',
    when: (c) => inRoom(c, 'reward') && !!c.run?.reward?.cards,
  },
  {
    id: 'status_first',
    title: 'Afflicted',
    text: 'Tap or hover a status icon to read what it does and how long it lasts.',
    when: (c) => {
      const cb = inCombat(c);
      if (!cb) return false;
      return (Object.keys(cb.player.statuses) as StatusId[]).some((id) => (cb.player.statuses[id] ?? 0) > 0 && STATUSES[id]?.kind === 'debuff');
    },
  },
  {
    id: 'rest_first',
    title: 'A warm ember',
    text: 'Rest to mend your wounds, or temper a card to make it stronger for good.',
    when: (c) => inRoom(c, 'rest'),
  },
  {
    id: 'shop_first',
    title: 'The merchant',
    text: 'Paying to remove a card thins your deck, but the price climbs each time you ask.',
    when: (c) => inRoom(c, 'shop'),
  },
  {
    id: 'elite_reachable',
    title: 'A marked foe',
    text: 'Elites hit hard, but each one always yields a relic.',
    when: (c) => {
      const run = onMap(c);
      return !!run && reachableNodeIds(run).some((id) => run.map.nodes[id]?.type === 'elite');
    },
  },
  {
    id: 'event_first',
    title: 'Strange crossroads',
    text: 'Choices here are permanent. Read the consequence line before you commit.',
    when: (c) => inRoom(c, 'event') && c.run?.event?.phase === 'choose',
  },
  {
    id: 'warden_near',
    title: 'The Warden waits',
    text: 'A Warden guards this act. Save a vial and arrive healed.',
    when: (c) => {
      const run = onMap(c);
      if (!run) return false;
      const row = run.currentNodeId ? (run.map.nodes[run.currentNodeId]?.row ?? -1) : -1;
      return row >= run.map.wardenRow - 2 && row < run.map.wardenRow;
    },
  },
  {
    id: 'dread_unlocked',
    title: 'Dread awaits',
    text: 'Your victory has opened Dread: harsher roads for those who want more. Win a run at your highest unlocked Dread to open the next level.',
    anchor: '[data-testid=dread-picker]',
    when: (c) => c.screen === 'heroSelect' && Object.values(c.profile.maxDread).some((n) => (n ?? 0) > 0),
  },
];
