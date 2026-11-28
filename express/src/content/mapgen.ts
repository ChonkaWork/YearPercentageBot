// Map generator (PLAN 3.1, 3.2). Pure: all randomness comes from the rng argument.
import { GRID, MAPGEN } from '../shared/constants';
import { shuffle } from '../shared/rng';
import type { Color, MapDef, MapPair, PlaceId, StationDef } from '../shared/types';

/** Generator parameters (PLAN 4.4). Defaults are shared MAPGEN; tuned values go in MAPGEN_TUNED (see docs/requests/ws2-constants.md). */
export interface MapgenParams { lakeCells: number; forestCells: number; sameColourMinDist: number; sameColourMaxDist: number; stationDepotMinDist: number }
export const MAPGEN_TUNED: Partial<MapgenParams> = { sameColourMinDist: 5, sameColourMaxDist: 10, stationDepotMinDist: 4 };
export const MAPGEN_PARAMS: MapgenParams = { ...MAPGEN, ...MAPGEN_TUNED };

const CELLS = GRID * GRID;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const COLOURS: Color[] = ['r', 'g', 'b', 'y'];
const PLACES: PlaceId[] = ['hogwarts', 'hogsmeade', 'diagon', 'burrow', 'hagrid', 'shack', 'godric', 'gringotts',
  'cauldron', 'quidditch', 'honeydukes', 'privet'];

const xy = (c: number): [number, number] => [c % GRID, Math.floor(c / GRID)];
const manhattan = (a: number, b: number): number => Math.abs((a % GRID) - (b % GRID)) + Math.abs(Math.floor(a / GRID) - Math.floor(b / GRID));
function neighbours(c: number): number[] {
  const [x, y] = xy(c);
  const out: number[] = [];
  for (let d = 0; d < 4; d++) {
    const nx = x + DX[d], ny = y + DY[d];
    if (nx >= 0 && ny >= 0 && nx < GRID && ny < GRID) out.push(ny * GRID + nx);
  }
  return out;
}
const adjacent = (a: number, b: number): boolean => manhattan(a, b) === 1;
const ri = (rng: () => number, n: number): number => Math.floor(rng() * n);

/** Terrain and station letters per cell of a map. */
export function cellChars(map: MapDef): string[] {
  const out: string[] = [];
  for (let c = 0; c < CELLS; c++) out.push(map.rows[Math.floor(c / GRID)][c % GRID]);
  return out;
}

function rowsOf(chars: string[]): string[] {
  const rows: string[] = [];
  for (let y = 0; y < GRID; y++) rows.push(chars.slice(y * GRID, y * GRID + GRID).join(''));
  return rows;
}

/** Blob of `size` orthogonally connected cells grown by a random walk; null when it cannot be placed. */
function growBlob(rng: () => number, size: number, forbidden: Set<number>): number[] | null {
  for (let attempt = 0; attempt < 30; attempt++) {
    const start = ri(rng, CELLS);
    if (forbidden.has(start)) continue;
    const blob = [start];
    for (let guard = 0; guard < 60 && blob.length < size; guard++) {
      const from = blob[ri(rng, blob.length)];
      const ns = neighbours(from);
      const n = ns[ri(rng, ns.length)];
      if (!forbidden.has(n) && !blob.includes(n)) blob.push(n);
    }
    if (blob.length === size) return blob;
  }
  return null;
}

/** 4-neighbour walk reachability over `walkable` cells from `from`. */
function bfs(from: number, walkable: (c: number) => boolean): Int16Array {
  const dist = new Int16Array(CELLS).fill(-1);
  dist[from] = 0;
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    for (const n of neighbours(q[i])) {
      if (dist[n] < 0 && walkable(n)) { dist[n] = dist[q[i]] + 1; q.push(n); }
    }
  }
  return dist;
}

/** Violations of the rules of 3.1, as short strings starting with the rule number. Empty when the map is valid. */
export function mapRuleViolations(map: MapDef): string[] {
  const bad: string[] = [];
  const ch = cellChars(map);
  const depot = map.depot;
  if (map.rows.length !== GRID || map.rows.some((r) => r.length !== GRID) || ch[depot] !== 'D' || ch.filter((c) => c === 'D').length !== 1) {
    return ['0 malformed rows or depot'];
  }
  const [dx, dy] = xy(depot);
  if (dx < 1 || dx > 5 || dy < 1 || dy > 5) bad.push('1 depot not in 1..5');
  const st = map.stations;
  const stCells = st.map((s) => s.cell);
  if (st.length !== 8 || COLOURS.some((c) => st.filter((s) => s.color === c).length !== 2) || st.some((s) => ch[s.cell] !== s.color)
    || ch.filter((c) => 'rgby'.includes(c)).length !== 8) bad.push('2 stations: need 8, two per colour, matching rows');
  for (const s of st) {
    if (st.some((o) => o !== s && adjacent(o.cell, s.cell))) bad.push(`2 station ${s.cell} adjacent to a station`);
    if (adjacent(s.cell, depot)) bad.push(`2 station ${s.cell} adjacent to the depot`);
    if (manhattan(s.cell, depot) < MAPGEN_PARAMS.stationDepotMinDist) bad.push(`2 station ${s.cell} too close to the depot`);
  }
  for (const col of COLOURS) {
    const [a, b] = st.filter((s) => s.color === col);
    if (a && b) {
      const d = manhattan(a.cell, b.cell);
      if (d < MAPGEN_PARAMS.sameColourMinDist || d > MAPGEN_PARAMS.sameColourMaxDist) bad.push(`2 colour ${col} distance ${d}`);
    }
  }
  const blobs: [string, string, number][] = [['~', 'lake', MAPGEN_PARAMS.lakeCells], ['^', 'forest', MAPGEN_PARAMS.forestCells]];
  for (const [c, name, size] of blobs) {
    const cells = ch.map((x, i) => (x === c ? i : -1)).filter((i) => i >= 0);
    if (cells.length !== size) { bad.push(`3 ${name} has ${cells.length} cells, want ${size}`); continue; }
    const seen = new Set([cells[0]]);
    const q = [cells[0]];
    for (let i = 0; i < q.length; i++) for (const n of neighbours(q[i])) if (cells.includes(n) && !seen.has(n)) { seen.add(n); q.push(n); }
    if (seen.size !== cells.length) bad.push(`3 ${name} not connected`);
    if (cells.some((x) => adjacent(x, depot))) bad.push(`3 ${name} touches the depot`);
    const open = (n: number): boolean => ch[n] === '.' || 'rgby'.includes(ch[n]);
    const useful = cells.some((x) => {
      const [cx, cy] = xy(x);
      const at = (px: number, py: number): boolean => px >= 0 && py >= 0 && px < GRID && py < GRID && open(py * GRID + px);
      return (at(cx, cy - 1) && at(cx, cy + 1)) || (at(cx - 1, cy) && at(cx + 1, cy));
    });
    if (!useful) bad.push(`3 ${name} has no cell to cross`);
  }
  const reach = bfs(depot, (n) => ch[n] === '.' || 'rgby'.includes(ch[n]) || n === depot);
  for (const c of stCells) if (reach[c] < 0) bad.push(`4 station ${c} needs terrain`);
  for (const s of st) {
    const plain = neighbours(s.cell).filter((n) => ch[n] === '.').length;
    if (plain < 2) bad.push(`5 station ${s.cell} has ${plain} plain neighbours`);
  }
  const far = [...st].sort((a, b) => manhattan(b.cell, depot) - manhattan(a.cell, depot) || a.cell - b.cell)[0];
  const hogs = st.filter((s) => s.place === 'hogwarts');
  if (!far || hogs.length !== 1 || hogs[0].cell !== far.cell) bad.push('6 hogwarts is not the farthest station');
  if (new Set(st.map((s) => s.place)).size !== st.length || st.some((s) => !PLACES.includes(s.place))) bad.push('6 places not distinct');
  return bad;
}

/** One rejection-sampling attempt; null on failure. */
function attempt(rng: () => number): MapDef | null {
  const depot = (1 + ri(rng, 5)) * GRID + (1 + ri(rng, 5));
  const noGo = new Set<number>([depot, ...neighbours(depot)]);
  const lake = growBlob(rng, MAPGEN_PARAMS.lakeCells, noGo);
  if (!lake) return null;
  const forest = growBlob(rng, MAPGEN_PARAMS.forestCells, new Set([...noGo, ...lake]));
  if (!forest) return null;
  const ch: string[] = new Array(CELLS).fill('.');
  ch[depot] = 'D';
  for (const c of lake) ch[c] = '~';
  for (const c of forest) ch[c] = '^';
  const stations: { cell: number; color: Color }[] = [];
  const ok = (c: number): boolean => ch[c] === '.' && manhattan(c, depot) >= Math.max(2, MAPGEN_PARAMS.stationDepotMinDist)
    && stations.every((s) => !adjacent(s.cell, c) && s.cell !== c);
  for (const colour of shuffle(rng, COLOURS)) {
    const firsts: number[] = [];
    for (let c = 0; c < CELLS; c++) if (ok(c)) firsts.push(c);
    if (!firsts.length) return null;
    const a = firsts[ri(rng, firsts.length)];
    stations.push({ cell: a, color: colour });
    const seconds: number[] = [];
    for (let c = 0; c < CELLS; c++) {
      const d = manhattan(a, c);
      if (c !== a && ok(c) && d >= MAPGEN_PARAMS.sameColourMinDist && d <= MAPGEN_PARAMS.sameColourMaxDist) seconds.push(c);
    }
    if (!seconds.length) return null;
    stations.push({ cell: seconds[ri(rng, seconds.length)], color: colour });
  }
  for (const s of stations) ch[s.cell] = s.color;
  stations.sort((a, b) => a.cell - b.cell);
  const far = [...stations].sort((a, b) => manhattan(b.cell, depot) - manhattan(a.cell, depot) || a.cell - b.cell)[0].cell;
  const others = shuffle(rng, PLACES.slice(1));
  const defs: StationDef[] = stations.map((s) => ({ cell: s.cell, color: s.color, place: s.cell === far ? 'hogwarts' : others.shift()! }));
  const map: MapDef = { id: 'gen', rows: rowsOf(ch), stations: defs, depot };
  return mapRuleViolations(map).length === 0 ? map : null;
}

/** `generateMap(rng)`: a map satisfying all rules of 3.1, or null after 200 failed attempts. */
export function generateMap(rng: () => number): MapDef | null {
  for (let i = 0; i < 200; i++) {
    const m = attempt(rng);
    if (m) return m;
  }
  return null;
}

/** span: minimum spanning tree over depot + stations (edge = plain-only walking distance minus 1, i.e. track cells needed);
 *  shortcut: span minus the same value when lakes and forests are walkable. */
export function mapMetrics(map: MapDef): { span: number; shortcut: number } {
  const ch = cellChars(map);
  const nodes = [map.depot, ...map.stations.map((s) => s.cell)];
  const mst = (walkable: (c: number) => boolean): number => {
    const dist = nodes.map((n) => bfs(n, walkable));
    const w = (i: number, j: number): number => { const d = dist[i][nodes[j]]; return d < 0 ? 99 : Math.max(0, d - 1); };
    const inTree = [true, ...nodes.slice(1).map(() => false)];
    const best = nodes.map((_, j) => w(0, j));
    let total = 0;
    for (let k = 1; k < nodes.length; k++) {
      let pick = -1;
      for (let j = 0; j < nodes.length; j++) if (!inTree[j] && (pick < 0 || best[j] < best[pick])) pick = j;
      inTree[pick] = true;
      total += best[pick];
      for (let j = 0; j < nodes.length; j++) if (!inTree[j]) best[j] = Math.min(best[j], w(pick, j));
    }
    return total;
  };
  const plainOnly = mst((c) => ch[c] === '.' || 'rgbyD'.includes(ch[c]));
  const withTerrain = mst(() => true);
  return { span: plainOnly, shortcut: plainOnly - withTerrain };
}

/** The 8 symmetries of the square applied to a row list. */
export function symmetries(rows: string[]): string[][] {
  const g = rows.map((r) => r.split(''));
  const rot = (m: string[][]): string[][] => m[0].map((_, x) => m.map((row) => row[x]).reverse());
  const flip = (m: string[][]): string[][] => m.map((r) => r.slice().reverse());
  const out: string[][] = [];
  let cur = g;
  for (let i = 0; i < 4; i++) {
    out.push(cur.map((r) => r.join('')));
    out.push(flip(cur).map((r) => r.join('')));
    cur = rot(cur);
  }
  return out;
}

/** Layout signature: station colours do not matter for "do the maps differ". */
const layout = (rows: string[]): string[] => rows.map((r) => r.replace(/[rgby]/g, 'S'));

export function mapsDiffer(a: MapDef, b: MapDef): boolean {
  const la = layout(a.rows).join('/');
  return !symmetries(layout(b.rows)).some((s) => s.join('/') === la) && !symmetries(b.rows).some((s) => s.join('/') === a.rows.join('/'));
}

/** `generatePair(rng)`: two valid maps with similar span and shortcut that really differ; null when none is found. */
export function generatePair(rng: () => number): MapPair | null {
  for (let i = 0; i < 40; i++) {
    const a = generateMap(rng), b = generateMap(rng);
    if (!a || !b) continue;
    const ma = mapMetrics(a), mb = mapMetrics(b);
    if (Math.abs(ma.span - mb.span) > 2 || Math.abs(ma.shortcut - mb.shortcut) > 2) continue;
    if (!mapsDiffer(a, b)) continue;
    return { id: 'cand', a: { ...a, id: 'canda' }, b: { ...b, id: 'candb' } };
  }
  return null;
}
