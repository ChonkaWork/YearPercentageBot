// The only secret of the game: a pysanka drawn blind (docs/PLAN.md 5.3, 13.1).
import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { CARDS, RULES } from '../content/cards.ts';
import type { CardId, GameState, Intent, Seat } from '../shared/types.ts';
import { applyIntent, CONTENT, newGame } from './engine.ts';
import { viewFor } from './view.ts';

const C = CONTENT;
const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

function must(s: GameState, seat: Seat, i: Intent): GameState {
  const r = applyIntent(C, s, seat, i, 1000);
  if (!r.ok) throw new Error(`${r.error} for ${JSON.stringify(i)}`);
  return r.state;
}

/** Every blind card in a baskets (whoever owns it) of a state. */
const blindCards = (s: GameState): { seat: Seat; card: CardId }[] =>
  ([0, 1] as Seat[]).flatMap((seat) => s.players[seat].reserved.filter((r) => r.blind).map((r) => ({ seat, card: r.card })));

describe('viewFor', () => {
  it('hides the other seat\'s blind pysanky everywhere in its serialised view, and shows its own', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let s = newGame(C, seed);
      for (let i = 0; i < 1000 && s.phase === 'play'; i++) {
        const seat = s.turn;
        let intent = chooseIntent(C, viewFor(C, s, seat), seed % 2 ? 'strong' : 'greedy');
        // blind draws forced in: the seat draws whenever it may
        if (s.pending === 0 && s.players[seat].reserved.length < RULES.reserveLimit && (i + seed) % 4 === 0) {
          const tier = ([1, 2, 3] as const).find((t) => s.decks[t - 1].length > 0);
          if (tier) intent = { t: 'draw', tier };
        }
        s = must(s, seat, intent);
        const json = [JSON.stringify(viewFor(C, s, 0)), JSON.stringify(viewFor(C, s, 1))];
        for (const { seat: owner, card } of blindCards(s)) {
          // after the game nothing is secret
          if (s.phase === 'done') expect(json[other(owner)].includes(`"${card}"`)).toBe(true);
          else expect(json[other(owner)].includes(`"${card}"`), `seed ${seed} turn ${i}: ${card} of seat ${owner}`).toBe(false);
          expect(json[owner]).toContain(`"${card}"`);
          const mine = viewFor(C, s, owner).players[owner].reserved.find((r) => r.card === card);
          expect(mine?.blind).toBe(true);
        }
        // the view never carries a stack
        expect(json[0]).not.toContain('"decks"');
        expect(viewFor(C, s, 0).deckLeft).toEqual([s.decks[0].length, s.decks[1].length, s.decks[2].length]);
      }
    }
  });

  it('a face-up reserve is public, a painted blind pysanka is public, and `done` shows everything', () => {
    let s = newGame(C, 9, { first: 0 });
    const up = s.rows[0][0] as CardId;
    const down = s.decks[1][0];
    s = must(s, 0, { t: 'reserve', card: up });
    s = must(s, 1, { t: 'draw', tier: 2 });
    expect(viewFor(C, s, 0).players[0].reserved[0].card).toBe(up);
    expect(viewFor(C, s, 1).players[0].reserved[0].card).toBe(up);
    expect(viewFor(C, s, 0).players[1].reserved[0]).toEqual({ card: null, tier: 2, blind: true });
    // paint the blind one (hand-set tokens: this is about visibility, not about the price)
    s = { ...s, turn: 1, players: [s.players[0], { ...s.players[1], tokens: { yellow: 9, red: 9, green: 9, blue: 9, black: 9, wax: 9 } }] };
    s = must(s, 1, { t: 'buy', card: down });
    expect(viewFor(C, s, 0).players[1].cards).toContain(down);
    expect(JSON.stringify(viewFor(C, s, 0))).toContain(`"${down}"`);            // public as a painted card
    const buy = viewFor(C, s, 0).log.find((e) => e.k === 'buy');
    expect(buy && buy.k === 'buy' && buy.card).toBe(down);
    // the earlier `reserve` log line of that blind draw stays hidden even after the buy: only the owner knew
    const res = viewFor(C, s, 0).log.find((e) => e.k === 'reserve' && e.seat === 1);
    expect(res && res.k === 'reserve' && res.card).toBeNull();

    let g = newGame(C, 11, { first: 0 });
    g = must(g, 0, { t: 'draw', tier: 1 });
    const hidden = g.players[0].reserved[0].card;
    expect(JSON.stringify(viewFor(C, g, 1))).not.toContain(`"${hidden}"`);
    g = { ...g, phase: 'done', finishedAt: 5000 };
    const v = viewFor(C, g, 1);
    expect(v.players[0].reserved[0]).toEqual({ card: hidden, tier: CARDS.find((c) => c.id === hidden)!.tier, blind: true });
    expect(v.result).not.toBeNull();
    expect(v.pending).toBe(0);
  });

  it('adds what the UI needs: discounts, token count, points, target, yourTurn', () => {
    let s = newGame(C, 3, { first: 1 });
    s = { ...s, players: [{ ...s.players[0], cards: ['g-red', 'k-red'] }, s.players[1]] };
    const v = viewFor(C, s, 0);
    expect(v.you).toBe(0);
    expect(v.yourTurn).toBe(false);
    expect(viewFor(C, s, 1).yourTurn).toBe(true);
    expect(v.target).toBe(RULES.target);
    expect(v.players[0].discounts).toMatchObject({ red: 2, yellow: 0 });
    expect(v.players[0].points).toBe(5);
    expect(v.players[0].tokenCount).toBe(0);
    expect(v.deckLeft).toEqual([27, 17, 12]);
    expect(v.result).toBeNull();
  });
});
