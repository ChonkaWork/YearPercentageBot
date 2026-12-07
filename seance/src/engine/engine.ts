// The rules as a pure function (docs/PLAN.md 2, 5). Server-authoritative: the hub and the local session call nothing else.
import { rng } from '../shared/rng.ts';
import type { Deck, GameEvent, GameState, Hand, Intent, IntentOutcome, MemorySpec, Result, Round, Rules, Seat } from '../shared/types.ts';
import { dealArtHand, dealHand, dealSpread, EMPTY_HAND } from './deal.ts';
import { artVisionId, memory, memoryId, parseArtVision, visionId } from './ids.ts';

/** The n-th random draw of a game: independent of how many numbers the earlier draws used. */
export function drawRng(seed: number, game: number, n: number): () => number {
  let h = (seed ^ Math.imul(game + 1, 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return rng(h ^ (h >>> 13));
}

/** The seed the next dream gets (the ghost's preview uses it, so the preview is the card that will be sent). */
export function nextVisionSeed(s: GameState): number {
  return Math.floor(drawRng(s.seed, s.game, 1_000_000 + s.seq)() * 0x7fffffff);
}

const liveSpecs = (r: Round): { target: MemorySpec; others: MemorySpec[] } => ({
  target: memory(r.cards[r.target]),
  others: r.cards.filter((_, i) => i !== r.target && !r.out.includes(i)).map(memory),
});

function push(s: GameState, rules: Rules, e: Record<string, unknown>): void {
  s.seq += 1;
  s.events.push({ seq: s.seq, round: s.rounds.length - 1, ...e } as GameEvent);
  if (s.events.length > rules.logKeep) s.events.splice(0, s.events.length - rules.logKeep);
}

function openRound(s: GameState, rules: Rules): void {
  const rnd = drawRng(s.seed, s.game, s.draws++);
  const specs = dealSpread(rules, rnd);
  const round: Round = { cards: specs.map(memoryId), target: Math.floor(rnd() * specs.length), visions: [], out: [], found: false };
  s.rounds.push(round);
  refill(s, rules, EMPTY_HAND);
  push(s, rules, { k: 'spread' });
}

function refill(s: GameState, rules: Rules, keep: Hand): void {
  const r = s.rounds[s.rounds.length - 1];
  const { target, others } = liveSpecs(r);
  const rnd = drawRng(s.seed, s.game, s.draws++);
  if (s.deck === 'art') {
    // engravings already sent in this game do not come back
    const used = s.rounds.flatMap((x) => x.visions).map((id) => parseArtVision(id)?.art).filter((x): x is string => !!x);
    s.hand = dealArtHand(rules, rnd, target, others, keep, used);
  } else s.hand = dealHand(rules, rnd, target, others, keep);
}

export interface NewGameOpts { now: number; game?: number; ghost?: Seat; deck?: Deck }

export function newGame(rules: Rules, seed: number, opts: NewGameOpts): GameState {
  const game = opts.game ?? 0;
  const s: GameState = {
    v: 1, ...(opts.deck === 'art' ? { deck: 'art' as const } : {}), seed: seed >>> 0, game, phase: 'dream',
    ghost: opts.ghost ?? ((((seed >>> 0) + game) % 2) as Seat),
    rounds: [], hand: EMPTY_HAND, candle: rules.candle, drafts: rules.drafts, eye: null, draws: 0, outcome: null,
    events: [], seq: 0, again: [false, false], startedAt: opts.now, finishedAt: null,
  };
  openRound(s, rules);
  return s;
}

const fail = (error: IntentOutcome extends infer O ? (O extends { ok: false; error: infer E } ? E : never) : never): IntentOutcome => ({ ok: false, error });

export function applyIntent(rules: Rules, state: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  const isGhost = seat === state.ghost;
  if (intent.t === 'again') {
    if (state.phase !== 'done') return fail('bad_phase');
    const again: [boolean, boolean] = [state.again[0], state.again[1]];
    again[seat] = intent.on;
    if (again[0] && again[1]) {
      // the roles swap; the seed moves on so the new game is a new deal
      return { ok: true, state: newGame(rules, state.seed, { now, game: state.game + 1, ghost: (1 - state.ghost) as Seat, deck: state.deck }) };
    }
    return { ok: true, state: { ...state, again } };
  }
  const s: GameState = structuredClone(state);
  const r = s.rounds[s.rounds.length - 1];
  switch (intent.t) {
    case 'send': {
      if (!isGhost) return fail('not_your_role');
      if (s.phase !== 'dream') return fail('bad_phase');
      const h = s.hand;
      if (!h.motifs.includes(intent.motif) || !h.palettes.includes(intent.palette) || !h.manners.includes(intent.manner)) return fail('not_in_hand');
      const id = visionId({ motif: intent.motif, palette: intent.palette, manner: intent.manner, seed: nextVisionSeed(s) });
      s.hand = { motifs: h.motifs.filter((m) => m !== intent.motif), palettes: h.palettes.filter((p) => p !== intent.palette), manners: h.manners.filter((m) => m !== intent.manner) };
      r.visions.push(id);
      s.candle -= 1;
      s.phase = 'guess';
      s.eye = null;
      push(s, rules, { k: 'vision', vision: id, candle: s.candle });
      return { ok: true, state: s };
    }
    case 'sendArt': {
      if (!isGhost) return fail('not_your_role');
      if (s.phase !== 'dream') return fail('bad_phase');
      const h = s.hand;
      if (s.deck !== 'art' || !h.art?.includes(intent.art) || !h.palettes.includes(intent.palette)) return fail('not_in_hand');
      const id = artVisionId(intent.art, intent.palette);
      s.hand = { motifs: [], manners: [], art: h.art.filter((a) => a !== intent.art), palettes: h.palettes.filter((p) => p !== intent.palette) };
      r.visions.push(id);
      s.candle -= 1;
      s.phase = 'guess';
      s.eye = null;
      push(s, rules, { k: 'vision', vision: id, candle: s.candle });
      return { ok: true, state: s };
    }
    case 'draft': {
      if (!isGhost) return fail('not_your_role');
      if (s.phase !== 'dream') return fail('bad_phase');
      if (s.drafts <= 0) return fail('no_drafts');
      s.drafts -= 1;
      refill(s, rules, EMPTY_HAND);
      push(s, rules, { k: 'draft', left: s.drafts });
      return { ok: true, state: s };
    }
    case 'eye': {
      if (isGhost) return fail('not_your_role');
      if (s.phase !== 'guess') return fail('bad_phase');
      if (intent.card !== null && (!Number.isInteger(intent.card) || intent.card < 0 || intent.card >= r.cards.length || r.out.includes(intent.card))) return fail('no_card');
      s.eye = intent.card;
      return { ok: true, state: s };
    }
    case 'pick': {
      if (isGhost) return fail('not_your_role');
      if (s.phase !== 'guess') return fail('bad_phase');
      if (!Number.isInteger(intent.card) || intent.card < 0 || intent.card >= r.cards.length || r.out.includes(intent.card)) return fail('no_card');
      const hit = intent.card === r.target;
      s.eye = null;
      push(s, rules, { k: 'pick', card: intent.card, hit });
      if (hit) {
        r.found = true;
        if (s.rounds.length >= rules.memories) return { ok: true, state: finish(s, rules, 'won', now) };
        if (s.candle <= 0) return { ok: true, state: finish(s, rules, 'lost', now) };   // found, but nothing left to dream the next one with
        s.phase = 'dream';
        openRound(s, rules);
        return { ok: true, state: s };
      }
      r.out.push(intent.card);
      if (s.candle <= 0) return { ok: true, state: finish(s, rules, 'lost', now) };
      s.phase = 'dream';
      refill(s, rules, s.hand);
      return { ok: true, state: s };
    }
    default: return fail('unknown');
  }
}

function finish(s: GameState, rules: Rules, outcome: 'won' | 'lost', now: number): GameState {
  s.phase = 'done'; s.outcome = outcome; s.finishedAt = now; s.again = [false, false];
  push(s, rules, { k: 'end', outcome });
  return s;
}

export function resultOf(rules: Rules, s: GameState): Result | null {
  if (s.phase !== 'done' || !s.outcome) return null;
  const found = s.rounds.filter((r) => r.found).length;
  const stars = s.outcome === 'lost' ? 0 : s.candle >= rules.stars3 ? 3 : s.candle >= rules.stars2 ? 2 : 1;
  return {
    outcome: s.outcome, found, candleLeft: s.candle, stars,
    visions: s.rounds.reduce((n, r) => n + r.visions.length, 0),
    firstTry: s.rounds.filter((r) => r.found && r.visions.length === 1).length,
    rounds: s.rounds.map((r) => ({ visions: r.visions.length, wrong: r.out.length, found: r.found })),
    words: (s.seed + s.game) % 4,
    minutes: Math.max(1, Math.round(((s.finishedAt ?? s.startedAt) - s.startedAt) / 60000)),
  };
}

/** Every intent `seat` may send now (`eye` left out). For autoPlay and the tests. */
export function legalIntents(state: GameState, seat: Seat): Intent[] {
  const r = state.rounds[state.rounds.length - 1];
  if (state.phase === 'done') return [{ t: 'again', on: !state.again[seat] }];
  if (state.phase === 'dream' && seat === state.ghost) {
    const out: Intent[] = [];
    if (state.deck === 'art') {
      for (const art of state.hand.art ?? []) for (const palette of state.hand.palettes) out.push({ t: 'sendArt', art, palette });
    }
    for (const motif of state.hand.motifs) for (const palette of state.hand.palettes) for (const manner of state.hand.manners) out.push({ t: 'send', motif, palette, manner });
    if (state.drafts > 0) out.push({ t: 'draft' });
    return out;
  }
  if (state.phase === 'guess' && seat !== state.ghost) return r.cards.map((_, i) => i).filter((i) => !r.out.includes(i)).map((card) => ({ t: 'pick', card }) as Intent);
  return [];
}
