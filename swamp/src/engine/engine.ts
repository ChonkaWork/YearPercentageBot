// The rules as a pure state machine (docs/PLAN.md 2 and 5): no I/O, no clock, no Math.random.
import { TILES, TILE_SET, tileOf } from '../content/tiles';
import { RULES } from '../shared/constants';
import { rng, shuffled } from '../shared/rng';
import type { GameState, Intent, IntentOutcome, Options, PlacedTile, RowSlot, Seat, TileId } from '../shared/types';
import { canPlace, gridOf, hasLegalPlacement } from './land';

export interface NewGameOpts { seed: number; game?: number; first?: Seat; options?: Options }

const byValue = (a: TileId, b: TileId): number => tileOf(a).value - tileOf(b).value;
const other = (s: Seat): Seat => (1 - s) as Seat;

/** Phase `setup`, dealt at once (2.2): 32 of the 40 tiles are in the game, 8 stay unseen. */
export function newGame(o: NewGameOpts): GameState {
  const need = RULES.rounds * RULES.rowSize;
  const ids = shuffled(TILES.map((t) => t.id), rng(o.seed)).slice(0, need);
  const first: Seat = o.first ?? (rng(o.seed ^ 0x5bd1e995)() < 0.5 ? 0 : 1);
  const n = RULES.rowSize;
  const row: RowSlot[] = ids.slice(0, n).sort(byValue).map((tile) => ({ tile, by: null }));
  return {
    v: 1, setId: TILE_SET.id, seed: o.seed, game: o.game ?? 1, phase: 'setup',
    options: { bonuses: o.options?.bonuses ?? true },
    ready: [false, false], first,
    deck: ids.slice(2 * n),
    round: 0, row, nextRow: ids.slice(n, 2 * n).sort(byValue),
    order: [first, other(first), other(first), first],
    pick: 0,
    lands: [[], []], drowned: [[], []],
    last: null, seq: 0, again: [false, false], startedAt: null, finishedAt: null,
  };
}

/** The seat whose pick is due, or null outside `play`. */
export function turnOf(s: GameState): Seat | null {
  return s.phase === 'play' ? s.order[s.pick] : null;
}

/** The state of the next game of a room, built by the caller once both seats voted `again` (2.8). */
export function rematchOf(s: GameState, seed: number): GameState {
  return newGame({ seed, game: s.game + 1, first: other(s.first), options: s.options });
}

const fail = (error: Extract<IntentOutcome, { ok: false }>['error']): IntentOutcome => ({ ok: false, error });

function copyOf(s: GameState): GameState {
  return {
    ...s,
    options: { ...s.options }, ready: [...s.ready], deck: s.deck.slice(),
    row: s.row.map((r) => ({ ...r })), nextRow: s.nextRow.slice(), order: s.order.slice(),
    lands: [s.lands[0].slice(), s.lands[1].slice()], drowned: [s.drowned[0].slice(), s.drowned[1].slice()],
    again: [...s.again],
  };
}

const isInt = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

/** Applies one intent. Never mutates its input. */
export function applyIntent(s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  if (seat !== 0 && seat !== 1) return fail('unknown');
  switch (intent.t) {
    case 'options': {
      if (s.phase !== 'setup') return fail('bad_phase');
      const n = copyOf(s);
      n.options.bonuses = intent.bonuses === true;
      n.ready = [false, false];
      n.seq++;
      return { ok: true, state: n };
    }
    case 'ready': {
      if (s.phase !== 'setup') return fail('bad_phase');
      const n = copyOf(s);
      n.ready[seat] = intent.on === true;
      n.seq++;
      if (n.ready[0] && n.ready[1]) { n.phase = 'play'; n.round = 1; n.pick = 0; n.startedAt = now; }
      return { ok: true, state: n };
    }
    case 'again': {
      if (s.phase !== 'done') return fail('bad_phase');
      const n = copyOf(s);
      n.again[seat] = intent.on === true;
      n.seq++;
      return { ok: true, state: n };
    }
    case 'place':
    case 'drown': {
      if (s.phase !== 'play') return fail('bad_phase');
      if (turnOf(s) !== seat) return fail('not_your_turn');
      const slot = s.row.findIndex((r) => r.tile === intent.tile);
      if (slot < 0 || s.row[slot].by !== null) return fail('no_tile');
      const tile = tileOf(intent.tile);
      const grid = gridOf(s.lands[seat], tileOf);
      const n = copyOf(s);
      let placed: PlacedTile | null = null;
      if (intent.t === 'place') {
        if (!isInt(intent.x, -6, 6) || !isInt(intent.y, -6, 6) || !isInt(intent.dir, 0, 3)) return fail('illegal_spot');
        const p = { x: intent.x, y: intent.y, dir: intent.dir };
        if (!canPlace(grid, tile, p, RULES.size)) return fail('illegal_spot');
        placed = { tile: tile.id, ...p, round: s.round };
        n.lands[seat].push(placed);
      } else {
        if (hasLegalPlacement(grid, tile, RULES.size)) return fail('can_place');
        n.drowned[seat].push(tile.id);
      }
      take(n, seat, slot, placed, now);
      return { ok: true, state: n };
    }
    default:
      return fail('bad_phase');
  }
}

/** Marks the slot as taken, records `last`, advances the pick, the round or the game (2.4). Mutates the copy. */
function take(n: GameState, seat: Seat, slot: number, placed: PlacedTile | null, now: number): void {
  n.row[slot].by = seat;
  n.last = {
    seq: n.seq + 1, seat, tile: n.row[slot].tile, slot,
    placed: placed ? { x: placed.x, y: placed.y, dir: placed.dir } : null,
  };
  n.seq++;
  n.pick++;
  if (n.pick < RULES.rowSize) return;
  if (n.round >= RULES.rounds) {
    n.phase = 'done';
    n.finishedAt = now;
    n.pick = 0;
    return;
  }
  n.order = n.row.map((r) => r.by as Seat);
  n.round++;
  n.row = n.nextRow.map((tile) => ({ tile, by: null }));
  n.nextRow = n.deck.splice(0, RULES.rowSize).sort(byValue);
  n.pick = 0;
}
