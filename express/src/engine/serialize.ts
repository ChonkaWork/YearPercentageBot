import { GRID, ROUNDS } from '../shared/constants';
import type {
  Action, BoardState, Color, Dice, FinalScore, GameState, MagicFace, MapDef, OrderId, PieceKind, PlaceId, PlacedPiece,
  PlayerState, RoundScore, StationDef, TrackFace,
} from '../shared/types';

const CELLS = GRID * GRID;
const PLACES: PlaceId[] = ['hogwarts', 'hogsmeade', 'diagon', 'burrow', 'hagrid', 'shack', 'godric', 'gringotts',
  'cauldron', 'quidditch', 'honeydukes', 'privet'];
const KINDS: PieceKind[] = ['straight', 'curve', 'switch', 'cross', 'dcurve', 'halt', 'bridge', 'tunnelS', 'tunnelC'];
const TRACK: TrackFace[] = ['straight', 'curve', 'switch', 'halt', 'cross', 'dcurve'];
const MAGIC: MagicFace[] = ['bridge', 'tunnel', 'wand', 'owl', 'floo', 'willow'];
const COLOURS: Color[] = ['r', 'g', 'b', 'y'];
const ORDERS: OrderId[] = ['twoLines', 'fourColours', 'sixStations', 'directHogwarts', 'hogwartsLoop', 'twoBridges',
  'twoTunnels', 'junctions', 'longLine', 'threeHalts', 'tidy', 'square'];

export function encodeGame(g: GameState): string {
  return JSON.stringify(g);
}

class Bad extends Error {}
function need(c: unknown): asserts c {
  if (!c) throw new Bad();
}
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const int = (x: unknown, lo: number, hi: number): number => {
  need(typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi);
  return x as number;
};
const oneOf = <T extends string>(x: unknown, list: readonly T[]): T => {
  need(typeof x === 'string' && (list as readonly string[]).includes(x));
  return x as T;
};
const arr = (x: unknown, max: number): unknown[] => {
  need(Array.isArray(x) && x.length <= max);
  return x as unknown[];
};

function parseMap(x: unknown): MapDef {
  need(isObj(x));
  need(typeof x.id === 'string' && x.id.length > 0 && x.id.length <= 32);
  const rows = arr(x.rows, GRID);
  need(rows.length === GRID);
  rows.forEach((r) => need(typeof r === 'string' && r.length === GRID && new RegExp(`^[.~^Drgby]{${GRID}}$`).test(r)));
  const rs = rows as string[];
  const stationsRaw = arr(x.stations, 8);
  need(stationsRaw.length === 8);
  const depot = int(x.depot, 0, CELLS - 1);
  need(rs[Math.floor(depot / GRID)][depot % GRID] === 'D');
  need(rs.join('').split('D').length === 2);
  const stations: StationDef[] = stationsRaw.map((s) => {
    need(isObj(s));
    const cell = int(s.cell, 0, CELLS - 1);
    const color = oneOf(s.color, COLOURS);
    need(rs[Math.floor(cell / GRID)][cell % GRID] === color);
    return { cell, color, place: oneOf(s.place, PLACES) };
  });
  need(new Set(stations.map((s) => s.cell)).size === 8);
  for (const c of COLOURS) need(stations.filter((s) => s.color === c).length === 2);
  need(stations.filter((s) => s.place === 'hogwarts').length === 1);
  need(rs.join('').replace(/[^rgby]/g, '').length === 8);
  return { id: x.id, rows: rs, stations, depot };
}

function parseAction(x: unknown): Action {
  need(isObj(x));
  const die = int(x.die, 0, 3);
  const cell = int(x.cell, 0, CELLS - 1);
  if (x.t === 'floo') {
    need(die === 3);
    return { t: 'floo', die: 3, cell };
  }
  need(x.t === 'piece');
  return { t: 'piece', die: die as 0 | 1 | 2 | 3, kind: oneOf(x.kind, KINDS), cell, rot: int(x.rot, 0, 3) as 0 | 1 | 2 | 3 };
}

function parseBoard(x: unknown, map: MapDef): BoardState {
  need(isObj(x));
  const taken = new Set<number>(map.stations.map((s) => s.cell));
  taken.add(map.depot);
  const pieces: PlacedPiece[] = arr(x.pieces, CELLS).map((p) => {
    need(isObj(p));
    const cell = int(p.cell, 0, CELLS - 1);
    need(!taken.has(cell));
    taken.add(cell);
    return { cell, kind: oneOf(p.kind, KINDS), rot: int(p.rot, 0, 3) as 0 | 1 | 2 | 3, round: int(p.round, 1, ROUNDS) };
  });
  const stationCells = new Set(map.stations.map((s) => s.cell));
  const floo = arr(x.floo, 8).map((c) => {
    const cell = int(c, 0, CELLS - 1);
    need(stationCells.has(cell));
    return cell;
  });
  need(new Set(floo).size === floo.length);
  const willows = arr(x.willows, CELLS).map((c) => int(c, 0, CELLS - 1));
  need(new Set(willows).size === willows.length);
  return { pieces, floo, willows };
}

function parseRound(x: unknown): RoundScore {
  need(isObj(x));
  const orders = arr(x.orders, 3).map((o) => {
    need(isObj(o));
    return { id: oneOf(o.id, ORDERS), points: int(o.points, 0, 1000) };
  });
  const colours = arr(x.colours, 4).map((c) => oneOf(c, COLOURS));
  return { round: int(x.round, 1, ROUNDS), deliveries: int(x.deliveries, 0, 1000), colours,
    halts: int(x.halts, 0, 1000), orders, total: int(x.total, 0, 10000) };
}

function parsePlayer(x: unknown, map: MapDef): PlayerState {
  need(isObj(x));
  need(typeof x.done === 'boolean');
  const pick = x.willowPick === null ? null : int(x.willowPick, -1, CELLS - 1);
  need(isObj(x.ordersDone));
  const ordersDone: Partial<Record<OrderId, number>> = {};
  for (const k of Object.keys(x.ordersDone)) ordersDone[oneOf(k, ORDERS)] = int((x.ordersDone as Record<string, unknown>)[k], 1, ROUNDS);
  return {
    board: parseBoard(x.board, map),
    pending: arr(x.pending, 4).map(parseAction),
    done: x.done,
    willowPick: pick,
    rounds: arr(x.rounds, ROUNDS).map(parseRound),
    ordersDone,
    skipped: int(x.skipped, 0, 1000),
  };
}

function parseFinal(x: unknown): FinalScore {
  need(isObj(x));
  return { rounds: int(x.rounds, 0, 10000), looseEnds: int(x.looseEnds, 0, 1000), total: int(x.total, 0, 10000) };
}

/** Strict validation: returns null on anything malformed (also for non-JSON text). */
export function decodeGame(text: string): GameState | null {
  try {
    if (typeof text !== 'string' || text.length > 2_000_000) return null;
    const x: unknown = JSON.parse(text);
    need(isObj(x) && x.v === 1);
    const maps = arr(x.maps, 2).map(parseMap) as [MapDef, MapDef];
    need(maps.length === 2);
    const ordersRaw = arr(x.orders, 3).map((o) => oneOf(o, ORDERS));
    need(ordersRaw.length === 3 && new Set(ordersRaw).size === 3);
    need(isObj(x.dice));
    const track = arr(x.dice.track, 3).map((f) => oneOf(f, TRACK));
    need(track.length === 3);
    const dice: Dice = { track: track as Dice['track'], magic: oneOf(x.dice.magic, MAGIC) };
    const playersRaw = arr(x.players, 2);
    need(playersRaw.length === 2);
    const players = [parsePlayer(playersRaw[0], maps[0]), parsePlayer(playersRaw[1], maps[1])] as [PlayerState, PlayerState];
    const phase = oneOf(x.phase, ['willow', 'place', 'over'] as const);
    const round = int(x.round, 1, ROUNDS);
    let final: [FinalScore, FinalScore] | null = null;
    if (x.final !== null) {
      const f = arr(x.final, 2);
      need(f.length === 2);
      final = [parseFinal(f[0]), parseFinal(f[1])];
    }
    need((phase === 'over') === (final !== null));
    const winner = x.winner === null ? null : x.winner === 'tie' ? 'tie' : (int(x.winner, 0, 1) as 0 | 1);
    need((phase === 'over') === (winner !== null));
    const g: GameState = {
      v: 1,
      seed: int(x.seed, -4294967296, 4294967295),
      pairId: (need(typeof x.pairId === 'string' && x.pairId.length <= 32), x.pairId as string),
      maps,
      orders: ordersRaw as GameState['orders'],
      round,
      phase,
      dice,
      players,
      final,
      winner,
    };
    return g;
  } catch {
    return null;
  }
}
