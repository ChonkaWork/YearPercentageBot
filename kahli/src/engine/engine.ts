// The pure engine of «Кахлі» (docs/PLAN.md 2 and 5). No I/O, no clock, no Math.random: everything random comes from
// GameState.rs. `applyIntent` never mutates its input.
import { RULES } from '../content/rules.ts';
import { shuffleWith, step } from '../shared/rng.ts';
import { COLORS, type Board, type Color, type ColorCount, type FloorItem, type GameState, type Intent, type IntentError,
  type IntentOutcome, type LogEntry, type Result, type Rules, type Seat, type SeatScore } from '../shared/types.ts';
import { bonusOf, completeRows, emptyBoard, floorPenalty, legalShelves, nextFullShelf, rowCompletable, scoreAt, shelfError, sumCount, tilesAt,
  wallCol, zeroCount } from './rules.ts';

export { RULES };

type Entry = LogEntry extends infer E ? (E extends LogEntry ? Omit<E, 'seq' | 'round'> : never) : never;

function write(rules: Rules, s: GameState, e: Entry): void {
  s.seq += 1;
  s.log.push({ ...e, seq: s.seq, round: s.round } as LogEntry);
  if (s.log.length > rules.logKeep) s.log.splice(0, s.log.length - rules.logKeep);
}

function other(seat: Seat): Seat { return seat === 0 ? 1 : 0; }

function cloneBoard(b: Board): Board {
  return { shelves: b.shelves.map((x) => ({ color: x.color, n: x.n })), wall: b.wall.map((r) => r.slice()), floor: b.floor.slice(),
    score: b.score, gained: b.gained, lost: b.lost };
}
function clone(s: GameState): GameState {
  return { ...s, bag: s.bag.slice(), box: { ...s.box }, trays: s.trays.map((t) => t.slice()), center: { ...s.center },
    players: [cloneBoard(s.players[0]), cloneBoard(s.players[1])], log: s.log.slice(), again: [s.again[0], s.again[1]] };
}

export function newGame(rules: Rules, seed: number, opts: { first?: Seat; game?: number; now?: number; free?: boolean } = {}): GameState {
  let rs = seed >>> 0;
  const coin = step(rs); rs = coin.a;
  const first: Seat = opts.first ?? (coin.x < 0.5 ? 0 : 1);
  const all: Color[] = [];
  for (const k of COLORS) for (let i = 0; i < rules.perColor; i++) all.push(k);
  const sh = shuffleWith(all, rs); rs = sh.a;
  const s: GameState = {
    v: 1, seed: seed >>> 0, rs, game: opts.game ?? 0, free: opts.free ?? false, phase: 'draft', round: 0,
    bag: sh.items, box: zeroCount(), trays: [], center: zeroCount(), rooster: 'center',
    players: [emptyBoard(rules), emptyBoard(rules)], opener: first, first, turn: first, lastRound: false,
    log: [], seq: 0, again: [false, false], startedAt: opts.now ?? 0, finishedAt: null,
  };
  startRound(rules, s);
  return s;
}

/** Deals the trays. When the bag runs out, the box is shuffled into it; when both are empty, the trays stay as they are. */
function startRound(rules: Rules, s: GameState): void {
  s.round += 1;
  s.phase = 'draft';
  s.rooster = 'center';
  s.turn = s.first;
  let refilled = false;
  s.trays = [];
  for (let i = 0; i < rules.trays; i++) {
    const tray: Color[] = [];
    for (let k = 0; k < rules.perTray; k++) {
      if (s.bag.length === 0) {
        const used: Color[] = [];
        for (const c of COLORS) for (let j = 0; j < s.box[c]; j++) used.push(c);
        if (used.length === 0) break;
        const sh = shuffleWith(used, s.rs);
        s.bag = sh.items; s.rs = sh.a; s.box = zeroCount(); refilled = true;
      }
      tray.push(s.bag.pop() as Color);
    }
    tray.sort((a, b) => COLORS.indexOf(a) - COLORS.indexOf(b));
    s.trays.push(tray);
  }
  write(rules, s, { k: 'round', seat: s.first, refilled });
}

function tableEmpty(s: GameState): boolean { return s.trays.every((t) => t.length === 0) && sumCount(s.center) === 0; }

/** Tiles to the shards: into free slots, the rest to the box. Returns how many broke and how many spilled. */
function toFloor(rules: Rules, s: GameState, b: Board, color: Color, n: number): { broke: number; spilled: number } {
  const broke = Math.min(n, rules.floor.length - b.floor.length);
  for (let i = 0; i < broke; i++) b.floor.push(color);
  s.box[color] += n - broke;
  return { broke, spilled: n - broke };
}

function setTile(rules: Rules, s: GameState, seat: Seat, row: number, col: number, auto: boolean): void {
  const b = s.players[seat];
  const sh = b.shelves[row];
  const color = sh.color as Color;
  b.wall[row][col] = color;
  s.box[color] += sh.n - 1;
  sh.color = null; sh.n = 0;
  const sc = scoreAt(b.wall, row, col);
  b.score += sc.points; b.gained += sc.points;
  write(rules, s, { k: 'tile', seat, row, col, color, h: sc.h, v: sc.v, points: sc.points, score: b.score, auto });
  if (!s.lastRound && b.wall[row].every((t) => t !== null)) { s.lastRound = true; write(rules, s, { k: 'last', seat }); }
}

/** Sets every full shelf of a seat, top to bottom. Returns false when it stopped to wait for the seat's choice (free variant). */
function settle(rules: Rules, s: GameState, seat: Seat): boolean {
  const b = s.players[seat];
  for (;;) {
    const req = nextFullShelf(rules, b);
    if (!req) return true;
    if (!s.free) { setTile(rules, s, seat, req.row, wallCol(rules, req.row, req.color), true); continue; }
    if (req.cols.length === 0) {
      const n = b.shelves[req.row].n;
      b.shelves[req.row] = { color: null, n: 0 };
      const f = toFloor(rules, s, b, req.color, n);
      write(rules, s, { k: 'dump', seat, row: req.row, color: req.color, n, broke: f.broke, spilled: f.spilled });
      continue;
    }
    if (req.cols.length === 1) { setTile(rules, s, seat, req.row, req.cols[0], true); continue; }
    return false;
  }
}

/** Runs the wall phase as far as it goes: tiling, then shards, then the end of the game or the next round. */
function progress(rules: Rules, s: GameState, now: number): void {
  s.phase = 'wall';
  const a = settle(rules, s, s.first);
  const b = settle(rules, s, other(s.first));
  if (!a || !b) return;
  for (const seat of [s.first, other(s.first)]) {
    const p = s.players[seat];
    if (p.floor.length === 0) continue;
    const penalty = floorPenalty(rules, p.floor.length);
    const lost = Math.min(penalty, p.score);
    let tiles = 0; let rooster = false;
    for (const it of p.floor) { if (it === 'rooster') rooster = true; else { s.box[it] += 1; tiles += 1; } }
    p.floor = [];
    p.score -= lost; p.lost += lost;
    write(rules, s, { k: 'floor', seat, tiles, rooster, penalty, lost, score: p.score });
  }
  if (s.lastRound) { finish(rules, s, now); return; }
  // Free variant only: both stoves can be painted into a corner where no row can ever be completed. Then nobody could
  // end the game, so it ends here, with the usual bonuses.
  if (s.free && !s.players.some((p) => p.wall.some((_, row) => rowCompletable(p, row)))) {
    write(rules, s, { k: 'stuck', seat: s.first });
    finish(rules, s, now);
    return;
  }
  if (s.rooster !== 'center') s.first = s.rooster;      // nobody took it (the middle stayed empty all round): the same player starts
  startRound(rules, s);
  if (tableEmpty(s)) finish(rules, s, now);              // cannot happen with the shipped numbers; never leave a dead table
}

function finish(rules: Rules, s: GameState, now: number): void {
  for (const seat of [s.first, other(s.first)]) {
    const p = s.players[seat];
    const bonus = bonusOf(rules, p.wall);
    p.score += bonus.points;
    write(rules, s, { k: 'bonus', seat, rows: bonus.rows, cols: bonus.cols, colors: bonus.colors, points: bonus.points, score: p.score });
  }
  s.phase = 'done';
  s.finishedAt = now;
  s.again = [false, false];
}

export function applyIntent(rules: Rules, state: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  const fail = (error: IntentError): IntentOutcome => ({ ok: false, error });
  if (intent.t === 'again') {
    if (state.phase !== 'done') return fail('bad_phase');
    const s = clone(state);
    s.again[seat] = intent.on;
    if (s.again[0] && s.again[1]) {
      const w = resultOf(rules, state).winner;
      const first: Seat = w === null ? other(state.opener) : other(w);          // the loser opens; after a shared win, the other one
      const seed = (Math.imul(state.seed ^ 0x9e3779b9, 0x85ebca6b) + state.game + 1) >>> 0;
      return { ok: true, state: newGame(rules, seed, { first, game: state.game + 1, now, free: state.free }) };
    }
    return { ok: true, state: s };
  }
  if (intent.t === 'pick') {
    if (state.phase !== 'draft') return fail('bad_phase');
    if (state.turn !== seat) return fail('not_your_turn');
    const { from, color, to } = intent;
    if (!COLORS.includes(color)) return fail('no_tiles');
    if (from !== 'center' && !(Number.isInteger(from) && from >= 0 && from < state.trays.length)) return fail('no_source');
    const n = tilesAt(state, from, color);
    if (n === 0) return fail('no_tiles');
    if (to !== 'floor') {
      if (!Number.isInteger(to)) return fail('bad_target');
      const err = shelfError(rules, state.players[seat], to, color);
      if (err) return fail(err);
    }
    const s = clone(state);
    const b = s.players[seat];
    let rooster = false;
    let pushed: Color[] = [];
    if (from === 'center') {
      s.center[color] = 0;
      if (s.rooster === 'center') {
        rooster = true;
        s.rooster = seat;
        if (b.floor.length < rules.floor.length) b.floor.push('rooster' as FloorItem);
      }
    } else {
      pushed = s.trays[from].filter((t) => t !== color);
      for (const t of pushed) s.center[t] += 1;
      s.trays[from] = [];
    }
    let placed = 0;
    if (to !== 'floor') {
      const sh = b.shelves[to];
      placed = Math.min(n, rules.shelves[to] - sh.n);
      sh.color = color; sh.n += placed;
    }
    const f = toFloor(rules, s, b, color, n - placed);
    write(rules, s, { k: 'pick', seat, from, color, n, to, placed, broke: f.broke, spilled: f.spilled, rooster, pushed });
    if (tableEmpty(s)) progress(rules, s, now);
    else s.turn = other(seat);
    return { ok: true, state: s };
  }
  if (intent.t === 'place') {
    if (state.phase !== 'wall' || !state.free) return fail('bad_phase');
    const req = nextFullShelf(rules, state.players[seat]);
    if (!req || req.row !== intent.row) return fail('no_place');
    if (!req.cols.includes(intent.col)) return fail('bad_col');
    const s = clone(state);
    setTile(rules, s, seat, intent.row, intent.col, false);
    progress(rules, s, now);
    return { ok: true, state: s };
  }
  return fail('unknown');
}

/** Every legal intent of a seat right now (without `again`). Draft: only for the seat to move. Accepts a state or a view. */
export function legalIntents(rules: Rules, s: Pick<GameState, 'phase' | 'turn' | 'free' | 'trays' | 'center' | 'players'>, seat: Seat): Intent[] {
  const out: Intent[] = [];
  if (s.phase === 'draft' && s.turn === seat) {
    const b = s.players[seat];
    const sources: (number | 'center')[] = [...s.trays.keys(), 'center'];
    for (const from of sources) for (const color of COLORS) {
      if (tilesAt(s, from, color) === 0) continue;
      for (const to of legalShelves(rules, b, color)) out.push({ t: 'pick', from, color, to });
      out.push({ t: 'pick', from, color, to: 'floor' });
    }
  } else if (s.phase === 'wall' && s.free) {
    const req = nextFullShelf(rules, s.players[seat]);
    if (req) for (const col of req.cols) out.push({ t: 'place', row: req.row, col });
  }
  return out;
}

/** How many tiles of each kind exist anywhere in the state. Always rules.perColor of each (tests and `plausibleGame`). */
export function tileCensus(s: GameState): ColorCount {
  const c: ColorCount = { ...s.box };
  for (const t of s.bag) c[t] += 1;
  for (const tray of s.trays) for (const t of tray) c[t] += 1;
  for (const k of COLORS) c[k] += s.center[k];
  for (const p of s.players) {
    for (const sh of p.shelves) if (sh.color) c[sh.color] += sh.n;
    for (const row of p.wall) for (const t of row) if (t) c[t] += 1;
    for (const it of p.floor) if (it !== 'rooster') c[it] += 1;
  }
  return c;
}

const TITLE_BANDS = [30, 50, 70, 90];     // score below 30 → 0, below 50 → 1, ... 90 and more → 4 (UK.masterTitles)

export function scoreOf(rules: Rules, s: GameState, seat: Seat): SeatScore {
  const p = s.players[seat];
  let tiles = 0;
  for (const row of p.wall) for (const t of row) if (t) tiles += 1;
  return { score: p.score, gained: p.gained, lost: p.lost, bonus: bonusOf(rules, p.wall), tiles };
}

export function resultOf(rules: Rules, s: GameState): Result {
  const scores: [SeatScore, SeatScore] = [scoreOf(rules, s, 0), scoreOf(rules, s, 1)];
  let winner: Seat | null = null;
  let decidedBy: Result['decidedBy'] = 'points';
  if (scores[0].score !== scores[1].score) winner = scores[0].score > scores[1].score ? 0 : 1;
  else {
    const r0 = completeRows(s.players[0].wall); const r1 = completeRows(s.players[1].wall);
    if (r0 !== r1) { winner = r0 > r1 ? 0 : 1; decidedBy = 'rows'; } else decidedBy = 'draw';
  }
  const title = (n: number): number => TITLE_BANDS.filter((t) => n >= t).length;
  const minutes = s.finishedAt === null ? 0 : Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60000));
  return { scores, winner, decidedBy, rounds: s.round, titles: [title(scores[0].score), title(scores[1].score)], minutes };
}
