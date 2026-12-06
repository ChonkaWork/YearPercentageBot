// Reference tests for the rules, the redaction and the dealer (docs/PLAN.md 12.1). Extend, do not delete.
import { describe, expect, it } from 'vitest';
import { chooseDream } from '../ai/ghostBot.ts';
import { choosePick, READERS } from '../ai/mediumBot.ts';
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS, RULES } from '../content/features.ts';
import { rng } from '../shared/rng.ts';
import type { GameState, Intent, Seat } from '../shared/types.ts';
import { dealHand, dealSpread } from './deal.ts';
import { applyIntent, legalIntents, newGame, nextVisionSeed, resultOf } from './engine.ts';
import { memory, memoryId, parseMemory, parseVision, vision, visionId } from './ids.ts';
import { handQuality, mannerLikeness, motifLikeness, paletteLikeness, score } from './match.ts';
import { viewFor } from './view.ts';

const ok = (s: GameState, seat: Seat, intent: Intent): GameState => {
  const r = applyIntent(RULES, s, seat, intent, 1000);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const err = (s: GameState, seat: Seat, intent: Intent) => { const r = applyIntent(RULES, s, seat, intent, 1000); return r.ok ? null : r.error; };
const medium = (s: GameState) => (1 - s.ghost) as Seat;
const anySend = (s: GameState): Intent => ({ t: 'send', motif: s.hand.motifs[0], palette: s.hand.palettes[0], manner: s.hand.manners[0] });
const cur = (s: GameState) => s.rounds[s.rounds.length - 1];
const wrongCard = (s: GameState) => cur(s).cards.findIndex((_, i) => i !== cur(s).target && !cur(s).out.includes(i));

describe('ids', () => {
  it('round-trip and reject garbage', () => {
    const v = { motif: 'fish', palette: 'sea', manner: 'swarm', seed: 123456 } as const;
    expect(vision(visionId(v))).toEqual(v);
    const m = { main: 'key', side: 'cat', palette: 'ink', accent: 'honey', manner: 'tower', seed: 99 } as const;
    expect(memory(memoryId(m))).toEqual(m);
    for (const bad of ['', 'v-fish-sea-swarm', 'v-dog-sea-swarm-1', 'v-fish-sea-swarm-!!', 'm-key-key-ink-honey-tower-1', 'm-key-cat-ink-ink-tower-1', 'v-fish-sea-swarm-1-2']) {
      expect(parseVision(bad)).toBeNull(); expect(parseMemory(bad)).toBeNull();
    }
  });
});

describe('likeness', () => {
  it('is symmetric, 1 on the diagonal and below 1 elsewhere', () => {
    for (const a of MOTIF_IDS) for (const b of MOTIF_IDS) { expect(motifLikeness(a, b)).toBe(motifLikeness(b, a)); expect(motifLikeness(a, b) === 1).toBe(a === b); }
    for (const a of PALETTE_IDS) for (const b of PALETTE_IDS) { expect(paletteLikeness(a, b)).toBe(paletteLikeness(b, a)); expect(paletteLikeness(a, b) === 1).toBe(a === b); }
    for (const a of MANNER_IDS) for (const b of MANNER_IDS) { expect(mannerLikeness(a, b)).toBe(mannerLikeness(b, a)); expect(mannerLikeness(a, b) === 1).toBe(a === b); }
  });
  it('knows the obvious relatives', () => {
    expect(motifLikeness('bird', 'moth')).toBeGreaterThan(motifLikeness('bird', 'key'));
    expect(motifLikeness('moon', 'star')).toBeGreaterThan(motifLikeness('moon', 'stairs'));
    expect(paletteLikeness('ember', 'rose')).toBe(0.45);   // the ring closes
    expect(paletteLikeness('sea', 'ink')).toBe(0.45);
    expect(paletteLikeness('ash', 'ink')).toBe(0);
    expect(mannerLikeness('solo', 'giant')).toBeGreaterThan(mannerLikeness('solo', 'swarm'));
  });
  it('every motif has at least six relatives (a shared tag or more)', () => {
    for (const a of MOTIF_IDS) expect(MOTIF_IDS.filter((b) => b !== a && motifLikeness(a, b) >= 0.3).length).toBeGreaterThanOrEqual(6);
  });
  it('the exact dream scores 2.5', () => {
    expect(score({ motif: 'key', palette: 'ink', manner: 'tower' }, { main: 'key', side: 'cat', palette: 'ink', accent: 'honey', manner: 'tower', seed: 1 })).toBeCloseTo(2.5);
  });
});

describe('dealer', () => {
  it('a spread: all ids valid and different, main things different, no two cards share palette and manner', () => {
    const rnd = rng(1);
    for (let i = 0; i < 300; i++) {
      const cards = dealSpread(RULES, rnd);
      expect(cards).toHaveLength(RULES.spread);
      expect(new Set(cards.map((c) => c.main)).size).toBe(RULES.spread);
      expect(new Set(cards.map((c) => c.palette + c.manner)).size).toBe(RULES.spread);
      expect(new Set(cards.map((c) => c.palette)).size).toBe(RULES.spreadPalettes);
      expect(new Set(cards.map((c) => c.manner)).size).toBe(RULES.spreadManners);
      for (const c of cards) { expect(parseMemory(memoryId(c))).not.toBeNull(); expect(c.side).not.toBe(c.main); expect(c.accent).not.toBe(c.palette); }
    }
  });
  it('a tuned hand has a fair hint and is not trivial (at least 97% of deals inside the band)', () => {
    const rnd = rng(2); let inside = 0; const n = 600;
    for (let i = 0; i < n; i++) {
      const cards = dealSpread(RULES, rnd); const t = Math.floor(rnd() * cards.length);
      const others = cards.filter((_, k) => k !== t);
      const hand = dealHand(RULES, rnd, cards[t], others);
      expect(hand.motifs).toHaveLength(RULES.handMotifs); expect(new Set(hand.motifs).size).toBe(RULES.handMotifs);
      expect(hand.palettes).toHaveLength(RULES.handPalettes); expect(hand.manners).toHaveLength(RULES.handManners);
      const q = handQuality(hand, cards[t], others, RULES.goodMargin);
      if (q.best >= RULES.goodMargin && q.best <= RULES.trivialMargin) inside++;
    }
    expect(inside / n).toBeGreaterThan(0.97);
  });
  it('keeps the kept fragments when refilling', () => {
    const rnd = rng(3); const cards = dealSpread(RULES, rnd);
    const hand = dealHand(RULES, rnd, cards[0], cards.slice(1), { motifs: ['fish', 'key', 'cat'], palettes: ['ash', 'sea'], manners: ['solo', 'ring'] });
    expect(hand.motifs.slice(0, 3)).toEqual(['fish', 'key', 'cat']); expect(hand.palettes.slice(0, 2)).toEqual(['ash', 'sea']); expect(hand.manners.slice(0, 2)).toEqual(['solo', 'ring']);
  });
});

describe('engine', () => {
  it('is deterministic: same seed, same game', () => {
    expect(newGame(RULES, 42, { now: 5 })).toEqual(newGame(RULES, 42, { now: 5 }));
    expect(newGame(RULES, 42, { now: 5 }).rounds[0].cards).not.toEqual(newGame(RULES, 43, { now: 5 }).rounds[0].cards);
  });
  it('starts in dream with a full hand, a full candle and one spread', () => {
    const s = newGame(RULES, 7, { now: 0 });
    expect(s.phase).toBe('dream'); expect(s.candle).toBe(RULES.candle); expect(s.drafts).toBe(RULES.drafts);
    expect(s.rounds).toHaveLength(1); expect(cur(s).cards).toHaveLength(RULES.spread);
    expect(s.hand.motifs).toHaveLength(RULES.handMotifs);
  });
  it('send: burns a notch, uses up the three fragments, moves to guess; the id carries the promised seed', () => {
    const s = newGame(RULES, 7, { now: 0 }); const seed = nextVisionSeed(s); const intent = anySend(s);
    const s2 = ok(s, s.ghost, intent);
    expect(s2.phase).toBe('guess'); expect(s2.candle).toBe(RULES.candle - 1);
    expect(s2.hand.motifs).toHaveLength(RULES.handMotifs - 1); expect(s2.hand.palettes).toHaveLength(RULES.handPalettes - 1); expect(s2.hand.manners).toHaveLength(RULES.handManners - 1);
    expect(vision(cur(s2).visions[0]).seed).toBe(seed);
    expect(s.phase).toBe('dream');   // the input state is not mutated
  });
  it('refuses the wrong role, the wrong phase and fragments not in the hand', () => {
    const s = newGame(RULES, 7, { now: 0 });
    expect(err(s, medium(s), anySend(s))).toBe('not_your_role');
    expect(err(s, medium(s), { t: 'pick', card: 0 })).toBe('bad_phase');
    expect(err(s, s.ghost, { t: 'pick', card: 0 })).toBe('not_your_role');
    const missing = MOTIF_IDS.find((m) => !s.hand.motifs.includes(m))!;
    expect(err(s, s.ghost, { t: 'send', motif: missing, palette: s.hand.palettes[0], manner: s.hand.manners[0] })).toBe('not_in_hand');
    expect(err(s, s.ghost, { t: 'again', on: true })).toBe('bad_phase');
    const g = ok(s, s.ghost, anySend(s));
    expect(err(g, g.ghost, anySend(g))).toBe('bad_phase');
    expect(err(g, medium(g), { t: 'pick', card: 99 })).toBe('no_card');
    expect(err(g, medium(g), { t: 'pick', card: 1.5 })).toBe('no_card');
  });
  it('a wrong pick turns the card over, refills the hand and returns to dream; that card cannot be picked again', () => {
    let g = newGame(RULES, 7, { now: 0 });
    g = ok(g, g.ghost, anySend(g));
    const w = wrongCard(g);
    g = ok(g, medium(g), { t: 'eye', card: w });
    expect(g.eye).toBe(w);
    g = ok(g, medium(g), { t: 'pick', card: w });
    expect(g.phase).toBe('dream'); expect(cur(g).out).toEqual([w]); expect(g.eye).toBeNull();
    expect(g.hand.motifs).toHaveLength(RULES.handMotifs); expect(g.rounds).toHaveLength(1);
    g = ok(g, g.ghost, anySend(g));
    expect(err(g, medium(g), { t: 'pick', card: w })).toBe('no_card');
    expect(err(g, medium(g), { t: 'eye', card: w })).toBe('no_card');
  });
  it('a right pick opens the next memory with a fresh hand', () => {
    let g = newGame(RULES, 7, { now: 0 });
    g = ok(g, g.ghost, anySend(g));
    g = ok(g, medium(g), { t: 'pick', card: cur(g).target });
    expect(g.rounds).toHaveLength(2); expect(g.rounds[0].found).toBe(true); expect(g.phase).toBe('dream');
    expect(g.hand.motifs).toHaveLength(RULES.handMotifs); expect(g.candle).toBe(RULES.candle - 1);
  });
  it('draft: a new hand, twice a game, only while dreaming', () => {
    let g = newGame(RULES, 7, { now: 0 });
    const before = JSON.stringify(g.hand);
    g = ok(g, g.ghost, { t: 'draft' });
    expect(g.drafts).toBe(RULES.drafts - 1); expect(JSON.stringify(g.hand)).not.toBe(before); expect(g.candle).toBe(RULES.candle);
    g = ok(g, g.ghost, { t: 'draft' });
    expect(err(g, g.ghost, { t: 'draft' })).toBe('no_drafts');
    expect(err(g, medium(g), { t: 'draft' })).toBe('not_your_role');
  });
  it('five right picks win; the stars follow the candle', () => {
    let g = newGame(RULES, 9, { now: 0 });
    for (let i = 0; i < RULES.memories; i++) { g = ok(g, g.ghost, anySend(g)); g = ok(g, medium(g), { t: 'pick', card: cur(g).target }); }
    expect(g.phase).toBe('done'); expect(g.outcome).toBe('won');
    const r = resultOf(RULES, g)!;
    expect(r).toMatchObject({ outcome: 'won', found: 5, candleLeft: RULES.candle - 5, stars: 3, visions: 5, firstTry: 5 });
  });
  it('the candle going out loses, also when the last dream found a memory that was not the last one', () => {
    let g = newGame(RULES, 9, { now: 0 });
    while (g.phase !== 'done') {
      g = ok(g, g.ghost, anySend(g));
      const live = cur(g).cards.length - cur(g).out.length;
      g = ok(g, medium(g), { t: 'pick', card: live > 1 && g.candle > 0 ? wrongCard(g) : cur(g).target });
    }
    expect(g.outcome).toBe('lost'); expect(g.candle).toBe(0);
    expect(resultOf(RULES, g)!.stars).toBe(0);
  });
  it('again: both seats, then a new game with the roles swapped and a new deal', () => {
    let g = newGame(RULES, 9, { now: 0 });
    for (let i = 0; i < RULES.memories; i++) { g = ok(g, g.ghost, anySend(g)); g = ok(g, medium(g), { t: 'pick', card: cur(g).target }); }
    const first = g.rounds[0].cards;
    g = ok(g, 0, { t: 'again', on: true });
    expect(g.phase).toBe('done'); expect(g.again).toEqual([true, false]);
    const ghost = g.ghost;
    g = ok(g, 1, { t: 'again', on: true });
    expect(g.phase).toBe('dream'); expect(g.game).toBe(1); expect(g.ghost).toBe(1 - ghost); expect(g.rounds[0].cards).not.toEqual(first);
  });
  it('legalIntents are all accepted; bots finish 200 games', () => {
    const rnd = rng(4);
    for (let n = 0; n < 200; n++) {
      let g = newGame(RULES, 1000 + n, { now: 0 }); let steps = 0;
      while (g.phase !== 'done') {
        const seat: Seat = g.phase === 'dream' ? g.ghost : medium(g);
        expect(legalIntents(g, (1 - seat) as Seat)).toEqual([]);
        const view = viewFor(RULES, g, seat);
        const intent = n % 2 ? (g.phase === 'dream' ? chooseDream(view, 'kind', rnd) : choosePick(view, READERS.usual, rnd)) : legalIntents(g, seat)[Math.floor(rnd() * legalIntents(g, seat).length)];
        g = ok(g, seat, intent);
        expect(++steps).toBeLessThan(200);
      }
      expect(g.candle).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('view', () => {
  it('the medium never receives a live target, the hand or the next seed', () => {
    const rnd = rng(8);
    for (let n = 0; n < 60; n++) {
      let g = newGame(RULES, 500 + n, { now: 0 });
      while (g.phase !== 'done') {
        const mv = viewFor(RULES, g, medium(g)); const gv = viewFor(RULES, g, g.ghost);
        expect(mv.hand).toBeNull(); expect(mv.nextSeed).toBeNull(); expect(mv.role).toBe('medium');
        mv.rounds.forEach((r, i) => expect(r.target).toBe(g.rounds[i].found ? g.rounds[i].target : null));
        const live = cur(g);
        const text = JSON.stringify({ ...mv, rounds: mv.rounds.slice(0, -1) });
        expect(text).not.toContain('"hand":{');
        expect(Object.keys(mv.rounds[mv.round]).sort()).toEqual(['cards', 'found', 'out', 'target', 'visions']);
        expect(gv.hand).not.toBeNull(); expect(gv.rounds[gv.round].target).toBe(live.target);
        const seat: Seat = g.phase === 'dream' ? g.ghost : medium(g);
        const moves = legalIntents(g, seat);
        g = ok(g, seat, moves[Math.floor(rnd() * moves.length)]);
      }
      const end = viewFor(RULES, g, medium(g));
      end.rounds.forEach((r, i) => expect(r.target).toBe(g.rounds[i].target));   // the album shows everything
      expect(end.result).not.toBeNull();
    }
  });
  it('the views of the two seats differ only in what is hidden', () => {
    const g = newGame(RULES, 3, { now: 0 });
    const a = viewFor(RULES, g, g.ghost); const b = viewFor(RULES, g, medium(g));
    expect(a.rounds[0].cards).toEqual(b.rounds[0].cards);     // the same table order for both
    expect(a.yourTurn).toBe(true); expect(b.yourTurn).toBe(false);
  });
});

// ---------- step 0 additions (docs/PLAN.md 12.1) ----------

describe('step 0: error order, eye, round trip, draws', () => {
  const fresh = () => newGame(RULES, 21, { now: 0 });
  const ghostOf = (s: GameState) => s.ghost;

  it('checks errors in the order of 5.2, row by row', () => {
    const s = fresh();
    const g = ghostOf(s); const m = medium(s);
    // send: not_your_role, bad_phase, not_in_hand
    const send = anySend(s);
    expect(err(s, m, send)).toBe('not_your_role');
    expect(err(s, m, { t: 'send', motif: 'moon', palette: 'ash', manner: 'solo' })).toBe('not_your_role');   // role before hand
    const inGuess = ok(s, g, send);
    expect(err(inGuess, g, send)).toBe('bad_phase');
    expect(err(inGuess, m, send)).toBe('not_your_role');                                                      // role before phase
    const absent = MOTIF_IDS.find((x) => !s.hand.motifs.includes(x))!;
    expect(err(s, g, { t: 'send', motif: absent, palette: s.hand.palettes[0], manner: s.hand.manners[0] })).toBe('not_in_hand');
    // draft: not_your_role, bad_phase, no_drafts
    expect(err(s, m, { t: 'draft' })).toBe('not_your_role');
    expect(err(inGuess, g, { t: 'draft' })).toBe('bad_phase');
    expect(err(inGuess, m, { t: 'draft' })).toBe('not_your_role');
    const noDrafts = ok(ok(s, g, { t: 'draft' }), g, { t: 'draft' });
    expect(noDrafts.drafts).toBe(0);
    expect(err(noDrafts, g, { t: 'draft' })).toBe('no_drafts');
    // eye: not_your_role, bad_phase, no_card
    expect(err(inGuess, g, { t: 'eye', card: 0 })).toBe('not_your_role');
    expect(err(s, m, { t: 'eye', card: 0 })).toBe('bad_phase');
    expect(err(s, g, { t: 'eye', card: 99 })).toBe('not_your_role');
    expect(err(inGuess, m, { t: 'eye', card: 6 })).toBe('no_card');
    expect(err(inGuess, m, { t: 'eye', card: -1 })).toBe('no_card');
    // pick: not_your_role, bad_phase, no_card
    expect(err(inGuess, g, { t: 'pick', card: 0 })).toBe('not_your_role');
    expect(err(s, m, { t: 'pick', card: 0 })).toBe('bad_phase');
    expect(err(inGuess, m, { t: 'pick', card: 6 })).toBe('no_card');
    expect(err(inGuess, m, { t: 'pick', card: 1.5 })).toBe('no_card');
    const wrong = ok(inGuess, m, { t: 'pick', card: wrongCard(inGuess) });
    expect(err(wrong, m, { t: 'pick', card: 0 })).toBe('bad_phase');
    // a face-down card can be neither picked nor looked at
    const down = cur(inGuess).cards.findIndex((_, i) => i !== cur(inGuess).target);
    const afterWrong = ok(ok(inGuess, m, { t: 'pick', card: down }), g, anySend(ok(inGuess, m, { t: 'pick', card: down })));
    expect(err(afterWrong, m, { t: 'pick', card: down })).toBe('no_card');
    expect(err(afterWrong, m, { t: 'eye', card: down })).toBe('no_card');
    // again: bad_phase outside done
    expect(err(s, g, { t: 'again', on: true })).toBe('bad_phase');
    expect(err(inGuess, m, { t: 'again', on: true })).toBe('bad_phase');
  });

  it('eye does not change seq or events, and is cleared by the next pick and the next dream', () => {
    const s = fresh(); const g = s.ghost; const m = medium(s);
    const guess = ok(s, g, anySend(s));
    const looked = ok(guess, m, { t: 'eye', card: 2 });
    expect(looked.eye).toBe(2);
    expect(looked.seq).toBe(guess.seq);
    expect(looked.events).toEqual(guess.events);
    expect(ok(looked, m, { t: 'eye', card: null }).eye).toBeNull();
    const down = cur(looked).cards.findIndex((_, i) => i !== cur(looked).target);
    expect(ok(looked, m, { t: 'pick', card: down }).eye).toBeNull();
    expect(viewFor(RULES, looked, g).eye).toBe(2);
    expect(viewFor(RULES, looked, m).eye).toBe(2);
  });

  it('a JSON round trip mid-game continues to the identical end', () => {
    const play = (start: GameState, stop: number | null): GameState => {
      let s = start;
      for (let i = 0; s.phase !== 'done' && i < 400; i++) {
        if (stop !== null && s.seq >= stop) return s;
        const v = viewFor(RULES, s, s.phase === 'dream' ? s.ghost : medium(s));
        const rnd = rng(v.seq + 1);
        s = ok(s, s.phase === 'dream' ? s.ghost : medium(s), s.phase === 'dream' ? chooseDream(v, 'kind', rnd) : choosePick(v, READERS.usual, rnd));
      }
      return s;
    };
    for (const seed of [1, 2, 3, 4, 5]) {
      const straight = play(newGame(RULES, seed, { now: 0 }), null);
      const half = play(newGame(RULES, seed, { now: 0 }), 8);
      expect(half.phase).not.toBe('done');
      const revived = JSON.parse(JSON.stringify(half)) as GameState;
      expect(revived).toEqual(half);
      expect(play(revived, null)).toEqual(straight);
    }
  });

  it('draws make the next spread independent of how the current round went', () => {
    const base = fresh();
    const m = medium(base); const g = base.ghost;
    const hit = (s: GameState): GameState => ok(ok(s, g, anySend(s)), m, { t: 'pick', card: cur(s).target });
    // both paths spend exactly one extra draw (a draft, a refill after a wrong pick) but leave different hands and logs behind
    const a = hit(ok(base, g, { t: 'draft' }));
    let b = ok(base, g, anySend(base));
    b = ok(b, m, { t: 'pick', card: wrongCard(b) });
    b = hit(b);
    expect(a.draws).toBe(b.draws);
    expect(a.rounds).toHaveLength(2);
    expect(b.rounds).toHaveLength(2);
    expect(b.rounds[1].cards).toEqual(a.rounds[1].cards);
    expect(b.rounds[1].target).toBe(a.rounds[1].target);
    expect(b.candle).not.toBe(a.candle);
  });
});
